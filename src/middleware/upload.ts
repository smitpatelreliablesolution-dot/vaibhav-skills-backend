import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import multer from "multer";
import { env } from "../config/env.js";

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".pdf"]);
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
]);

function ensureUploadSubdir(subdir: string): string {
  const target = path.join(env.uploadDir, subdir);
  fs.mkdirSync(target, { recursive: true });
  return target;
}

export function createUploadMiddleware(subdir: "enquiries" | "media") {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, ensureUploadSubdir(subdir));
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeBase = path
        .basename(file.originalname, ext)
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 48);
      const unique = crypto.randomBytes(6).toString("hex");
      cb(null, `${safeBase || "file"}-${unique}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: env.maxUploadBytes },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const mimeOk = !file.mimetype || ALLOWED_MIME_TYPES.has(file.mimetype);
      if (!ALLOWED_EXTENSIONS.has(ext) || !mimeOk) {
        cb(new Error("Unsupported file format. Allowed: JPG, PNG, WEBP, AVIF, PDF."));
        return;
      }
      cb(null, true);
    },
  });
}
