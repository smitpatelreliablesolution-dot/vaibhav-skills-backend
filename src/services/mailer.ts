import type { Types } from "mongoose";
import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { EmailLogModel } from "../models/EmailLog.js";
import { CompanySettingModel } from "../models/CompanySetting.js";

export interface EnquiryEmailData {
  enquiryId: Types.ObjectId | string;
  referenceId: string;
  locale: string;
  companyName: string;
  contactPerson: string;
  country: string;
  email: string;
  phoneWhatsapp?: string;
  businessType?: string;
  fabricQuality: string;
  quantity: string;
  gsm?: string;
  width?: string;
  colourDesign?: string;
  application?: string;
  destinationPort?: string;
  additionalRequirements?: string;
  attachmentPath?: string | null;
  attachmentOriginalName?: string | null;
}

function escapeHtml(value: string | undefined | null): string {
  if (!value) return "";
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getTransporter() {
  if (!env.smtp.host || !env.smtp.user) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
}

const DEFAULT_BRAND = "Vaibhav Silks";
const DEFAULT_ADDRESS =
  "580–581, Upper Ground Floor, Jash Textile Market, Ring Road, Surat – 395002, Gujarat, INDIA";
const DEFAULT_WHATSAPP = "+91 8000123187";

interface ResolvedEmailProfile {
  internalRecipients: string[];
  confirmationFrom: string;
  replyTo: string;
  brandName: string;
  address: string;
  whatsapp: string;
}

async function resolveEmailAddresses(): Promise<ResolvedEmailProfile> {
  try {
    const setting = await CompanySettingModel.findOne({ key: "company_profile" }).lean();
    const val = (setting?.value as Record<string, unknown>) ?? {};
    const primaryTo =
      typeof val.primaryEmail === "string" && val.primaryEmail.includes("@")
        ? val.primaryEmail.trim()
        : env.smtp.primaryTo;
    const additionalTo =
      typeof val.additionalEnquiryEmail === "string" && val.additionalEnquiryEmail.includes("@")
        ? val.additionalEnquiryEmail.trim()
        : env.smtp.additionalTo;
    const confirmationFrom =
      typeof val.confirmationSenderEmail === "string" && val.confirmationSenderEmail.includes("@")
        ? val.confirmationSenderEmail.trim()
        : env.smtp.confirmationFrom;
    const customerReplyTo =
      typeof val.customerReplyToEmail === "string" && val.customerReplyToEmail.includes("@")
        ? val.customerReplyToEmail.trim()
        : primaryTo || env.smtp.replyTo;
    const brandName =
      typeof val.brandName === "string" && val.brandName.trim() ? val.brandName.trim() : DEFAULT_BRAND;
    const address =
      typeof val.address === "string" && val.address.trim() ? val.address.trim() : DEFAULT_ADDRESS;
    const whatsapp =
      typeof val.whatsapp === "string" && val.whatsapp.trim()
        ? val.whatsapp.trim()
        : typeof val.mobile === "string" && val.mobile.trim()
          ? val.mobile.trim()
          : DEFAULT_WHATSAPP;
    return {
      internalRecipients: Array.from(new Set([primaryTo, additionalTo].filter(Boolean))),
      confirmationFrom,
      replyTo: customerReplyTo,
      brandName,
      address,
      whatsapp,
    };
  } catch {
    return {
      internalRecipients: Array.from(
        new Set([env.smtp.primaryTo, env.smtp.additionalTo].filter(Boolean))
      ),
      confirmationFrom: env.smtp.confirmationFrom,
      replyTo: env.smtp.replyTo,
      brandName: DEFAULT_BRAND,
      address: DEFAULT_ADDRESS,
      whatsapp: DEFAULT_WHATSAPP,
    };
  }
}

function buildConfirmationCopy(
  data: EnquiryEmailData,
  profile: ResolvedEmailProfile
): { subject: string; html: string; text: string } {
  const rtl = data.locale === "ar";
  const { replyTo, brandName, address, whatsapp } = profile;
  const safePerson = escapeHtml(data.contactPerson);
  const safeQuality = escapeHtml(data.fabricQuality);
  const safeQuantity = escapeHtml(data.quantity);
  const safeRef = escapeHtml(data.referenceId);
  const safeReplyTo = escapeHtml(replyTo);
  const safeBrand = escapeHtml(brandName);
  const safeAddress = escapeHtml(address);
  const safeWhatsapp = escapeHtml(whatsapp);

  if (data.locale === "fr") {
    return {
      subject: `Confirmation de demande B2B [${data.referenceId}] – ${brandName}`,
      text: `Bonjour ${data.contactPerson},\n\nNous avons bien reçu votre demande de devis pour ${data.fabricQuality} (${data.quantity}). Référence : ${data.referenceId}.\nNotre équipe commerciale (${replyTo}) vous répondra sous peu.\n\nCordialement,\n${brandName}\n${address}\nWhatsApp : ${whatsapp}`,
      html: `<div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;"><h2 style="color:#0a2540;">Merci pour votre demande – ${safeBrand}</h2><p>Bonjour <strong>${safePerson}</strong>,</p><p>Votre demande en gros concernant <strong>${safeQuality}</strong> (${safeQuantity}) a bien été enregistrée sous la référence <strong>${safeRef}</strong>.</p><p>Pour toute précision, répondez directement à cet e-mail (<a href="mailto:${safeReplyTo}">${safeReplyTo}</a>) ou contactez notre service export sur WhatsApp au ${safeWhatsapp}.</p><hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;"/><p style="font-size:12px;color:#475569;">${safeBrand} • ${safeAddress}</p></div>`,
    };
  }
  if (data.locale === "ar") {
    return {
      subject: `تأكيد استلام طلب الجملة [${data.referenceId}] – ${brandName}`,
      text: `مرحباً ${data.contactPerson}،\n\nشكراً لتواصلكم مع ${brandName}. تم تسجيل طلبكم لقماش ${data.fabricQuality} (${data.quantity}) برقم مرجعي: ${data.referenceId}.\nسيتواصل معكم فريق المبيعات والتصدير عبر ${replyTo}.\n\n${address}\nواتساب: ${whatsapp}`,
      html: `<div dir="${rtl ? "rtl" : "ltr"}" style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.7;"><h2 style="color:#0a2540;">شكراً لتواصلكم مع ${safeBrand}</h2><p>مرحباً <strong>${safePerson}</strong>،</p><p>تم استلام طلب الجملة الخاص بكم لصنف <strong>${safeQuality}</strong> (${safeQuantity}) برقم مرجعي <strong>${safeRef}</strong>.</p><p>للتواصل المباشر يرجى الرد على هذا البريد (${safeReplyTo}) أو عبر واتساب: <span dir="ltr">${safeWhatsapp}</span>.</p><hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;"/><p style="font-size:12px;color:#475569;">${safeBrand} • ${safeAddress}</p></div>`,
    };
  }
  if (data.locale === "es") {
    return {
      subject: `Confirmación de consulta B2B [${data.referenceId}] – ${brandName}`,
      text: `Hola ${data.contactPerson},\n\nHemos recibido su consulta mayorista de ${data.fabricQuality} (${data.quantity}). Referencia: ${data.referenceId}.\nNuestro equipo (${replyTo}) responderá a la brevedad.\n\n${brandName}\n${address}\nWhatsApp: ${whatsapp}`,
      html: `<div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;"><h2 style="color:#0a2540;">Confirmación de Consulta – ${safeBrand}</h2><p>Hola <strong>${safePerson}</strong>,</p><p>Su solicitud mayorista para <strong>${safeQuality}</strong> (${safeQuantity}) fue registrada con la referencia <strong>${safeRef}</strong>.</p><p>Para responder o enviar muestras adicionales, escriba a <a href="mailto:${safeReplyTo}">${safeReplyTo}</a> o WhatsApp ${safeWhatsapp}.</p><hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;"/><p style="font-size:12px;color:#475569;">${safeBrand} • ${safeAddress}</p></div>`,
    };
  }
  if (data.locale === "pt") {
    return {
      subject: `Confirmação de Solicitação B2B [${data.referenceId}] – ${brandName}`,
      text: `Olá ${data.contactPerson},\n\nRecebemos sua solicitação de atacado para ${data.fabricQuality} (${data.quantity}). Referência: ${data.referenceId}.\nNossa equipe comercial (${replyTo}) responderá em breve.\n\n${brandName}\n${address}\nWhatsApp: ${whatsapp}`,
      html: `<div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;"><h2 style="color:#0a2540;">Confirmação de Solicitação – ${safeBrand}</h2><p>Olá <strong>${safePerson}</strong>,</p><p>Sua solicitação B2B para <strong>${safeQuality}</strong> (${safeQuantity}) foi registrada sob a referência <strong>${safeRef}</strong>.</p><p>Para responder ou enviar amostras adicionais, escreva para <a href="mailto:${safeReplyTo}">${safeReplyTo}</a> ou WhatsApp ${safeWhatsapp}.</p><hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;"/><p style="font-size:12px;color:#475569;">${safeBrand} • ${safeAddress}</p></div>`,
    };
  }
  return {
    subject: `B2B Enquiry Confirmation [${data.referenceId}] – ${brandName}`,
    text: `Dear ${data.contactPerson},\n\nThank you for contacting ${brandName}. We have recorded your bulk fabric enquiry for ${data.fabricQuality} (${data.quantity}) under reference ${data.referenceId}.\n\nOur sales & export desk (${replyTo}) will review your specifications and respond shortly.\n\n${brandName}\n${address}\nMobile / WhatsApp: ${whatsapp}`,
    html: `<div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;"><h2 style="color:#0a2540;">Thank You for Your B2B Enquiry – ${safeBrand}</h2><p>Dear <strong>${safePerson}</strong>,</p><p>Your wholesale enquiry for <strong>${safeQuality}</strong> (${safeQuantity}) has been recorded under reference <strong>${safeRef}</strong>.</p><p>Our Surat sales & export desk will respond shortly. You may reply directly to this email (<a href="mailto:${safeReplyTo}">${safeReplyTo}</a>) or message us on WhatsApp at ${safeWhatsapp}.</p><hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;"/><p style="font-size:12px;color:#475569;">${safeBrand} • ${safeAddress}</p></div>`,
  };
}

export async function dispatchEnquiryEmails(data: EnquiryEmailData): Promise<{
  internalRecipients: string[];
  mode: "smtp" | "logged_only";
}> {
  const transporter = getTransporter();
  const routing = await resolveEmailAddresses();
  const { internalRecipients, confirmationFrom, replyTo, brandName } = routing;
  const internalSubject = `[B2B Enquiry ${data.referenceId}] ${data.fabricQuality} — ${data.companyName} (${data.country})`;

  const internalHtml = `
    <div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;">
      <h2 style="color:#0a2540;">New Website B2B Fabric Enquiry (${escapeHtml(data.referenceId)})</h2>
      <table cellpadding="6" cellspacing="0" border="1" style="border-collapse:collapse;border-color:#cbd5e1;font-size:13px;">
        <tr><td><strong>Reference ID</strong></td><td>${escapeHtml(data.referenceId)}</td></tr>
        <tr><td><strong>Language</strong></td><td>${escapeHtml(data.locale.toUpperCase())}</td></tr>
        <tr><td><strong>Company Name</strong></td><td>${escapeHtml(data.companyName)}</td></tr>
        <tr><td><strong>Contact Person</strong></td><td>${escapeHtml(data.contactPerson)}</td></tr>
        <tr><td><strong>Country</strong></td><td>${escapeHtml(data.country)}</td></tr>
        <tr><td><strong>Email</strong></td><td>${escapeHtml(data.email)}</td></tr>
        <tr><td><strong>Phone / WhatsApp</strong></td><td>${escapeHtml(data.phoneWhatsapp) || "-"}</td></tr>
        <tr><td><strong>Business Type</strong></td><td>${escapeHtml(data.businessType) || "-"}</td></tr>
        <tr><td><strong>Required Fabric Quality</strong></td><td>${escapeHtml(data.fabricQuality)}</td></tr>
        <tr><td><strong>Required Quantity</strong></td><td>${escapeHtml(data.quantity)}</td></tr>
        <tr><td><strong>Fabric GSM</strong></td><td>${escapeHtml(data.gsm) || "-"}</td></tr>
        <tr><td><strong>Fabric Width</strong></td><td>${escapeHtml(data.width) || "-"}</td></tr>
        <tr><td><strong>Colour / Design</strong></td><td>${escapeHtml(data.colourDesign) || "-"}</td></tr>
        <tr><td><strong>Intended Application</strong></td><td>${escapeHtml(data.application) || "-"}</td></tr>
        <tr><td><strong>Destination Port</strong></td><td>${escapeHtml(data.destinationPort) || "-"}</td></tr>
        <tr><td><strong>Additional Requirements</strong></td><td>${escapeHtml(data.additionalRequirements) || "-"}</td></tr>
        <tr><td><strong>Attachment</strong></td><td>${escapeHtml(data.attachmentOriginalName) || "None"}</td></tr>
      </table>
    </div>
  `;

  const confirmation = buildConfirmationCopy(data, routing);

  if (!transporter) {
    await EmailLogModel.insertMany([
      ...internalRecipients.map((recipient) => ({
        enquiryId: data.enquiryId,
        recipient,
        sender: confirmationFrom,
        replyTo: data.email,
        subject: internalSubject,
        status: "LOGGED_NO_SMTP",
      })),
      {
        enquiryId: data.enquiryId,
        recipient: data.email,
        sender: confirmationFrom,
        replyTo,
        subject: confirmation.subject,
        status: "LOGGED_NO_SMTP",
      },
    ]);
    return { internalRecipients, mode: "logged_only" };
  }

  const attachments =
    data.attachmentPath && data.attachmentOriginalName
      ? [{ filename: data.attachmentOriginalName, path: data.attachmentPath }]
      : [];

  for (const recipient of internalRecipients) {
    try {
      const info = await transporter.sendMail({
        from: `"${brandName} Website" <${confirmationFrom}>`,
        to: recipient,
        replyTo: data.email,
        subject: internalSubject,
        html: internalHtml,
        attachments,
      });
      await EmailLogModel.create({
        enquiryId: data.enquiryId,
        recipient,
        sender: confirmationFrom,
        replyTo: data.email,
        subject: internalSubject,
        status: "SENT",
        providerMessageId: info.messageId,
      });
    } catch (err) {
      await EmailLogModel.create({
        enquiryId: data.enquiryId,
        recipient,
        sender: confirmationFrom,
        replyTo: data.email,
        subject: internalSubject,
        status: "FAILED",
        errorMessage: err instanceof Error ? err.message : "SMTP error",
      });
    }
  }

  try {
    const info = await transporter.sendMail({
      from: `"${brandName}" <${confirmationFrom}>`,
      to: data.email,
      replyTo,
      subject: confirmation.subject,
      text: confirmation.text,
      html: confirmation.html,
    });
    await EmailLogModel.create({
      enquiryId: data.enquiryId,
      recipient: data.email,
      sender: confirmationFrom,
      replyTo,
      subject: confirmation.subject,
      status: "SENT",
      providerMessageId: info.messageId,
    });
  } catch (err) {
    await EmailLogModel.create({
      enquiryId: data.enquiryId,
      recipient: data.email,
      sender: confirmationFrom,
      replyTo,
      subject: confirmation.subject,
      status: "FAILED",
      errorMessage: err instanceof Error ? err.message : "SMTP error",
    });
  }

  return { internalRecipients, mode: "smtp" };
}

export async function verifySmtpConnection(): Promise<{
  verified: boolean;
  message: string;
}> {
  const transporter = getTransporter();
  if (!transporter) {
    return {
      verified: false,
      message: "SMTP_HOST and SMTP_USER are not configured yet in backend .env.",
    };
  }
  try {
    await transporter.verify();
    return { verified: true, message: "SMTP handshake verified successfully." };
  } catch (err) {
    return {
      verified: false,
      message: err instanceof Error ? err.message : "SMTP verification failed.",
    };
  }
}
