import mongoose, { Schema, type InferSchemaType } from "mongoose";

const enquirySchema = new Schema(
  {
    referenceId: { type: String, required: true, unique: true },
    locale: { type: String, default: "en" },
    companyName: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phoneWhatsapp: { type: String, default: "" },
    businessType: { type: String, default: "" },
    fabricQuality: { type: String, required: true, trim: true },
    quantity: { type: String, required: true, trim: true },
    gsm: { type: String, default: "" },
    width: { type: String, default: "" },
    colourDesign: { type: String, default: "" },
    application: { type: String, default: "" },
    destinationPort: { type: String, default: "" },
    additionalRequirements: { type: String, default: "" },
    attachmentPath: { type: String, default: null },
    attachmentOriginalName: { type: String, default: null },
    attachmentMime: { type: String, default: null },
    attachmentSize: { type: Number, default: null },
    privacyConsent: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ["NEW", "REVIEWED", "QUOTED", "ARCHIVED"],
      default: "NEW",
      index: true,
    },
    internalNotes: { type: String, default: "" },
  },
  { timestamps: true }
);

export type EnquiryDoc = InferSchemaType<typeof enquirySchema> & { _id: mongoose.Types.ObjectId };
export const EnquiryModel = mongoose.models.Enquiry || mongoose.model("Enquiry", enquirySchema);
