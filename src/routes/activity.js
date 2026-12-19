import { Router } from "express";
import ActivityLog from "../models/ActivityLog.js";
import { requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", requireRole("admin"), async (request, response, next) => {
  try {
    const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(request.query.limit, 10) || 30));
    const filter = { clinicId: request.user.clinicId };
    if (request.query.resource) filter.resource = String(request.query.resource).slice(0, 40);
    const [activities, total] = await Promise.all([
      ActivityLog.find(filter).populate("userId", "name email").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      ActivityLog.countDocuments(filter),
    ]);
    return response.json({ activities, pagination: { page, limit, total } });
  } catch (error) {
    return next(error);
  }
});

export default router;
