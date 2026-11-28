import mongoose, { Schema, type InferSchemaType } from "mongoose";

const translationOverrideSchema = new Schema(
  {
    locale: { type: String, required: true, lowercase: true, trim: true },
    keyPath: { type: String, required: true, trim: true },
    value: { type: String, required: true },
    updatedBy: { type: String, required: true },
  },
  { timestamps: true }
);

translationOverrideSchema.index({ locale: 1, keyPath: 1 }, { unique: true });

export type TranslationOverrideDoc = InferSchemaType<typeof translationOverrideSchema>;
export const TranslationOverrideModel =
  mongoose.models.TranslationOverride ||
  mongoose.model("TranslationOverride", translationOverrideSchema);
