import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth.js";
import ownerRoutes from "./routes/owners.js";
import animalRoutes from "./routes/animals.js";
import caseRoutes from "./routes/cases.js";
import visitRoutes from "./routes/visits.js";
import dashboardRoutes from "./routes/dashboard.js";
import searchRoutes from "./routes/search.js";
import uploadRoutes from "./routes/uploads.js";
import appointmentRoutes from "./routes/appointments.js";
import activityRoutes from "./routes/activity.js";
import reportRoutes from "./routes/reports.js";
import { requireAuth } from "./middleware/auth.js";
import { auditActivity } from "./middleware/auditActivity.js";

const app = express();
app.disable("x-powered-by");
app.use(helmet());
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin অনুমোদিত নয়"));
  },
}));
app.use(express.json({ limit: "1mb" }));
app.use("/api/v1", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: "draft-7", legacyHeaders: false }));

app.get("/api/v1/health", (_request, response) => response.json({ status: "ok" }));
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1", requireAuth);
app.use("/api/v1", auditActivity);
app.use("/api/v1/owners", ownerRoutes);
app.use("/api/v1/animals", animalRoutes);
app.use("/api/v1/cases", caseRoutes);
app.use("/api/v1/visits", visitRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/search", searchRoutes);
app.use("/api/v1/uploads", uploadRoutes);
app.use("/api/v1/appointments", appointmentRoutes);
app.use("/api/v1/activity", activityRoutes);
app.use("/api/v1/reports", reportRoutes);

app.use((request, response) => response.status(404).json({ message: "API endpoint পাওয়া যায়নি" }));
app.use((error, _request, response, _next) => {
  if (error.type === "entity.parse.failed") return response.status(400).json({ message: "অনুরোধের JSON সঠিক নয়" });
  if (error.type === "entity.too.large") return response.status(413).json({ message: "অনুরোধের আকার সীমা ছাড়িয়েছে" });
  if (error.name === "ValidationError") return response.status(400).json({ message: error.message });
  if (error.name === "CastError") return response.status(400).json({ message: "রেকর্ড আইডি সঠিক নয়" });
  if (error.code === 11000) return response.status(409).json({ message: "এই তথ্যটি আগে থেকেই আছে" });
  console.error(error);
  return response.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
});

export default app;
