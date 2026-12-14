import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import User from "../models/User.js";

const router = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false });

router.post("/login", loginLimiter, async (request, response, next) => {
  try {
    const email = String(request.body.email || "").trim().toLowerCase();
    const password = String(request.body.password || "");
    if (!email || !password) return response.status(400).json({ message: "ইমেইল ও পাসওয়ার্ড দিন" });
    const user = await User.findOne({ email, isActive: true, deletedAt: null }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return response.status(401).json({ message: "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়" });
    }
    const token = jwt.sign(
      { clinicId: user.clinicId.toString(), role: user.role },
      process.env.JWT_SECRET,
      { subject: user.id, expiresIn: process.env.JWT_EXPIRES_IN || "8h" }
    );
    return response.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    return next(error);
  }
});

export default router;
