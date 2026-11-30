import mongoose, { Schema, type InferSchemaType } from "mongoose";

const categorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sortOrder: { type: Number, required: true, index: true },
    pattern: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    translations: { type: Schema.Types.Mixed, required: true, default: {} },
    listedQualities: { type: [String], default: [] },
    relatedFinishedSlugs: { type: [String], default: [] },
    verifiedNote: { type: Schema.Types.Mixed, default: null },
    images: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type CategoryDoc = InferSchemaType<typeof categorySchema> & { _id: mongoose.Types.ObjectId };
export const CategoryModel =
  mongoose.models.Category || mongoose.model("Category", categorySchema);
