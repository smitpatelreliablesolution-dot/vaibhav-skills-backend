import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { env } from "../config/env.js";
import { isMongoConnected } from "../db/mongo.js";
import { CompanySettingModel } from "../models/CompanySetting.js";
import { LocaleConfigModel } from "../models/LocaleConfig.js";
import { CategoryModel } from "../models/Category.js";
import { ProductModel } from "../models/Product.js";
import { FinishedProductModel } from "../models/FinishedProduct.js";
import { ApplicationHubModel } from "../models/ApplicationHub.js";
import { TranslationOverrideModel } from "../models/TranslationOverride.js";
import { UrlRuleModel } from "../models/UrlRule.js";
import { EnquiryModel } from "../models/Enquiry.js";
import { createUploadMiddleware } from "../middleware/upload.js";
import { dispatchEnquiryEmails } from "../services/mailer.js";

export const publicRouter = Router();

const enquiryUpload = createUploadMiddleware("enquiries");

const enquiryRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Too many enquiries submitted. Please wait and retry." },
});

const enquirySchema = z.object({
  locale: z.string().min(2).max(10).default("en"),
  companyName: z.string().trim().min(2).max(200),
  contactPerson: z.string().trim().min(2).max(150),
  country: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(200),
  phoneWhatsapp: z.string().trim().max(60).optional().default(""),
  businessType: z.string().trim().max(80).optional().default(""),
  fabricQuality: z.string().trim().min(2).max(200),
  quantity: z.string().trim().min(1).max(120),
  gsm: z.string().trim().max(80).optional().default(""),
  width: z.string().trim().max(80).optional().default(""),
  colourDesign: z.string().trim().max(200).optional().default(""),
  application: z.string().trim().max(200).optional().default(""),
  destinationPort: z.string().trim().max(150).optional().default(""),
  additionalRequirements: z.string().trim().max(2000).optional().default(""),
  privacyConsent: z.union([z.literal("true"), z.literal(true), z.literal("1")]),
});

