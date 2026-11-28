import mongoose, { Schema, type InferSchemaType } from "mongoose";

const mediaAssetSchema = new Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    assetKind: { type: String, default: "fabric" },
    altText: { type: Schema.Types.Mixed, default: {} },
    urlPath: { type: String, required: true },
  },
  { timestamps: true }
);

export type MediaAssetDoc = InferSchemaType<typeof mediaAssetSchema>;
export const MediaAssetModel =
  mongoose.models.MediaAsset || mongoose.model("MediaAsset", mediaAssetSchema);
