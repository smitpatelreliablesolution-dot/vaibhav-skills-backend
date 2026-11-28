import { Router } from "express";
import { z } from "zod";
import { UserModel } from "../models/User.js";
import { hashPassword, signAccessToken, verifyPassword } from "../utils/crypto.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Valid email and password are required." });
    return;
  }

  const user = await UserModel.findOne({ email: parsed.data.email.toLowerCase() });
  if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ success: false, error: "Invalid credentials." });
    return;
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAccessToken({
    sub: String(user._id),
    email: user.email,
    role: user.role as "OWNER" | "ADMIN" | "EDITOR",
    name: user.name,
  });

  res.json({
    success: true,
    token,
    user: { id: String(user._id), email: user.email, name: user.name, role: user.role },
  });
});

authRouter.get("/me", requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ success: true, user: req.user });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8),
});

authRouter.post("/change-password", requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "New password must be at least 8 characters." });
    return;
  }

  const user = await UserModel.findById(req.user?.sub);
  if (!user || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
    res.status(400).json({ success: false, error: "Current password is incorrect." });
    return;
  }

  user.passwordHash = hashPassword(parsed.data.newPassword);
  await user.save();
  res.json({ success: true, message: "Password updated successfully." });
});
