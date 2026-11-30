import { CategoryModel } from "../models/Category.js";
import { ProductModel } from "../models/Product.js";
import { FinishedProductModel } from "../models/FinishedProduct.js";
import { ApplicationHubModel } from "../models/ApplicationHub.js";
import { TranslationOverrideModel } from "../models/TranslationOverride.js";

const PROTECTED_PATTERNS = [
  /\{[a-zA-Z0-9_]+\}/g,
  /Vaibhav Silks/g,
  /sales@vaibhavsilks\.com/gi,
  /vaibhav@vaibhavsilks\.com/gi,
  /info@vaibhavsilks\.com/gi,
  /\bGSM\b/g,
  /\bMOQ\b/g,
  /\bB2B\b/g,
  /\bFCL\b/g,
  /\bPFD\b/g,
  /\bRFD\b/g,
];

function maskProtectedTokens(input: string): { masked: string; tokens: string[] } {
  const tokens: string[] = [];
  let masked = input;
  for (const re of PROTECTED_PATTERNS) {
    masked = masked.replace(re, (match) => {
      const idx = tokens.length;
      tokens.push(match);
      return `__VS_TOK_${idx}__`;
    });
  }
  return { masked, tokens };
}

function restoreProtectedTokens(translated: string, tokens: string[]): string {
  let out = translated;
  for (let i = 0; i < tokens.length; i++) {
    const tokenRe = new RegExp(`__\\s*VS_TOK_${i}\\s*__`, "gi");
    out = out.replace(tokenRe, tokens[i]);
  }
  return out;
}

function mapProviderLocale(code: string): string {
  const lower = code.toLowerCase();
  if (lower === "zh") return "zh-CN";
  return lower;
}

