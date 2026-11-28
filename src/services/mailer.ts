import type { Types } from "mongoose";
import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { EmailLogModel } from "../models/EmailLog.js";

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

function buildConfirmationCopy(data: EnquiryEmailData): { subject: string; html: string; text: string } {
  const rtl = data.locale === "ar";
  if (data.locale === "fr") {
    return {
      subject: `Confirmation de demande B2B [${data.referenceId}] – Vaibhav Silks`,
      text: `Bonjour ${data.contactPerson},\n\nNous avons bien reçu votre demande de devis pour ${data.fabricQuality} (${data.quantity}). Référence : ${data.referenceId}.\nNotre équipe commerciale à Surat (sales@vaibhavsilks.com) vous répondra sous peu.\n\nCordialement,\nVaibhav Silks\n580–581, Upper Ground Floor, Jash Textile Market, Ring Road, Surat – 395002, Inde\nWhatsApp : +91 8000123187`,
      html: `<div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;"><h2 style="color:#0a2540;">Merci pour votre demande – Vaibhav Silks</h2><p>Bonjour <strong>${data.contactPerson}</strong>,</p><p>Votre demande en gros concernant <strong>${data.fabricQuality}</strong> (${data.quantity}) a bien été enregistrée sous la référence <strong>${data.referenceId}</strong>.</p><p>Pour toute précision, répondez directement à cet e-mail (<a href="mailto:${env.smtp.replyTo}">${env.smtp.replyTo}</a>) ou contactez notre service export sur WhatsApp au +91 8000123187.</p></div>`,
    };
  }
  if (data.locale === "ar") {
    return {
      subject: `تأكيد استلام طلب الجملة [${data.referenceId}] – Vaibhav Silks`,
      text: `مرحباً ${data.contactPerson}،\n\nشكراً لتواصلكم مع Vaibhav Silks. تم تسجيل طلبكم لقماش ${data.fabricQuality} (${data.quantity}) برقم مرجعي: ${data.referenceId}.\nسيتواصل معكم فريق المبيعات والتصدير عبر sales@vaibhavsilks.com.\n\nواتساب: +91 8000123187`,
      html: `<div dir="${rtl ? "rtl" : "ltr"}" style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.7;"><h2 style="color:#0a2540;">شكراً لتواصلكم مع Vaibhav Silks</h2><p>مرحباً <strong>${data.contactPerson}</strong>،</p><p>تم استلام طلب الجملة الخاص بكم لصنف <strong>${data.fabricQuality}</strong> (${data.quantity}) برقم مرجعي <strong>${data.referenceId}</strong>.</p><p>للتواصل المباشر يرجى الرد على هذا البريد (${env.smtp.replyTo}) أو عبر واتساب: 918000123187+.</p></div>`,
    };
  }
  if (data.locale === "es") {
    return {
      subject: `Confirmación de consulta B2B [${data.referenceId}] – Vaibhav Silks`,
      text: `Hola ${data.contactPerson},\n\nHemos recibido su consulta mayorista de ${data.fabricQuality} (${data.quantity}). Referencia: ${data.referenceId}.\nNuestro equipo en Surat (sales@vaibhavsilks.com) responderá a la brevedad.\n\nWhatsApp: +91 8000123187`,
      html: `<div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;"><h2 style="color:#0a2540;">Confirmación de Consulta – Vaibhav Silks</h2><p>Hola <strong>${data.contactPerson}</strong>,</p><p>Su solicitud mayorista para <strong>${data.fabricQuality}</strong> (${data.quantity}) fue registrada con la referencia <strong>${data.referenceId}</strong>.</p><p>Para responder o enviar muestras adicionales, escriba a <a href="mailto:${env.smtp.replyTo}">${env.smtp.replyTo}</a> o WhatsApp +91 8000123187.</p></div>`,
    };
  }
  return {
    subject: `B2B Enquiry Confirmation [${data.referenceId}] – Vaibhav Silks`,
    text: `Dear ${data.contactPerson},\n\nThank you for contacting Vaibhav Silks. We have recorded your bulk fabric enquiry for ${data.fabricQuality} (${data.quantity}) under reference ${data.referenceId}.\n\nOur sales & export desk (${env.smtp.replyTo}) will review your specifications and respond shortly.\n\nVaibhav Silks\n580–581, Upper Ground Floor, Jash Textile Market, Ring Road, Surat – 395002, Gujarat, INDIA\nMobile / WhatsApp: +91 8000123187`,
    html: `<div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;"><h2 style="color:#0a2540;">Thank You for Your B2B Enquiry – Vaibhav Silks</h2><p>Dear <strong>${data.contactPerson}</strong>,</p><p>Your wholesale enquiry for <strong>${data.fabricQuality}</strong> (${data.quantity}) has been recorded under reference <strong>${data.referenceId}</strong>.</p><p>Our Surat sales & export desk will respond shortly. You may reply directly to this email (<a href="mailto:${env.smtp.replyTo}">${env.smtp.replyTo}</a>) or message us on WhatsApp at +91 8000123187.</p><hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;"/><p style="font-size:12px;color:#475569;">Vaibhav Silks • 580–581, Upper Ground Floor, Jash Textile Market, Ring Road, Surat – 395002, Gujarat, INDIA</p></div>`,
  };
}

