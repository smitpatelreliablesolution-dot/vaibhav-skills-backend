import mongoose, { Schema, type InferSchemaType } from "mongoose";

const localeConfigSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    nativeName: { type: String, required: true, trim: true },
    dir: { type: String, enum: ["ltr", "rtl"], default: "ltr" },
    hreflang: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 10 },
  },
  { timestamps: true }
);

export type LocaleConfigDoc = InferSchemaType<typeof localeConfigSchema>;
export const LocaleConfigModel =
  mongoose.models.LocaleConfig || mongoose.model("LocaleConfig", localeConfigSchema);