async function translateSingleText(text: string, targetLocale: string): Promise<string | null> {
  const trimmed = text.trim();
  if (!trimmed) return text;

  const { masked, tokens } = maskProtectedTokens(text);
  const tl = mapProviderLocale(targetLocale);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
    tl
  )}&dt=t&q=${encodeURIComponent(masked)}`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const joined = (data[0] as unknown[])
      .map((chunk) => (Array.isArray(chunk) && typeof chunk[0] === "string" ? chunk[0] : ""))
      .join("");
    if (!joined.trim()) return null;
    return restoreProtectedTokens(joined, tokens);
  } catch {
    return null;
  }
}

async function batchTranslateStrings(
  uniqueTexts: string[],
  targetLocale: string
): Promise<Map<string, string>> {
  const cache = new Map<string, string>();
  const concurrency = 6;
  let cursor = 0;

  async function worker() {
    while (cursor < uniqueTexts.length) {
      const idx = cursor++;
      const src = uniqueTexts[idx];
      if (!src || !src.trim() || cache.has(src)) continue;
      const out = await translateSingleText(src, targetLocale);
      if (out && out.trim()) {
        cache.set(src, out);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(1, uniqueTexts.length)) }, () => worker())
  );
  return cache;
}

function hasText(val: unknown): val is string {
  return typeof val === "string" && val.trim().length > 0;
}

export interface AutoTranslateSummary {
  locale: string;
  mode: "translated" | "partial_or_offline" | "skipped";
  translatedOverrides: number;
  updatedCategories: number;
  updatedProducts: number;
  updatedFinishedProducts: number;
  updatedApplications: number;
}

export async function autoTranslateLocale({
  targetLocale,
  sourceTexts = {},
  updatedBy = "auto-translate",
}: {
  targetLocale: string;
  sourceTexts?: Record<string, string>;
  updatedBy?: string;
}): Promise<AutoTranslateSummary> {
  const loc = targetLocale.trim().toLowerCase();
  const emptySummary: AutoTranslateSummary = {
    locale: loc,
    mode: "skipped",
    translatedOverrides: 0,
    updatedCategories: 0,
    updatedProducts: 0,
    updatedFinishedProducts: 0,
    updatedApplications: 0,
  };

  if (
    !loc ||
    loc === "en" ||
    process.env.DISABLE_AUTO_TRANSLATE === "true" ||
    process.env.NODE_ENV === "test"
  ) {
    return emptySummary;
  }

  const [existingOverrides, categories, products, finishedProducts, applications] =
    await Promise.all([
      TranslationOverrideModel.find({ locale: loc }).select("keyPath").lean(),
      CategoryModel.find().lean(),
      ProductModel.find().lean(),
      FinishedProductModel.find().lean(),
      ApplicationHubModel.find().lean(),
    ]);

  const existingOverrideKeys = new Set(existingOverrides.map((o) => o.keyPath));
  const pendingTexts = new Set<string>();

  // 1. Collect UI page strings needing translation
  const uiEntriesToTranslate: [string, string][] = [];
  for (const [keyPath, enVal] of Object.entries(sourceTexts)) {
    if (!existingOverrideKeys.has(keyPath) && hasText(enVal)) {
      uiEntriesToTranslate.push([keyPath, enVal]);
      pendingTexts.add(enVal);
    }
  }

  // 2. Collect Category strings
  const catFields = [
    "name",
    "shortTagline",
    "intro",
    "seoTitle",
    "seoH1",
    "seoDescription",
    "regionalCopy",
    "verifiedNote",
  ] as const;
  for (const cat of categories) {
    const t = (cat.translations as Record<string, Record<string, unknown>> | undefined) ?? {};
    const enLoc = t.en ?? {};
    const tgtLoc = t[loc] ?? {};
    for (const f of catFields) {
      if (!hasText(tgtLoc[f]) && hasText(enLoc[f])) {
        pendingTexts.add(enLoc[f]);
      }
    }
  }

  // 3. Collect Product strings
  for (const prod of products) {
    const t = (prod.translations as Record<string, Record<string, unknown>> | undefined) ?? {};
    const enLoc = t.en ?? {};
    const tgtLoc = t[loc] ?? {};
    for (const f of ["shortSummary", "description", "seoDescription"] as const) {
      if (!hasText(tgtLoc[f]) && hasText(enLoc[f])) {
        pendingTexts.add(enLoc[f]);
      }
    }
    const enSpecs = (enLoc.specs as Record<string, unknown> | undefined) ?? {};
    const tgtSpecs = (tgtLoc.specs as Record<string, unknown> | undefined) ?? {};
    for (const [sk, sv] of Object.entries(enSpecs)) {
      if (!hasText(tgtSpecs[sk]) && hasText(sv)) {
        pendingTexts.add(sv);
      }
    }
    const enApps = Array.isArray(enLoc.applications) ? (enLoc.applications as unknown[]) : [];
    const tgtApps = Array.isArray(tgtLoc.applications) ? (tgtLoc.applications as unknown[]) : [];
    if (tgtApps.length === 0 && enApps.length > 0) {
      for (const app of enApps) {
        if (hasText(app)) pendingTexts.add(app);
      }
    }
  }

  // 4. Collect Finished Product strings
  const finFields = [
    "name",
    "shortDesc",
    "description",
    "dimensions",
    "fabricChoices",
    "finishing",
  ] as const;
  for (const fin of finishedProducts) {
    const t = (fin.translations as Record<string, Record<string, unknown>> | undefined) ?? {};
    const enLoc = t.en ?? {};
    const tgtLoc = t[loc] ?? {};
    for (const f of finFields) {
      if (!hasText(tgtLoc[f]) && hasText(enLoc[f])) {
        pendingTexts.add(enLoc[f]);
      }
    }
  }

  // 5. Collect Application Hub strings + subSections
  const appFields = [
    "title",
    "h1",
    "seoTitle",
    "seoDescription",
    "countriesOrFocus",
    "summary",
    "body",
    "ctaNote",
  ] as const;
  for (const hub of applications) {
    const t = (hub.translations as Record<string, Record<string, unknown>> | undefined) ?? {};
    const enLoc = t.en ?? {};
    const tgtLoc = t[loc] ?? {};
    for (const f of appFields) {
      if (!hasText(tgtLoc[f]) && hasText(enLoc[f])) {
        pendingTexts.add(enLoc[f]);
      }
    }
    const subs = Array.isArray(hub.subSections)
      ? (hub.subSections as { heading?: Record<string, string>; body?: Record<string, string> }[])
      : [];
    for (const sub of subs) {
      if (!hasText(sub.heading?.[loc]) && hasText(sub.heading?.en)) {
        pendingTexts.add(sub.heading.en);
      }
      if (!hasText(sub.body?.[loc]) && hasText(sub.body?.en)) {
        pendingTexts.add(sub.body.en);
      }
    }
  }

  const uniqueList = Array.from(pendingTexts);
  if (uniqueList.length === 0) {
    return emptySummary;
  }

  const translatedMap = await batchTranslateStrings(uniqueList, loc);
  if (translatedMap.size === 0) {
    return { ...emptySummary, mode: "partial_or_offline" };
  }

  let translatedOverrides = 0;
  const overrideOps = [];
  for (const [keyPath, enVal] of uiEntriesToTranslate) {
    const tr = translatedMap.get(enVal);
    if (tr) {
      overrideOps.push({
        updateOne: {
          filter: { locale: loc, keyPath },
          update: { $setOnInsert: { locale: loc, keyPath, value: tr, updatedBy } },
          upsert: true,
        },
      });
    }
  }
  if (overrideOps.length > 0) {
    const bulkRes = await TranslationOverrideModel.bulkWrite(overrideOps);
    translatedOverrides = bulkRes.upsertedCount || overrideOps.length;
  }

  let updatedCategories = 0;
  for (const cat of categories) {
    const t = (cat.translations as Record<string, Record<string, unknown>> | undefined) ?? {};
    const enLoc = t.en ?? {};
    const tgtLoc = t[loc] ?? {};
    const setFields: Record<string, unknown> = {};
    for (const f of catFields) {
      if (!hasText(tgtLoc[f]) && hasText(enLoc[f])) {
        const tr = translatedMap.get(enLoc[f]);
        if (tr) setFields[`translations.${loc}.${f}`] = tr;
      }
    }
    if (Object.keys(setFields).length > 0) {
      await CategoryModel.updateOne({ _id: cat._id }, { $set: setFields });
      updatedCategories++;
    }
  }

  let updatedProducts = 0;
  for (const prod of products) {
    const t = (prod.translations as Record<string, Record<string, unknown>> | undefined) ?? {};
    const enLoc = t.en ?? {};
    const tgtLoc = t[loc] ?? {};
    const setFields: Record<string, unknown> = {};
    for (const f of ["shortSummary", "description", "seoDescription"] as const) {
      if (!hasText(tgtLoc[f]) && hasText(enLoc[f])) {
        const tr = translatedMap.get(enLoc[f]);
        if (tr) setFields[`translations.${loc}.${f}`] = tr;
      }
    }
    const enSpecs = (enLoc.specs as Record<string, unknown> | undefined) ?? {};
    const tgtSpecs = (tgtLoc.specs as Record<string, unknown> | undefined) ?? {};
    for (const [sk, sv] of Object.entries(enSpecs)) {
      if (!hasText(tgtSpecs[sk]) && hasText(sv)) {
        const tr = translatedMap.get(sv);
        if (tr) setFields[`translations.${loc}.specs.${sk}`] = tr;
      }
    }
    const enApps = Array.isArray(enLoc.applications) ? (enLoc.applications as unknown[]) : [];
    const tgtApps = Array.isArray(tgtLoc.applications) ? (tgtLoc.applications as unknown[]) : [];
    if (tgtApps.length === 0 && enApps.length > 0) {
      const translatedApps = enApps
        .filter((a): a is string => hasText(a))
        .map((a) => translatedMap.get(a) || a);
      if (translatedApps.length > 0) {
        setFields[`translations.${loc}.applications`] = translatedApps;
      }
    }
    if (Object.keys(setFields).length > 0) {
      await ProductModel.updateOne({ _id: prod._id }, { $set: setFields });
      updatedProducts++;
    }
  }

  let updatedFinishedProducts = 0;
  for (const fin of finishedProducts) {
    const t = (fin.translations as Record<string, Record<string, unknown>> | undefined) ?? {};
    const enLoc = t.en ?? {};
    const tgtLoc = t[loc] ?? {};
    const setFields: Record<string, unknown> = {};
    for (const f of finFields) {
      if (!hasText(tgtLoc[f]) && hasText(enLoc[f])) {
        const tr = translatedMap.get(enLoc[f]);
        if (tr) setFields[`translations.${loc}.${f}`] = tr;
      }
    }
    if (Object.keys(setFields).length > 0) {
      await FinishedProductModel.updateOne({ _id: fin._id }, { $set: setFields });
      updatedFinishedProducts++;
    }
  }

  let updatedApplications = 0;
  for (const hub of applications) {
    const t = (hub.translations as Record<string, Record<string, unknown>> | undefined) ?? {};
    const enLoc = t.en ?? {};
    const tgtLoc = t[loc] ?? {};
    const setFields: Record<string, unknown> = {};
    for (const f of appFields) {
      if (!hasText(tgtLoc[f]) && hasText(enLoc[f])) {
        const tr = translatedMap.get(enLoc[f]);
        if (tr) setFields[`translations.${loc}.${f}`] = tr;
      }
    }
    const subs = Array.isArray(hub.subSections)
      ? (hub.subSections as { heading?: Record<string, string>; body?: Record<string, string> }[])
      : [];
    subs.forEach((sub, idx) => {
      if (!hasText(sub.heading?.[loc]) && hasText(sub.heading?.en)) {
        const trH = translatedMap.get(sub.heading.en);
        if (trH) setFields[`subSections.${idx}.heading.${loc}`] = trH;
      }
      if (!hasText(sub.body?.[loc]) && hasText(sub.body?.en)) {
        const trB = translatedMap.get(sub.body.en);
        if (trB) setFields[`subSections.${idx}.body.${loc}`] = trB;
      }
    });
    if (Object.keys(setFields).length > 0) {
      await ApplicationHubModel.updateOne({ _id: hub._id }, { $set: setFields });
      updatedApplications++;
    }
  }

  const totalTranslated =
    translatedOverrides +
    updatedCategories +
    updatedProducts +
    updatedFinishedProducts +
    updatedApplications;

  return {
    locale: loc,
    mode:
      translatedMap.size < uniqueList.length && totalTranslated === 0
        ? "partial_or_offline"
        : "translated",
    translatedOverrides,
    updatedCategories,
    updatedProducts,
    updatedFinishedProducts,
    updatedApplications,
  };
}
