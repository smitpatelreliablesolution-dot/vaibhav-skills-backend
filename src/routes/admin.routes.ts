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
import { LocaleConfigModel } from "../models/LocaleConfig.js";
import { TranslationOverrideModel } from "../models/TranslationOverride.js";
import { MediaAssetModel } from "../models/MediaAsset.js";
import { UrlRuleModel } from "../models/UrlRule.js";
import { EmailLogModel } from "../models/EmailLog.js";
import { CompanySettingModel } from "../models/CompanySetting.js";

export const adminRouter = Router();
const mediaUpload = createUploadMiddleware("media");

adminRouter.use(requireAuth);

// --- 1. Dashboard Summary ---
adminRouter.get("/dashboard", async (_req, res) => {
  const [totalEnquiries, newEnquiries, totalProducts, totalCategories, duplicateSortNumbers] =
    await Promise.all([
      EnquiryModel.countDocuments(),
      EnquiryModel.countDocuments({ status: "NEW" }),
      ProductModel.countDocuments(),
      CategoryModel.countDocuments(),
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
  res.json({ success: true });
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

// --- 3. Products & Categories CRUD ---
adminRouter.get("/categories", async (_req, res) => {
  const categories = await CategoryModel.find().sort({ sortOrder: 1 }).lean();
  res.json({ success: true, categories });
});

adminRouter.put("/categories/:slug", async (req, res) => {
  const schema = z.object({
    sortOrder: z.number().int().min(1).optional(),
    isActive: z.boolean().optional(),
    translations: z.record(z.unknown()).optional(),
    listedQualities: z.array(z.string()).optional(),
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
  res.json({ success: true, category: updated });
});

adminRouter.get("/products", async (_req, res) => {
  const products = await ProductModel.find().sort({ sortNumber: 1, _id: 1 }).lean();
  res.json({ success: true, products });
});

const productUpsertSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  canonicalCategorySlug: z.string().min(2),
  crossLinkedCategories: z.array(z.string()).default([]),
  tradeName: z.string().min(2).max(200),
  sortNumber: z.number().int().min(1),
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

  await ProductModel.updateOne({ slug: d.slug }, { $set: d }, { upsert: true });

  res.status(201).json({
    success: true,
    duplicateSortWarning:
      dupSort.length > 0
        ? `Sort number ${d.sortNumber} is also assigned to: ${dupSort.map((x) => x.tradeName).join(", ")}. Please review.`
        : null,
  });
});

adminRouter.delete("/products/:slug", requireRole("OWNER", "ADMIN"), async (req, res) => {
  await ProductModel.deleteOne({ slug: String(req.params.slug) });
  res.json({ success: true });
});

// --- 4. Multilingual Locales & Manual Translation Editor ---
adminRouter.get("/locales", async (_req, res) => {
  const locales = await LocaleConfigModel.find().sort({ sortOrder: 1 }).lean();
  res.json({ success: true, locales });
});

adminRouter.post("/locales", requireRole("OWNER", "ADMIN"), async (req, res) => {
  const schema = z.object({
    code: z.string().regex(/^[a-z]{2,5}$/),
    name: z.string().min(2),
    nativeName: z.string().min(2),
    dir: z.enum(["ltr", "rtl"]).default("ltr"),
    hreflang: z.string().min(2),
    sortOrder: z.number().int().default(10),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid locale definition." });
    return;
  }

  const l = parsed.data;
  await LocaleConfigModel.updateOne(
    { code: l.code },
    { $set: { ...l, isActive: true, isDefault: false } },
    { upsert: true }
  );
  res.status(201).json({ success: true });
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
  await TranslationOverrideModel.updateOne(
    { locale, keyPath: parsed.data.keyPath },
    {
      $set: {
        locale,
        keyPath: parsed.data.keyPath,
        value: parsed.data.value,
        updatedBy: req.user?.email || "admin",
      },
    },
    { upsert: true }
  );
  res.json({ success: true });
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

  await UrlRuleModel.updateOne(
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
    { upsert: true }
  );
  res.status(201).json({ success: true });
});

adminRouter.delete("/url-rules/:id", async (req, res) => {
  await UrlRuleModel.findByIdAndDelete(String(req.params.id));
  res.json({ success: true });
});

// --- 7. Email Delivery Logs & SPF/DKIM/DMARC Health ---
adminRouter.get("/email-logs", async (_req, res) => {
  const logs = await EmailLogModel.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ success: true, logs });
});

adminRouter.get("/email-health", (_req, res) => {
  res.json({
    success: true,
    configuration: {
      smtpConfigured: Boolean(env.smtp.host && env.smtp.user),
      primaryEnquiryRecipient: env.smtp.primaryTo,
      additionalEnquiryRecipient: env.smtp.additionalTo,
      autoConfirmationSender: env.smtp.confirmationFrom,
      customerReplyTo: env.smtp.replyTo,
      dnsChecklist: [
        "SPF TXT record on vaibhavsilks.com includes your active mail provider & website SMTP relay IP",
        "DKIM CNAME/TXT keys enabled for vaibhavsilks.com",
        "DMARC TXT record (_dmarc.vaibhavsilks.com) configured (p=quarantine or p=none during initial monitoring)",
      ],
    },
  });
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
  res.json({ success: true });
});
