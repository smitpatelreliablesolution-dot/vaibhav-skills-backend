import mongoose, { Schema, type InferSchemaType } from "mongoose";

const emailLogSchema = new Schema(
  {
    enquiryId: { type: Schema.Types.ObjectId, ref: "Enquiry", default: null, index: true },
    recipient: { type: String, required: true },
    sender: { type: String, required: true },
    replyTo: { type: String, required: true },
    subject: { type: String, required: true },
    status: { type: String, required: true },
    errorMessage: { type: String, default: null },
    providerMessageId: { type: String, default: null },
  },
  { timestamps: true }
);

export type EmailLogDoc = InferSchemaType<typeof emailLogSchema>;
export const EmailLogModel =
  mongoose.models.EmailLog || mongoose.model("EmailLog", emailLogSchema);