export async function dispatchEnquiryEmails(data: EnquiryEmailData): Promise<{
  internalRecipients: string[];
  mode: "smtp" | "logged_only";
}> {
  const transporter = getTransporter();
  const internalRecipients = [env.smtp.primaryTo, env.smtp.additionalTo].filter(Boolean);
  const internalSubject = `[B2B Enquiry ${data.referenceId}] ${data.fabricQuality} — ${data.companyName} (${data.country})`;

  const internalHtml = `
    <div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;">
      <h2 style="color:#0a2540;">New Website B2B Fabric Enquiry (${data.referenceId})</h2>
      <table cellpadding="6" cellspacing="0" border="1" style="border-collapse:collapse;border-color:#cbd5e1;font-size:13px;">
        <tr><td><strong>Reference ID</strong></td><td>${data.referenceId}</td></tr>
        <tr><td><strong>Language</strong></td><td>${data.locale.toUpperCase()}</td></tr>
        <tr><td><strong>Company Name</strong></td><td>${data.companyName}</td></tr>
        <tr><td><strong>Contact Person</strong></td><td>${data.contactPerson}</td></tr>
        <tr><td><strong>Country</strong></td><td>${data.country}</td></tr>
        <tr><td><strong>Email</strong></td><td>${data.email}</td></tr>
        <tr><td><strong>Phone / WhatsApp</strong></td><td>${data.phoneWhatsapp || "-"}</td></tr>
        <tr><td><strong>Business Type</strong></td><td>${data.businessType || "-"}</td></tr>
        <tr><td><strong>Required Fabric Quality</strong></td><td>${data.fabricQuality}</td></tr>
        <tr><td><strong>Required Quantity</strong></td><td>${data.quantity}</td></tr>
        <tr><td><strong>Fabric GSM</strong></td><td>${data.gsm || "-"}</td></tr>
        <tr><td><strong>Fabric Width</strong></td><td>${data.width || "-"}</td></tr>
        <tr><td><strong>Colour / Design</strong></td><td>${data.colourDesign || "-"}</td></tr>
        <tr><td><strong>Intended Application</strong></td><td>${data.application || "-"}</td></tr>
        <tr><td><strong>Destination Port</strong></td><td>${data.destinationPort || "-"}</td></tr>
        <tr><td><strong>Additional Requirements</strong></td><td>${data.additionalRequirements || "-"}</td></tr>
        <tr><td><strong>Attachment</strong></td><td>${data.attachmentOriginalName || "None"}</td></tr>
      </table>
    </div>
  `;

  const confirmation = buildConfirmationCopy(data);

  if (!transporter) {
    await EmailLogModel.insertMany([
      ...internalRecipients.map((recipient) => ({
        enquiryId: data.enquiryId,
        recipient,
        sender: env.smtp.confirmationFrom,
        replyTo: data.email,
        subject: internalSubject,
        status: "LOGGED_NO_SMTP",
      })),
      {
        enquiryId: data.enquiryId,
        recipient: data.email,
        sender: env.smtp.confirmationFrom,
        replyTo: env.smtp.replyTo,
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
        from: `"Vaibhav Silks Website" <${env.smtp.confirmationFrom}>`,
        to: recipient,
        replyTo: data.email,
        subject: internalSubject,
        html: internalHtml,
        attachments,
      });
      await EmailLogModel.create({
        enquiryId: data.enquiryId,
        recipient,
        sender: env.smtp.confirmationFrom,
        replyTo: data.email,
        subject: internalSubject,
        status: "SENT",
        providerMessageId: info.messageId,
      });
    } catch (err) {
      await EmailLogModel.create({
        enquiryId: data.enquiryId,
        recipient,
        sender: env.smtp.confirmationFrom,
        replyTo: data.email,
        subject: internalSubject,
        status: "FAILED",
        errorMessage: err instanceof Error ? err.message : "SMTP error",
      });
    }
  }

  try {
    const info = await transporter.sendMail({
      from: `"Vaibhav Silks" <${env.smtp.confirmationFrom}>`,
      to: data.email,
      replyTo: env.smtp.replyTo,
      subject: confirmation.subject,
      text: confirmation.text,
      html: confirmation.html,
    });
    await EmailLogModel.create({
      enquiryId: data.enquiryId,
      recipient: data.email,
      sender: env.smtp.confirmationFrom,
      replyTo: env.smtp.replyTo,
      subject: confirmation.subject,
      status: "SENT",
      providerMessageId: info.messageId,
    });
  } catch (err) {
    await EmailLogModel.create({
      enquiryId: data.enquiryId,
      recipient: data.email,
      sender: env.smtp.confirmationFrom,
      replyTo: env.smtp.replyTo,
      subject: confirmation.subject,
      status: "FAILED",
      errorMessage: err instanceof Error ? err.message : "SMTP error",
    });
  }

  return { internalRecipients, mode: "smtp" };
}
