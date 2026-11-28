import { Router } from "express";
import { CompanySettingModel } from "../models/CompanySetting.js";
import { CategoryModel } from "../models/Category.js";
import { ProductModel } from "../models/Product.js";

export const homeRouter = Router();

homeRouter.get("/home", async (_req, res) => {
  // Fetch company profile from MongoDB
  const companySetting = await CompanySettingModel.findOne({ key: "company_profile" }).lean();
  const company = (companySetting?.value as Record<string, unknown>) ?? {};

  // Fabric + finished product counts from DB
  const categoryCount = await CategoryModel.countDocuments({ isActive: true });
  const featuredProduct = await ProductModel.findOne({ isFeaturedDemo: true, isActive: true }).lean();

  const data = {
    heroEyebrow: "Premium Textile Manufacturer",
    heroH1: `${(company.brandName as string) ?? "Vaibhav Silks"} – Excellence in Fabrics`,
    heroSubtitle: "Quality fabrics for global B2B markets",
    heroMetrics: {
      estLabel: "Est.",
      estValue: String((company.establishedYear as number) ?? 1990),
      categoriesLabel: "Categories",
      categoriesValue: String(categoryCount),
      exportLabel: "Export",
      exportValue: "Worldwide",
      facilityLabel: "Facility",
      facilityValue: "State‑of‑the‑Art",
    },
    aboutEyebrow: "About Us",
    aboutHeading: "Trusted Textile Partner",
    aboutBody: "We specialize in high‑quality fabrics for importers, wholesalers, and manufacturers across the globe.",
    fabricsEyebrow: "Our Fabrics",
    fabricsHeading: "Explore Our Range",
    fabricsSubheading: `${categoryCount} categories of premium textiles`,
    finishedEyebrow: "Finished Products",
    finishedHeading: "Uniform & Finished Textiles",
    finishedSubheading: "Durable, stylish solutions for corporate wear",
    company,
    featuredProductSlug: (featuredProduct?.slug as string) ?? null,
  };

  res.json({ success: true, ...data });
});
