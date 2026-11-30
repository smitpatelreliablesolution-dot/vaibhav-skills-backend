import fs from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";
import { CompanySettingModel } from "../models/CompanySetting.js";
import { LocaleConfigModel } from "../models/LocaleConfig.js";
import { CategoryModel } from "../models/Category.js";
import { ProductModel } from "../models/Product.js";
import { FinishedProductModel } from "../models/FinishedProduct.js";
import { ApplicationHubModel } from "../models/ApplicationHub.js";
import { TranslationOverrideModel } from "../models/TranslationOverride.js";
import { UrlRuleModel } from "../models/UrlRule.js";
import { MediaAssetModel } from "../models/MediaAsset.js";
import { EnquiryModel } from "../models/Enquiry.js";
import { EmailLogModel } from "../models/EmailLog.js";
import { UserModel } from "../models/User.js";

export interface BackupSnapshotPayload {
  exportedAt: string;
  database: string;
  collections: {
    companyProfile?: Record<string, unknown>;
    locales?: Record<string, unknown>[];
    categories?: Record<string, unknown>[];
    products?: Record<string, unknown>[];
    finishedProducts?: Record<string, unknown>[];
    applications?: Record<string, unknown>[];
    translations?: Record<string, unknown>[];
    urlRules?: Record<string, unknown>[];
    mediaAssets?: Record<string, unknown>[];
    enquiries?: Record<string, unknown>[];
    emailLogs?: Record<string, unknown>[];
    users?: Record<string, unknown>[];
  };
}

export interface BackupFileMeta {
  filename: string;
  sizeBytes: number;
  modifiedAt: string;
}

