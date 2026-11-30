import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../middleware/auth.js";
import { createUploadMiddleware } from "../middleware/upload.js";
import { EnquiryModel } from "../models/Enquiry.js";
import { ProductModel } from "../models/Product.js";
import { CategoryModel } from "../models/Category.js";
import { FinishedProductModel } from "../models/FinishedProduct.js";
import { ApplicationHubModel } from "../models/ApplicationHub.js";
import { LocaleConfigModel } from "../models/LocaleConfig.js";
import { TranslationOverrideModel } from "../models/TranslationOverride.js";
import { MediaAssetModel } from "../models/MediaAsset.js";
import { UrlRuleModel } from "../models/UrlRule.js";
import { EmailLogModel } from "../models/EmailLog.js";
import { CompanySettingModel } from "../models/CompanySetting.js";
import { UserModel } from "../models/User.js";
import { verifySmtpConnection } from "../services/mailer.js";
import { autoTranslateLocale } from "../services/translator.js";
import {
  buildBackupPayload,
  listBackupSnapshots,
  resolveSafeBackupPath,
  restoreBackupPayload,
  writeBackupSnapshot,
  type BackupSnapshotPayload,
} from "../services/backup.js";
import { hashPassword } from "../utils/crypto.js";

function escapeCsvCell(raw: unknown): string {
  const s = String(raw ?? "");
  const neutralized = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${neutralized.replaceAll('"', '""').replace(/\r?\n/g, " ")}"`;
}

export const adminRouter = Router();
const mediaUpload = createUploadMiddleware("media");

adminRouter.use(requireAuth);

// --- 1. Dashboard Summary ---
adminRouter.get("/dashboard", async (_req, res) => {
  const [
    totalEnquiries,
    newEnquiries,
    totalProducts,
    totalCategories,
    totalFinishedProducts,
    totalApplications,
    totalMedia,
    duplicateSortNumbers,
  ] = await Promise.all([
    EnquiryModel.countDocuments(),
    EnquiryModel.countDocuments({ status: "NEW" }),
    ProductModel.countDocuments(),
    CategoryModel.countDocuments(),
    FinishedProductModel.countDocuments(),
    ApplicationHubModel.countDocuments(),
    MediaAssetModel.countDocuments(),
    ProductModel.aggregate([
      { $group: { _id: "$sortNumber", count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $project: { sortNumber: "$_id", count: 1, _id: 0 } },
    ]),
  ]);

  res.json({
    success: true,
    stats: {
      totalEnquiries,
      newEnquiries,
      totalProducts,
      totalCategories,
      totalFinishedProducts,
      totalApplications,
      totalMedia,
      duplicateSortNumbers,
    },
  });
});

// --- 2. Enquiries Management ---
adminRouter.get("/enquiries", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "";
  const filter = status ? { status } : {};
  const enquiries = await EnquiryModel.find(filter).sort({ createdAt: -1 }).lean();
  res.json({ success: true, enquiries });
});

