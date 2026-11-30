import mongoose, { Schema, type InferSchemaType } from "mongoose";

const finishedProductSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sortOrder: { type: Number, required: true, default: 10, index: true },
    linkFromUniformHub: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    translations: { type: Schema.Types.Mixed, required: true, default: {} },
    images: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type FinishedProductDoc = InferSchemaType<typeof finishedProductSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const FinishedProductModel =
  mongoose.models.FinishedProduct || mongoose.model("FinishedProduct", finishedProductSchema);