export async function buildBackupPayload(): Promise<BackupSnapshotPayload> {
  const [
    settingsDoc,
    locales,
    categories,
    products,
    finishedProducts,
    applications,
    translations,
    urlRules,
    mediaAssets,
    enquiries,
    emailLogs,
    users,
  ] = await Promise.all([
    CompanySettingModel.findOne({ key: "company_profile" }).lean(),
    LocaleConfigModel.find().sort({ sortOrder: 1 }).lean(),
    CategoryModel.find().sort({ sortOrder: 1 }).lean(),
    ProductModel.find().sort({ sortNumber: 1 }).lean(),
    FinishedProductModel.find().sort({ sortOrder: 1 }).lean(),
    ApplicationHubModel.find().sort({ sortOrder: 1 }).lean(),
    TranslationOverrideModel.find().lean(),
    UrlRuleModel.find().lean(),
    MediaAssetModel.find().sort({ createdAt: -1 }).lean(),
    EnquiryModel.find().sort({ createdAt: -1 }).lean(),
    EmailLogModel.find().sort({ createdAt: -1 }).limit(500).lean(),
    UserModel.find().select("-passwordHash").lean(),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    database: env.mongodbDbName,
    collections: {
      companyProfile: (settingsDoc?.value as Record<string, unknown>) ?? {},
      locales,
      categories,
      products,
      finishedProducts,
      applications,
      translations,
      urlRules,
      mediaAssets,
      enquiries,
      emailLogs,
      users,
    },
  };
}

function pruneOldBackups(): void {
  if (!fs.existsSync(env.backupDir)) return;
  const maxFiles = Math.max(1, env.backupRetentionCount);
  const files = fs
    .readdirSync(env.backupDir)
    .filter((f) => f.endsWith(".json") && f.startsWith("vaibhav-silks-backup-"))
    .map((filename) => {
      const full = path.join(env.backupDir, filename);
      return { filename, full, mtimeMs: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  for (const stale of files.slice(maxFiles)) {
    fs.unlinkSync(stale.full);
  }
}

export async function writeBackupSnapshot(manualStamp = false): Promise<BackupFileMeta> {
  fs.mkdirSync(env.backupDir, { recursive: true });
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10);
  const timePart = now.toISOString().slice(11, 19).replaceAll(":", "");
  const filename = manualStamp
    ? `vaibhav-silks-backup-${datePart}-${timePart}.json`
    : `vaibhav-silks-backup-${datePart}.json`;
  const targetPath = path.join(env.backupDir, filename);
  const payload = await buildBackupPayload();
  const content = JSON.stringify(payload, null, 2);
  fs.writeFileSync(targetPath, content, "utf8");
  pruneOldBackups();

  const stat = fs.statSync(targetPath);
  return {
    filename,
    sizeBytes: stat.size,
    modifiedAt: stat.mtime.toISOString(),
  };
}

export async function ensureTodayBackupSnapshot(): Promise<BackupFileMeta | null> {
  fs.mkdirSync(env.backupDir, { recursive: true });
  const todayFile = `vaibhav-silks-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const targetPath = path.join(env.backupDir, todayFile);
  if (fs.existsSync(targetPath)) {
    return null;
  }
  return writeBackupSnapshot(false);
}

export function listBackupSnapshots(): BackupFileMeta[] {
  if (!fs.existsSync(env.backupDir)) return [];
  return fs
    .readdirSync(env.backupDir)
    .filter((f) => f.endsWith(".json") && f.startsWith("vaibhav-silks-backup-"))
    .map((filename) => {
      const stat = fs.statSync(path.join(env.backupDir, filename));
      return {
        filename,
        sizeBytes: stat.size,
        modifiedAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

export function resolveSafeBackupPath(rawFilename: string): string | null {
  const safeName = path.basename(rawFilename);
  if (!safeName.endsWith(".json") || !safeName.startsWith("vaibhav-silks-backup-")) {
    return null;
  }
  const root = path.resolve(env.backupDir);
  const resolved = path.resolve(root, safeName);
  if (!resolved.startsWith(root) || !fs.existsSync(resolved)) {
    return null;
  }
  return resolved;
}

function stripMongoMeta(doc: Record<string, unknown>): Record<string, unknown> {
  const clean = { ...doc };
  delete clean._id;
  delete clean.__v;
  delete clean.createdAt;
  delete clean.updatedAt;
  return clean;
}

interface UpsertableModel {
  updateOne(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options: { upsert: boolean }
  ): Promise<unknown>;
}

async function restoreByStringKey(
  model: UpsertableModel,
  rows: unknown[] | undefined,
  keyField: string,
  extraFilter?: (doc: Record<string, unknown>) => Record<string, unknown> | null
): Promise<number> {
  if (!Array.isArray(rows) || rows.length === 0) return 0;
  let restored = 0;
  for (const item of rows) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const clean = stripMongoMeta(item as Record<string, unknown>);
    const filter = extraFilter ? extraFilter(clean) : { [keyField]: clean[keyField] };
    if (!filter) continue;
    await model.updateOne(filter, { $set: clean }, { upsert: true });
    restored += 1;
  }
  return restored;
}

export async function restoreBackupPayload(payload: BackupSnapshotPayload) {
  const col = payload.collections;
  if (!col || typeof col !== "object") {
    throw new Error("Invalid backup format: missing collections object.");
  }

  let companyRestored = false;
  if (col.companyProfile && typeof col.companyProfile === "object") {
    await CompanySettingModel.updateOne(
      { key: "company_profile" },
      { $set: { key: "company_profile", value: col.companyProfile } },
      { upsert: true }
    );
    companyRestored = true;
  }

  const [
    locales,
    categories,
    products,
    finishedProducts,
    applications,
    translations,
    urlRules,
    enquiries,
  ] = await Promise.all([
    restoreByStringKey(LocaleConfigModel, col.locales, "code", (d) =>
      typeof d.code === "string" && d.code.trim() ? { code: d.code.trim().toLowerCase() } : null
    ),
    restoreByStringKey(CategoryModel, col.categories, "slug", (d) =>
      typeof d.slug === "string" && d.slug.trim() ? { slug: d.slug.trim().toLowerCase() } : null
    ),
    restoreByStringKey(ProductModel, col.products, "slug", (d) =>
      typeof d.slug === "string" && d.slug.trim() ? { slug: d.slug.trim().toLowerCase() } : null
    ),
    restoreByStringKey(FinishedProductModel, col.finishedProducts, "slug", (d) =>
      typeof d.slug === "string" && d.slug.trim() ? { slug: d.slug.trim().toLowerCase() } : null
    ),
    restoreByStringKey(ApplicationHubModel, col.applications, "slug", (d) =>
      typeof d.slug === "string" && d.slug.trim() ? { slug: d.slug.trim().toLowerCase() } : null
    ),
    restoreByStringKey(TranslationOverrideModel, col.translations, "keyPath", (d) =>
      typeof d.locale === "string" && typeof d.keyPath === "string"
        ? { locale: d.locale.trim().toLowerCase(), keyPath: d.keyPath.trim() }
        : null
    ),
    restoreByStringKey(UrlRuleModel, col.urlRules, "sourcePath", (d) =>
      typeof d.sourcePath === "string" && d.sourcePath.trim()
        ? { sourcePath: d.sourcePath.trim() }
        : null
    ),
    restoreByStringKey(EnquiryModel, col.enquiries, "referenceId", (d) =>
      typeof d.referenceId === "string" && d.referenceId.trim()
        ? { referenceId: d.referenceId.trim() }
        : null
    ),
  ]);

  return {
    companyProfile: companyRestored,
    locales,
    categories,
    products,
    finishedProducts,
    applications,
    translations,
    urlRules,
    enquiries,
  };
}

export function startAutoBackupScheduler(): void {
  if (env.nodeEnv === "test" || process.env.DISABLE_AUTO_BACKUP === "true") {
    return;
  }
  const hours = env.autoBackupIntervalHours;
  if (!Number.isFinite(hours) || hours <= 0) return;

  ensureTodayBackupSnapshot().catch((err) => {
    console.warn("Initial scheduled backup skipped:", err instanceof Error ? err.message : err);
  });

  const intervalMs = Math.max(1, hours) * 60 * 60 * 1000;
  const timer = setInterval(() => {
    writeBackupSnapshot(false).catch((err) => {
      console.warn("Scheduled backup error:", err instanceof Error ? err.message : err);
    });
  }, intervalMs);
  timer.unref();
}
