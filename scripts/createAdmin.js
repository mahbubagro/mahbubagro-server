import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Clinic from "../src/models/Clinic.js";
import User from "../src/models/User.js";

const required = ["MONGODB_URI", "ADMIN_NAME", "ADMIN_EMAIL", "ADMIN_PASSWORD"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(", ")}`);
  process.exit(1);
}
if (process.env.ADMIN_PASSWORD.length < 12) {
  console.error("ADMIN_PASSWORD must contain at least 12 characters");
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_URI);
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email }).select("_id");
  if (existing) throw new Error(`An account already exists for ${email}`);
  const clinic = await Clinic.create({ name: process.env.CLINIC_NAME || "Mahbub Agro" });
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  await User.create({
    clinicId: clinic._id,
    name: process.env.ADMIN_NAME,
    email,
    passwordHash,
    role: "admin",
  });
  console.log(`Admin account created for ${email}`);
} catch (error) {
  console.error("Admin setup failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
