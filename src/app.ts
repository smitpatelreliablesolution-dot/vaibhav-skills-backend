import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import { authRouter } from "./routes/auth.routes.js";
import { publicRouter } from "./routes/public.routes.js";
import { adminRouter } from "./routes/admin.routes.js";
import { homeRouter } from "./routes/home.routes.js";

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || env.corsOrigins.includes(origin)) {
          cb(null, true);
          return;
        }
        cb(new Error("CORS origin not allowed"));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));

  const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Public uploaded media files (only media/, NEVER private enquiry samples!)
  const mediaDir = path.join(env.uploadDir, "media");
  fs.mkdirSync(mediaDir, { recursive: true });
  app.use("/uploads/media", express.static(mediaDir));

  // Built-in Admin Portal static UI
  const adminUiDir = path.resolve(process.cwd(), "public/admin");
  if (fs.existsSync(adminUiDir)) {
    app.use("/admin", express.static(adminUiDir));
  }

  app.use("/api/v1/auth", authRateLimit, authRouter);
  app.use("/api/v1", homeRouter);
  app.use("/api/v1", publicRouter);
  app.use("/api/v1/admin", adminRouter);

  // Global error handler (handles Multer size/MIME errors cleanly)
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      res.status(400).json({
        success: false,
        error: err.message || "Unexpected server error.",
      });
    }
  );

  return app;
}
