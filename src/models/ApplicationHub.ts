import mongoose, { Schema, type InferSchemaType } from "mongoose";

const applicationHubSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sortOrder: { type: Number, required: true, default: 10, index: true },
    isRegional: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true },
    recommendedCategories: { type: [String], default: [] },
    translations: { type: Schema.Types.Mixed, required: true, default: {} },
    subSections: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export type ApplicationHubDoc = InferSchemaType<typeof applicationHubSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const ApplicationHubModel =
  mongoose.models.ApplicationHub || mongoose.model("ApplicationHub", applicationHubSchema);