adminRouter.get("/enquiries/export", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "";
  const filter = status ? { status } : {};
  const enquiries = await EnquiryModel.find(filter).sort({ createdAt: -1 }).lean();

  const headers = [
    "Reference ID",
    "Date",
    "Status",
    "Locale",
    "Company Name",
    "Contact Person",
    "Country",
    "Email",
    "Phone / WhatsApp",
    "Business Type",
    "Required Fabric Quality",
    "Required Quantity",
    "GSM",
    "Width",
    "Colour / Design",
    "Application",
    "Destination Port",
    "Additional Requirements",
    "Attachment",
    "Internal Notes",
  ];
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...enquiries.map((e) =>
      [
        e.referenceId,
        e.createdAt ? new Date(e.createdAt).toISOString() : "",
        e.status,
        e.locale,
        e.companyName,
        e.contactPerson,
        e.country,
        e.email,
        e.phoneWhatsapp,
        e.businessType,
        e.fabricQuality,
        e.quantity,
        e.gsm,
        e.width,
        e.colourDesign,
        e.application,
        e.destinationPort,
        e.additionalRequirements,
        e.attachmentOriginalName || "",
        e.internalNotes || "",
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="vaibhav-enquiries-${stamp}.csv"`);
  res.send(`\uFEFF${lines.join("\r\n")}`);
});

adminRouter.patch("/enquiries/:id", async (req, res) => {
  const schema = z.object({
    status: z.enum(["NEW", "REVIEWED", "QUOTED", "ARCHIVED"]).optional(),
    internalNotes: z.string().max(3000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid enquiry update payload." });
    return;
  }

  const enquiry = await EnquiryModel.findById(String(req.params.id));
  if (!enquiry) {
    res.status(404).json({ success: false, error: "Enquiry not found." });
    return;
  }

  if (parsed.data.status) enquiry.status = parsed.data.status;
  if (parsed.data.internalNotes !== undefined) enquiry.internalNotes = parsed.data.internalNotes;
  await enquiry.save();
  res.json({ success: true, message: "Enquiry updated successfully.", enquiry });
});

adminRouter.get("/enquiries/:id/attachment", async (req, res) => {
  const enquiry = await EnquiryModel.findById(String(req.params.id)).lean();
  if (!enquiry || !enquiry.attachmentPath || !fs.existsSync(enquiry.attachmentPath)) {
    res.status(404).json({ success: false, error: "Attachment not found." });
    return;
  }
  const resolved = path.resolve(enquiry.attachmentPath);
  if (!resolved.startsWith(env.uploadDir)) {
    res.status(403).json({ success: false, error: "Forbidden path." });
    return;
  }
  res.download(resolved, enquiry.attachmentOriginalName || path.basename(resolved));
});

adminRouter.delete("/enquiries/:id", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const enquiry = await EnquiryModel.findByIdAndDelete(String(req.params.id)).lean();
  if (!enquiry) {
    res.status(404).json({ success: false, error: "Enquiry not found." });
    return;
  }
  if (enquiry.attachmentPath) {
    const resolved = path.resolve(enquiry.attachmentPath);
    if (resolved.startsWith(env.uploadDir) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  }
  res.json({ success: true, message: `Enquiry "${enquiry.referenceId}" deleted successfully.` });
});

// --- 3. Products & Categories CRUD ---
const normalizeSlug = (val: unknown) =>
  typeof val === "string"
    ? val
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
    : val;

adminRouter.get("/categories", async (_req, res) => {
  const categories = await CategoryModel.find().sort({ sortOrder: 1, _id: 1 }).lean();
  res.json({ success: true, categories });
});

adminRouter.put("/categories/:slug", async (req, res) => {
  const schema = z.object({
    sortOrder: z.number().int().min(0).optional(),
    pattern: z.string().min(2).optional(),
    isActive: z.boolean().optional(),
    translations: z.record(z.unknown()).optional(),
    listedQualities: z.array(z.string()).optional(),
    relatedFinishedSlugs: z.array(z.string()).optional(),
    verifiedNote: z.record(z.unknown()).nullable().optional(),
    images: z.record(z.unknown()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid category payload." });
    return;
  }

  const updated = await CategoryModel.findOneAndUpdate(
    { slug: String(req.params.slug) },
    { $set: parsed.data },
    { new: true }
  );
  if (!updated) {
    res.status(404).json({ success: false, error: "Category not found." });
    return;
  }
  res.json({ success: true, message: `Category "${updated.slug}" updated successfully.`, category: updated });
});

adminRouter.post("/categories", async (req, res) => {
  const schema = z.object({
    slug: z.preprocess(normalizeSlug, z.string().regex(/^[a-z0-9-]+$/)),
    sortOrder: z.number().int().min(0).default(14),
    pattern: z.string().min(2).default("chiffon"),
    isActive: z.boolean().default(true),
    translations: z.record(z.unknown()),
    listedQualities: z.array(z.string()).default([]),
    relatedFinishedSlugs: z.array(z.string()).default([]),
    verifiedNote: z.record(z.unknown()).nullable().optional(),
    images: z.record(z.unknown()).default({}),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid category payload.", details: parsed.error.flatten() });
    return;
  }
  const category = await CategoryModel.findOneAndUpdate(
    { slug: parsed.data.slug },
    { $set: parsed.data },
    { upsert: true, new: true }
  ).lean();
  res.status(201).json({
    success: true,
    message: `Category "${parsed.data.slug}" saved successfully.`,
    category,
  });
});

adminRouter.delete("/categories/:slug", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const slug = String(req.params.slug);
  await CategoryModel.deleteOne({ slug });
  res.json({ success: true, message: `Category "${slug}" deleted successfully.` });
});

adminRouter.get("/products", async (_req, res) => {
  const products = await ProductModel.find().sort({ sortNumber: 1, _id: 1 }).lean();
  res.json({ success: true, products });
});

const productUpsertSchema = z.object({
  slug: z.preprocess(normalizeSlug, z.string().regex(/^[a-z0-9-]+$/)),
  canonicalCategorySlug: z.preprocess(normalizeSlug, z.string().min(2)),
  crossLinkedCategories: z.array(z.string()).default([]),
  tradeName: z.string().min(2).max(200),
  sortNumber: z.number().int().min(0),
  pattern: z.string().min(2).default("chiffon"),
  isFeaturedDemo: z.boolean().default(false),
  isActive: z.boolean().default(true),
  translations: z.record(z.unknown()),
  images: z.record(z.unknown()).default({}),
  regionalMarkets: z.array(z.string()).default([]),
});

adminRouter.post("/products", async (req, res) => {
  const parsed = productUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: "Invalid product payload.",
      details: parsed.error.flatten(),
    });
    return;
  }

  const d = parsed.data;

  // Check duplicate sort numbers rather than deleting automatically (PDF Page 5)
  const dupSort = await ProductModel.find({
    sortNumber: d.sortNumber,
    slug: { $ne: d.slug },
  })
    .select("slug tradeName")
    .lean();

  const savedProduct = await ProductModel.findOneAndUpdate(
    { slug: d.slug },
    { $set: d },
    { upsert: true, new: true }
  ).lean();

  const duplicateSortWarning =
    dupSort.length > 0
      ? `Sort number ${d.sortNumber} is also assigned to: ${dupSort.map((x) => x.tradeName).join(", ")}. Please review.`
      : null;

  res.status(201).json({
    success: true,
    message: duplicateSortWarning || `Product "${d.tradeName}" saved successfully.`,
    product: savedProduct,
    duplicateSortWarning,
  });
});

adminRouter.delete("/products/:slug", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const slug = String(req.params.slug);
  await ProductModel.deleteOne({ slug });
  res.json({ success: true, message: `Product "${slug}" deleted successfully.` });
});

// --- 3b. Finished Textile Products & Application Hubs CRUD ---
adminRouter.get("/finished-products", async (_req, res) => {
  const finishedProducts = await FinishedProductModel.find().sort({ sortOrder: 1, _id: 1 }).lean();
  res.json({ success: true, finishedProducts });
});

adminRouter.post("/finished-products", async (req, res) => {
  const schema = z.object({
    slug: z.preprocess(normalizeSlug, z.string().regex(/^[a-z0-9-]+$/)),
    sortOrder: z.number().int().min(0).default(10),
    linkFromUniformHub: z.boolean().default(false),
    isActive: z.boolean().default(true),
    translations: z.record(z.unknown()),
    images: z.record(z.unknown()).default({}),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid finished product payload." });
    return;
  }
  const finishedProduct = await FinishedProductModel.findOneAndUpdate(
    { slug: parsed.data.slug },
    { $set: parsed.data },
    { upsert: true, new: true }
  ).lean();
  res.status(201).json({
    success: true,
    message: `Finished product "${parsed.data.slug}" saved successfully.`,
    finishedProduct,
  });
});

adminRouter.delete("/finished-products/:slug", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const slug = String(req.params.slug);
  await FinishedProductModel.deleteOne({ slug });
  res.json({ success: true, message: `Finished product "${slug}" deleted successfully.` });
});

adminRouter.get("/applications", async (_req, res) => {
  const applications = await ApplicationHubModel.find().sort({ sortOrder: 1, _id: 1 }).lean();
  res.json({ success: true, applications });
});

adminRouter.post("/applications", async (req, res) => {
  const schema = z.object({
    slug: z.preprocess(normalizeSlug, z.string().regex(/^[a-z0-9-]+$/)),
    sortOrder: z.number().int().min(0).default(10),
    isRegional: z.boolean().default(false),
    isActive: z.boolean().default(true),
    recommendedCategories: z.array(z.string()).default([]),
    translations: z.record(z.unknown()),
    subSections: z.array(z.record(z.unknown())).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid application hub payload." });
    return;
  }
  const application = await ApplicationHubModel.findOneAndUpdate(
    { slug: parsed.data.slug },
    { $set: parsed.data },
    { upsert: true, new: true }
  ).lean();
  res.status(201).json({
    success: true,
    message: `Application hub "${parsed.data.slug}" saved successfully.`,
    application,
  });
});

adminRouter.delete("/applications/:slug", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const slug = String(req.params.slug);
  await ApplicationHubModel.deleteOne({ slug });
  res.json({ success: true, message: `Application hub "${slug}" deleted successfully.` });
});

// --- 4. Multilingual Locales & Manual Translation Editor ---
adminRouter.get("/locales", async (_req, res) => {
  const locales = await LocaleConfigModel.find().sort({ sortOrder: 1 }).lean();
  res.json({ success: true, locales });
});

adminRouter.post("/locales", requireRole("OWNER", "ADMIN"), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    code: z.string().regex(/^[a-z]{2,5}$/),
    name: z.string().min(2),
    nativeName: z.string().min(2),
    dir: z.enum(["ltr", "rtl"]).default("ltr"),
    hreflang: z.string().min(2),
    sortOrder: z.number().int().default(10),
    sourceTexts: z.record(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid locale definition." });
    return;
  }

  const { sourceTexts, ...l } = parsed.data;
  const locale = await LocaleConfigModel.findOneAndUpdate(
    { code: l.code },
    { $set: { ...l, isActive: true, isDefault: l.code === "en" } },
    { upsert: true, new: true }
  ).lean();

  const autoTranslation = await autoTranslateLocale({
    targetLocale: l.code,
    sourceTexts,
    updatedBy: req.user?.email || "admin",
  });
  const updatedTranslations =
    autoTranslation.translatedOverrides > 0
      ? await TranslationOverrideModel.find({ locale: l.code }).lean()
      : [];

  res.status(201).json({
    success: true,
    message: `Language "${l.code}" saved and synced.`,
    locale,
    autoTranslation,
    updatedTranslations,
  });
});

adminRouter.post(
  "/locales/:code/auto-translate",
  requireRole("OWNER", "ADMIN"),
  async (req: AuthenticatedRequest, res) => {
    const code = String(req.params.code).toLowerCase();
    const existing = await LocaleConfigModel.findOne({ code }).lean();
    if (!existing) {
      res.status(404).json({ success: false, error: "Language not found." });
      return;
    }
    const schema = z.object({
      sourceTexts: z.record(z.string()).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    const sourceTexts = parsed.success ? parsed.data.sourceTexts : undefined;

    const autoTranslation = await autoTranslateLocale({
      targetLocale: code,
      sourceTexts,
      updatedBy: req.user?.email || "admin",
    });
    const updatedTranslations = await TranslationOverrideModel.find({ locale: code }).lean();

    res.json({
      success: true,
      message: `Auto-translated "${code}" (${autoTranslation.translatedOverrides} page texts, ${
        autoTranslation.updatedCategories +
        autoTranslation.updatedProducts +
        autoTranslation.updatedFinishedProducts +
        autoTranslation.updatedApplications
      } catalog entries).`,
      autoTranslation,
      updatedTranslations,
    });
  }
);

adminRouter.patch("/locales/:code", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const code = String(req.params.code).toLowerCase();
  const schema = z.object({
    name: z.string().min(2).optional(),
    nativeName: z.string().min(2).optional(),
    dir: z.enum(["ltr", "rtl"]).optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid locale update payload." });
    return;
  }
  const existing = await LocaleConfigModel.findOne({ code }).lean();
  if (!existing) {
    res.status(404).json({ success: false, error: "Language not found." });
    return;
  }
  if (existing.isDefault && parsed.data.isActive === false) {
    res.status(400).json({ success: false, error: "Default language cannot be deactivated." });
    return;
  }
  const updated = await LocaleConfigModel.findOneAndUpdate(
    { code },
    { $set: parsed.data },
    { new: true }
  ).lean();
  res.json({ success: true, message: `Language "${code}" updated successfully.`, locale: updated });
});

adminRouter.delete("/locales/:code", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const code = String(req.params.code).toLowerCase();
  const existing = await LocaleConfigModel.findOne({ code }).lean();
  if (!existing) {
    res.status(404).json({ success: false, error: "Language not found." });
    return;
  }
  if (existing.isDefault) {
    res.status(400).json({ success: false, error: "Default language cannot be deleted." });
    return;
  }
  await LocaleConfigModel.deleteOne({ code });
  res.json({ success: true, message: `Language "${code}" deleted successfully.` });
});

adminRouter.get("/translations", async (req, res) => {
  const locale = typeof req.query.locale === "string" ? req.query.locale.toLowerCase() : "";
  const filter = locale ? { locale } : {};
  const translations = await TranslationOverrideModel.find(filter)
    .sort({ locale: 1, keyPath: 1 })
    .lean();
  res.json({ success: true, translations });
});

adminRouter.put("/translations", async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    locale: z.string().min(2).max(10),
    keyPath: z.string().min(2).max(200),
    value: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid translation override." });
    return;
  }

  const locale = parsed.data.locale.toLowerCase();
  const translation = await TranslationOverrideModel.findOneAndUpdate(
    { locale, keyPath: parsed.data.keyPath },
    {
      $set: {
        locale,
        keyPath: parsed.data.keyPath,
        value: parsed.data.value,
        updatedBy: req.user?.email || "admin",
      },
    },
    { upsert: true, new: true }
  ).lean();
  res.json({ success: true, message: "Translation saved successfully.", translation });
});

adminRouter.delete("/translations", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const locale = String(req.query.locale || req.body?.locale || "").toLowerCase().trim();
  const keyPath = String(req.query.keyPath || req.body?.keyPath || "").trim();
  if (!locale || !keyPath) {
    res.status(400).json({ success: false, error: "locale and keyPath are required." });
    return;
  }
  await TranslationOverrideModel.deleteOne({ locale, keyPath });
  res.json({ success: true, message: `Translation override "${keyPath}" (${locale}) removed.` });
});

// --- 5. Media Upload ---
adminRouter.get("/media", async (_req, res) => {
  const media = await MediaAssetModel.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, media });
});

adminRouter.post("/media", mediaUpload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ success: false, error: "File is required." });
    return;
  }
  const assetKind = typeof req.body?.assetKind === "string" ? req.body.assetKind : "fabric";
  let altText: Record<string, string> = {};
  if (typeof req.body?.altTextJson === "string") {
    try {
      altText = JSON.parse(req.body.altTextJson) as Record<string, string>;
    } catch {
      altText = {};
    }
  }
  const urlPath = `/uploads/media/${req.file.filename}`;

  await MediaAssetModel.create({
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    assetKind,
    altText,
    urlPath,
  });

  res.status(201).json({ success: true, urlPath, filename: req.file.filename });
});

adminRouter.delete("/media/:filename", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const safeName = path.basename(String(req.params.filename));
  const deleted = await MediaAssetModel.findOneAndDelete({ filename: safeName }).lean();
  if (!deleted) {
    res.status(404).json({ success: false, error: "Media asset not found." });
    return;
  }
  const filePath = path.resolve(path.join(env.uploadDir, "media", safeName));
  const mediaRoot = path.resolve(path.join(env.uploadDir, "media"));
  if (filePath.startsWith(mediaRoot) && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  res.json({ success: true, message: `Media asset "${deleted.originalName}" deleted.` });
});

// --- 6. URL Redirects & P0 Spam 410 Rules ---
adminRouter.get("/url-rules", async (_req, res) => {
  const rules = await UrlRuleModel.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, rules });
});

adminRouter.post("/url-rules", async (req, res) => {
  const schema = z.object({
    sourcePath: z.string().startsWith("/"),
    targetPath: z.string().nullable().optional(),
    statusCode: z.union([z.literal(301), z.literal(302), z.literal(404), z.literal(410)]),
    ruleType: z.enum(["REDIRECT", "GONE_SPAM"]),
    reason: z.string().max(400).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid URL rule." });
    return;
  }

  const r = parsed.data;
  if (r.ruleType === "GONE_SPAM" && r.targetPath === "/") {
    res.status(400).json({
      success: false,
      error: "Per security policy, spam URLs must return 404/410 and must NOT redirect to the homepage.",
    });
    return;
  }

  const rule = await UrlRuleModel.findOneAndUpdate(
    { sourcePath: r.sourcePath },
    {
      $set: {
        sourcePath: r.sourcePath,
        targetPath: r.targetPath || null,
        statusCode: r.statusCode,
        ruleType: r.ruleType,
        reason: r.reason || null,
        isActive: true,
      },
    },
    { upsert: true, new: true }
  ).lean();
  res.status(201).json({ success: true, message: "URL rule saved successfully.", rule });
});

adminRouter.post("/url-rules/bulk", async (req, res) => {
  const itemSchema = z.object({
    sourcePath: z.string().trim().startsWith("/"),
    targetPath: z.string().trim().nullable().optional(),
    statusCode: z.union([z.literal(301), z.literal(302), z.literal(404), z.literal(410)]).default(301),
    ruleType: z.enum(["REDIRECT", "GONE_SPAM"]).default("REDIRECT"),
    reason: z.string().max(400).optional(),
  });
  const parsed = z.object({ rules: z.array(itemSchema).min(1).max(200) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Provide 1 to 200 valid URL rules." });
    return;
  }

  let savedCount = 0;
  let skippedSpamHome = 0;
  for (const r of parsed.data.rules) {
    if (r.ruleType === "GONE_SPAM" && r.targetPath === "/") {
      skippedSpamHome += 1;
      continue;
    }
    const cleanTarget = r.ruleType === "GONE_SPAM" ? null : r.targetPath || null;
    if (r.ruleType === "REDIRECT" && !cleanTarget) {
      continue;
    }
    await UrlRuleModel.updateOne(
      { sourcePath: r.sourcePath },
      {
        $set: {
          sourcePath: r.sourcePath,
          targetPath: cleanTarget,
          statusCode: r.ruleType === "GONE_SPAM" ? 410 : r.statusCode,
          ruleType: r.ruleType,
          reason: r.reason || null,
          isActive: true,
        },
      },
      { upsert: true }
    );
    savedCount += 1;
  }

  const allRules = await UrlRuleModel.find().sort({ createdAt: -1 }).lean();
  res.status(201).json({
    success: true,
    savedCount,
    skippedSpamHome,
    rules: allRules,
    message: `Imported ${savedCount} URL rule(s).`,
  });
});

adminRouter.delete("/url-rules/:id", async (req, res) => {
  await UrlRuleModel.findByIdAndDelete(String(req.params.id));
  res.json({ success: true, message: "URL rule removed successfully." });
});

// --- 7. Email Delivery Logs & SPF/DKIM/DMARC Health ---
adminRouter.get("/email-logs", async (_req, res) => {
  const logs = await EmailLogModel.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ success: true, logs });
});

adminRouter.get("/email-health", async (_req, res) => {
  const row = await CompanySettingModel.findOne({ key: "company_profile" }).lean();
  const profile = (row?.value as Record<string, unknown>) ?? {};
  res.json({
    success: true,
    configuration: {
      smtpConfigured: Boolean(env.smtp.host && env.smtp.user),
      smtpHost: env.smtp.host || null,
      smtpPort: env.smtp.port,
      primaryEnquiryRecipient:
        (profile.primaryEmail as string) || env.smtp.primaryTo,
      additionalEnquiryRecipient:
        (profile.additionalEnquiryEmail as string) || env.smtp.additionalTo,
      autoConfirmationSender:
        (profile.confirmationSenderEmail as string) || env.smtp.confirmationFrom,
      customerReplyTo:
        (profile.customerReplyToEmail as string) ||
        (profile.primaryEmail as string) ||
        env.smtp.replyTo,
      dnsChecklist: [
        "SPF TXT on vaibhavsilks.com: v=spf1 include:_spf.<mail-provider> ip4:<server-ip> ~all (merge into existing SPF TXT without creating a second v=spf1 record)",
        "DKIM CNAME/TXT keys enabled for vaibhavsilks.com in your email provider & SMTP relay",
        "DMARC TXT on _dmarc.vaibhavsilks.com: v=DMARC1; p=none; rua=mailto:sales@vaibhavsilks.com (upgrade to p=quarantine after verifying alignment)",
      ],
    },
  });
});

adminRouter.post("/email-test", async (_req, res) => {
  const result = await verifySmtpConnection();
  res.json({ success: result.verified, ...result });
});

// --- 8. Company Profile Settings ---
adminRouter.get("/settings", async (_req, res) => {
  const row = await CompanySettingModel.findOne({ key: "company_profile" }).lean();
  res.json({ success: true, settings: row?.value ?? {} });
});

adminRouter.put("/settings", requireRole("OWNER", "ADMIN"), async (req, res) => {
  await CompanySettingModel.updateOne(
    { key: "company_profile" },
    { $set: { key: "company_profile", value: req.body } },
    { upsert: true }
  );
  res.json({ success: true, message: "Company & SEO settings saved successfully." });
});

// --- 9. Full Data Backup, Scheduled Snapshots & Restore (Owner / Admin) ---
adminRouter.get("/backup", requireRole("OWNER", "ADMIN"), async (_req, res) => {
  const payload = await buildBackupPayload();
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="vaibhav-silks-backup-${stamp}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

adminRouter.get("/backups", requireRole("OWNER", "ADMIN"), (_req, res) => {
  res.json({ success: true, snapshots: listBackupSnapshots() });
});

adminRouter.post("/backups", requireRole("OWNER", "ADMIN"), async (_req, res) => {
  const snapshot = await writeBackupSnapshot(true);
  res.status(201).json({
    success: true,
    snapshot,
    snapshots: listBackupSnapshots(),
    message: `Server snapshot "${snapshot.filename}" saved.`,
  });
});

adminRouter.get("/backups/:filename", requireRole("OWNER", "ADMIN"), (req, res) => {
  const resolved = resolveSafeBackupPath(String(req.params.filename));
  if (!resolved) {
    res.status(404).json({ success: false, error: "Backup snapshot not found." });
    return;
  }
  res.download(resolved, path.basename(resolved));
});

adminRouter.post("/backup/restore", requireRole("OWNER"), async (req, res) => {
  const payload = req.body as BackupSnapshotPayload | undefined;
  if (!payload || typeof payload !== "object" || !payload.collections) {
    res.status(400).json({
      success: false,
      error: "Invalid backup JSON file: missing 'collections' object.",
    });
    return;
  }
  try {
    const summary = await restoreBackupPayload(payload);
    res.json({
      success: true,
      summary,
      message: "Backup snapshot restored cleanly without overwriting admin accounts.",
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : "Failed to restore backup snapshot.",
    });
  }
});

// --- 10. Team & Administrator Access (Owner-Managed Roles) ---
adminRouter.get("/users", requireRole("OWNER", "ADMIN"), async (_req, res) => {
  const users = await UserModel.find()
    .select("-passwordHash")
    .sort({ createdAt: 1 })
    .lean();
  res.json({ success: true, users });
});

adminRouter.post("/users", requireRole("OWNER"), async (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(200),
    role: z.enum(["ADMIN", "EDITOR"]).default("EDITOR"),
    password: z.string().min(8).max(120),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: "Valid name, email, role (ADMIN/EDITOR), and password (min 8 chars) are required.",
      details: parsed.error.flatten(),
    });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const exists = await UserModel.findOne({ email }).lean();
  if (exists) {
    res.status(409).json({ success: false, error: "An account with this email already exists." });
    return;
  }

  const created = await UserModel.create({
    email,
    name: parsed.data.name,
    role: parsed.data.role,
    passwordHash: hashPassword(parsed.data.password),
    isActive: true,
  });

  res.status(201).json({
    success: true,
    message: `Team user "${email}" created with ${parsed.data.role} role.`,
    user: {
      _id: created._id,
      email: created.email,
      name: created.name,
      role: created.role,
      isActive: created.isActive,
      lastLoginAt: created.lastLoginAt,
    },
  });
});

adminRouter.patch("/users/:id", requireRole("OWNER"), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(120).optional(),
    role: z.enum(["ADMIN", "EDITOR"]).optional(),
    isActive: z.boolean().optional(),
    password: z.string().min(8).max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid user update payload." });
    return;
  }

  const target = await UserModel.findById(String(req.params.id));
  if (!target) {
    res.status(404).json({ success: false, error: "Team user not found." });
    return;
  }
  if (String(target._id) === req.user?.sub || target.role === "OWNER") {
    res.status(403).json({
      success: false,
      error: "Owner account role/status cannot be modified here; use Account Security to rotate password.",
    });
    return;
  }

  if (parsed.data.name !== undefined) target.name = parsed.data.name;
  if (parsed.data.role !== undefined) target.role = parsed.data.role;
  if (parsed.data.isActive !== undefined) target.isActive = parsed.data.isActive;
  if (parsed.data.password !== undefined) target.passwordHash = hashPassword(parsed.data.password);
  await target.save();

  res.json({
    success: true,
    message: `Updated "${target.email}" successfully.`,
    user: {
      _id: target._id,
      email: target.email,
      name: target.name,
      role: target.role,
      isActive: target.isActive,
      lastLoginAt: target.lastLoginAt,
    },
  });
});

adminRouter.delete("/users/:id", requireRole("OWNER"), async (req: AuthenticatedRequest, res) => {
  const target = await UserModel.findById(String(req.params.id));
  if (!target) {
    res.status(404).json({ success: false, error: "Team user not found." });
    return;
  }
  if (String(target._id) === req.user?.sub || target.role === "OWNER") {
    res.status(403).json({ success: false, error: "Cannot delete the Owner account." });
    return;
  }
  await UserModel.deleteOne({ _id: target._id });
  res.json({ success: true, message: `Removed team access for "${target.email}".` });
});