publicRouter.get("/health", (_req, res) => {
  res.json({
    success: isMongoConnected(),
    service: "vaibhav-backend",
    database: isMongoConnected() ? "mongodb-connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

publicRouter.get("/company", async (_req, res) => {
  const setting = await CompanySettingModel.findOne({ key: "company_profile" }).lean();
  const locales = await LocaleConfigModel.find({ isActive: true }).sort({ sortOrder: 1, _id: 1 }).lean();
  res.json({
    success: true,
    company: setting?.value ?? {},
    locales,
  });
});

publicRouter.get("/categories", async (_req, res) => {
  const categories = await CategoryModel.find({ isActive: true }).sort({ sortOrder: 1, _id: 1 }).lean();
  res.json({ success: true, categories });
});

publicRouter.get("/categories/:slug", async (req, res) => {
  const category = await CategoryModel.findOne({
    slug: String(req.params.slug),
    isActive: true,
  }).lean();

  if (!category) {
    res.status(404).json({ success: false, error: "Category not found." });
    return;
  }
  res.json({ success: true, category });
});

publicRouter.get("/products", async (req, res) => {
  const categoryFilter = typeof req.query.category === "string" ? req.query.category : "";
  const query = categoryFilter
    ? {
        isActive: true,
        $or: [
          { canonicalCategorySlug: categoryFilter },
          { crossLinkedCategories: categoryFilter },
        ],
      }
    : { isActive: true };

  const products = await ProductModel.find(query).sort({ sortNumber: 1, _id: 1 }).lean();
  res.json({
    success: true,
    products: products.map((p) => ({
      ...p,
      canonicalCategory: p.canonicalCategorySlug,
    })),
  });
});

publicRouter.get("/products/:slug", async (req, res) => {
  const product = await ProductModel.findOne({
    slug: String(req.params.slug),
    isActive: true,
  }).lean();

  if (!product) {
    res.status(404).json({ success: false, error: "Product not found." });
    return;
  }

  res.json({
    success: true,
    product: {
      ...product,
      canonicalCategory: product.canonicalCategorySlug,
    },
  });
});

publicRouter.get("/translations/:locale", async (req, res) => {
  const rows = await TranslationOverrideModel.find({
    locale: String(req.params.locale).toLowerCase(),
  }).lean();
  const overrides: Record<string, string> = {};
  for (const row of rows) {
    overrides[row.keyPath] = row.value;
  }
  res.json({ success: true, locale: req.params.locale, overrides });
});

publicRouter.get("/redirects", async (_req, res) => {
  const rules = await UrlRuleModel.find({ isActive: true })
    .select("sourcePath targetPath statusCode ruleType -_id")
    .lean();
  res.json({ success: true, rules });
});

publicRouter.get("/locales", async (_req, res) => {
  const locales = await LocaleConfigModel.find({ isActive: true }).sort({ sortOrder: 1, _id: 1 }).lean();
  res.json({ success: true, locales });
});

publicRouter.get("/finished-products", async (_req, res) => {
  const finishedProducts = await FinishedProductModel.find({ isActive: true })
    .sort({ sortOrder: 1, _id: 1 })
    .lean();
  res.json({ success: true, finishedProducts });
});

publicRouter.get("/finished-products/:slug", async (req, res) => {
  const item = await FinishedProductModel.findOne({
    slug: String(req.params.slug),
    isActive: true,
  }).lean();
  if (!item) {
    res.status(404).json({ success: false, error: "Finished product not found." });
    return;
  }
  res.json({ success: true, finishedProduct: item });
});

publicRouter.get("/applications", async (_req, res) => {
  const applications = await ApplicationHubModel.find({ isActive: true })
    .sort({ sortOrder: 1, _id: 1 })
    .lean();
  res.json({ success: true, applications });
});

publicRouter.get("/applications/:slug", async (req, res) => {
  const hub = await ApplicationHubModel.findOne({
    slug: String(req.params.slug),
    isActive: true,
  }).lean();
  if (!hub) {
    res.status(404).json({ success: false, error: "Application hub not found." });
    return;
  }
  res.json({ success: true, application: hub });
});

async function verifyTurnstileToken(token: string, remoteIp?: string): Promise<boolean> {
  if (!env.turnstileSecretKey || env.nodeEnv === "test") return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({
      secret: env.turnstileSecretKey,
      response: token,
      ...(remoteIp ? { remoteip: remoteIp } : {}),
    });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

publicRouter.post(
  "/enquiries",
  enquiryRateLimit,
  enquiryUpload.single("attachment"),
  async (req, res) => {
    const honeypot = typeof req.body?.website_url === "string" ? req.body.website_url.trim() : "";
    const rawElapsed = req.body?.formElapsedMs;
    const elapsedMs = rawElapsed !== undefined ? Number(rawElapsed) : NaN;
    if (honeypot || (Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < 1200)) {
      res.status(200).json({ success: true, referenceId: "VS-FILTERED" });
      return;
    }

    const turnstileToken =
      typeof req.body?.["cf-turnstile-response"] === "string"
        ? req.body["cf-turnstile-response"].trim()
        : "";
    const turnstileOk = await verifyTurnstileToken(turnstileToken, req.ip);
    if (!turnstileOk) {
      res.status(400).json({
        success: false,
        error: "Anti-bot verification failed. Please complete the verification check and retry.",
      });
      return;
    }

    const parsed = enquirySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: "Please verify all mandatory fields and privacy consent.",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const d = parsed.data;
    const linkMatches = `${d.additionalRequirements} ${d.colourDesign}`.match(/https?:\/\//gi);
    if (linkMatches && linkMatches.length > 3) {
      res.status(400).json({
        success: false,
        error: "Too many external links in enquiry message.",
      });
      return;
    }
    const referenceId = `VS-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
    const file = req.file;

    const enquiry = await EnquiryModel.create({
      referenceId,
      locale: d.locale,
      companyName: d.companyName,
      contactPerson: d.contactPerson,
      country: d.country,
      email: d.email,
      phoneWhatsapp: d.phoneWhatsapp,
      businessType: d.businessType,
      fabricQuality: d.fabricQuality,
      quantity: d.quantity,
      gsm: d.gsm,
      width: d.width,
      colourDesign: d.colourDesign,
      application: d.application,
      destinationPort: d.destinationPort,
      additionalRequirements: d.additionalRequirements,
      attachmentPath: file?.path || null,
      attachmentOriginalName: file?.originalname || null,
      attachmentMime: file?.mimetype || null,
      attachmentSize: file?.size || null,
      privacyConsent: true,
      status: "NEW",
    });

    const mailResult = await dispatchEnquiryEmails({
      enquiryId: enquiry._id,
      referenceId,
      locale: d.locale,
      companyName: d.companyName,
      contactPerson: d.contactPerson,
      country: d.country,
      email: d.email,
      phoneWhatsapp: d.phoneWhatsapp,
      businessType: d.businessType,
      fabricQuality: d.fabricQuality,
      quantity: d.quantity,
      gsm: d.gsm,
      width: d.width,
      colourDesign: d.colourDesign,
      application: d.application,
      destinationPort: d.destinationPort,
      additionalRequirements: d.additionalRequirements,
      attachmentPath: file?.path || null,
      attachmentOriginalName: file?.originalname || null,
    });

    res.status(201).json({
      success: true,
      referenceId,
      routedTo: mailResult.internalRecipients,
      emailMode: mailResult.mode,
    });
  }
);
