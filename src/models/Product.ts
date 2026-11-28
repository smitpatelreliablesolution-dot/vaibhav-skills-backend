import mongoose, { Schema, type InferSchemaType } from "mongoose";

const productSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    canonicalCategorySlug: { type: String, required: true, index: true },
    crossLinkedCategories: { type: [String], default: [], index: true },
    tradeName: { type: String, required: true, trim: true },
    sortNumber: { type: Number, required: true, default: 100, index: true },
    pattern: { type: String, required: true, default: "chiffon" },
    isFeaturedDemo: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    translations: { type: Schema.Types.Mixed, required: true, default: {} },
    images: { type: Schema.Types.Mixed, default: {} },
    regionalMarkets: { type: [String], default: [] },
  },
  { timestamps: true }
);

export type ProductDoc = InferSchemaType<typeof productSchema> & { _id: mongoose.Types.ObjectId };
export const ProductModel = mongoose.models.Product || mongoose.model("Product", productSchema);
