import mongoose, { Schema, type InferSchemaType } from "mongoose";

const urlRuleSchema = new Schema(
  {
    sourcePath: { type: String, required: true, unique: true, trim: true },
    targetPath: { type: String, default: null },
    statusCode: { type: Number, enum: [301, 302, 404, 410], default: 301 },
    ruleType: { type: String, enum: ["REDIRECT", "GONE_SPAM"], default: "REDIRECT" },
    reason: { type: String, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type UrlRuleDoc = InferSchemaType<typeof urlRuleSchema>;
export const UrlRuleModel = mongoose.models.UrlRule || mongoose.model("UrlRule", urlRuleSchema);
