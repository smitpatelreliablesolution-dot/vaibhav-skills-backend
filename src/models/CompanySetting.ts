import mongoose, { Schema, type InferSchemaType } from "mongoose";

const companySettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export type CompanySettingDoc = InferSchemaType<typeof companySettingSchema>;
export const CompanySettingModel =
  mongoose.models.CompanySetting || mongoose.model("CompanySetting", companySettingSchema);
