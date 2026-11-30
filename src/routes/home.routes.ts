import { Router } from "express";
import { CompanySettingModel } from "../models/CompanySetting.js";
import { CategoryModel } from "../models/Category.js";
import { ProductModel } from "../models/Product.js";
import { FinishedProductModel } from "../models/FinishedProduct.js";
import { ApplicationHubModel } from "../models/ApplicationHub.js";
import { LocaleConfigModel } from "../models/LocaleConfig.js";
import { TranslationOverrideModel } from "../models/TranslationOverride.js";

export const homeRouter = Router();

homeRouter.get("/home", async (req, res) => {
  const locale = typeof req.query.locale === "string" ? req.query.locale.toLowerCase() : "en";

  const [
    companySetting,
    categories,
    featuredProduct,
    finishedProducts,
    applications,
    locales,
    homeOverrides,
  ] = await Promise.all([
    CompanySettingModel.findOne({ key: "company_profile" }).lean(),
    CategoryModel.find({ isActive: true }).sort({ sortOrder: 1, _id: 1 }).lean(),
    ProductModel.findOne({ isFeaturedDemo: true, isActive: true }).lean(),
    FinishedProductModel.find({ isActive: true }).sort({ sortOrder: 1, _id: 1 }).lean(),
    ApplicationHubModel.find({ isActive: true }).sort({ sortOrder: 1, _id: 1 }).lean(),
    LocaleConfigModel.find({ isActive: true }).sort({ sortOrder: 1, _id: 1 }).lean(),
    TranslationOverrideModel.find({ locale, keyPath: /^home\./ }).lean(),
  ]);

  const company = (companySetting?.value as Record<string, unknown>) ?? {};
  const overrides: Record<string, string> = {};
  for (const row of homeOverrides) {
    overrides[row.keyPath.replace(/^home\./, "")] = row.value;
  }

  res.json({
    success: true,
    company,
    locales,
    categories,
    featuredProduct: featuredProduct
      ? { ...featuredProduct, canonicalCategory: featuredProduct.canonicalCategorySlug }
      : null,
    finishedProducts,
    applications,
    homeOverrides: overrides,
    metrics: {
      establishedYear: (company.establishedYear as number) ?? 1990,
      categoryCount: categories.length,
      finishedCount: finishedProducts.length,
    },
  });
});
