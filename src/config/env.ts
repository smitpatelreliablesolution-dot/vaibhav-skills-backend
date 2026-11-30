import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || "development",
  corsOrigins: (
    process.env.CORS_ORIGINS ||
    "http://localhost:3000,https://www.vaibhavsilks.com,https://vaibhavsilks.com"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  mongodbUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/vaibhav_silks",
  mongodbDbName: process.env.MONGODB_DB_NAME || "vaibhav_silks",
  jwtSecret:
    process.env.JWT_SECRET ||
    "vaibhav-silks-dev-secret-change-in-production-64-chars-minimum",
  adminDefaultEmail: process.env.ADMIN_DEFAULT_EMAIL || "admin@vaibhavsilks.com",
  adminDefaultPassword: process.env.ADMIN_DEFAULT_PASSWORD || "VaibhavAdmin@1990!",
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    primaryTo: process.env.ENQUIRY_PRIMARY_TO || "sales@vaibhavsilks.com",
    additionalTo: process.env.ENQUIRY_ADDITIONAL_TO || "vaibhav@vaibhavsilks.com",
    confirmationFrom: process.env.SMTP_CONFIRMATION_FROM || "info@vaibhavsilks.com",
    replyTo: process.env.SMTP_REPLY_TO || "sales@vaibhavsilks.com",
  },
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./uploads"),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 5) * 1024 * 1024,
  backupDir: path.resolve(process.cwd(), process.env.BACKUP_DIR || "./backups"),
  autoBackupIntervalHours: Number(process.env.AUTO_BACKUP_INTERVAL_HOURS || 24),
  backupRetentionCount: Number(process.env.BACKUP_RETENTION_COUNT || 14),
  turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY || "",
  turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || "",
} as const;
