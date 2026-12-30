import { Router } from "express";
import mongoose from "mongoose";
import Animal from "../models/Animal.js";
import Case from "../models/Case.js";
import Visit from "../models/Visit.js";
import { requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", async (request, response, next) => {
  try {
    const filter = { clinicId: request.user.clinicId, deletedAt: null };
    if (["open", "resolved", "archived"].includes(request.query.status)) filter.status = request.query.status;
    if (request.query.animalId && mongoose.isValidObjectId(request.query.animalId)) filter.animalId = request.query.animalId;
    const cases = await Case.find(filter).populate("animalId", "animalCode name species").sort({ startedAt: -1 }).limit(100).lean();
    return response.json({ cases });
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (request, response, next) => {
  try {
    const { animalId, title, startedAt, isChronic, isRecurrent, previousCaseId } = request.body;
    if (!mongoose.isValidObjectId(animalId)) return response.status(400).json({ message: "সঠিক পশু নির্বাচন করুন" });
    if (!String(title || "").trim()) return response.status(400).json({ message: "কেসের শিরোনাম আবশ্যক" });
    const animal = await Animal.findOne({ _id: animalId, clinicId: request.user.clinicId, deletedAt: null }).select("_id");
    if (!animal) return response.status(404).json({ message: "পশুটিকে পাওয়া যায়নি" });
    if (isRecurrent && !mongoose.isValidObjectId(previousCaseId)) {
      return response.status(400).json({ message: "পুনরাবৃত্ত কেসের জন্য আগের কেস নির্বাচন করুন" });
    }
    if (previousCaseId) {
      const previous = await Case.findOne({ _id: previousCaseId, animalId, clinicId: request.user.clinicId, deletedAt: null }).select("_id");
      if (!previous) return response.status(400).json({ message: "আগের কেসটি এই পশুর নয়" });
    }
    const animalCase = await Case.create({
      clinicId: request.user.clinicId,
      animalId,
      title,
      startedAt: startedAt || new Date(),
      isChronic: Boolean(isChronic),
      isRecurrent: Boolean(isRecurrent),
      previousCaseId: previousCaseId || null,
      createdBy: request.user.id,
      updatedBy: request.user.id,
    });
    return response.status(201).json({ case: animalCase });
  } catch (error) {
    return next(error);
  }
});

router.get("/:caseId", async (request, response, next) => {
  try {
    const animalCase = await Case.findOne({ _id: request.params.caseId, clinicId: request.user.clinicId, deletedAt: null })
      .populate("animalId", "animalCode name species ownerId")
      .lean();
    if (!animalCase) return response.status(404).json({ message: "কেসটি পাওয়া যায়নি" });
    return response.json({ case: animalCase });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:caseId", requireRole("admin", "veterinarian", "assistant"), async (request, response, next) => {
  try {
    const updates = {};
    if (request.body.status !== undefined) {
      if (!["open", "resolved", "archived"].includes(request.body.status)) {
      return response.status(400).json({ message: "কেসের সঠিক অবস্থা নির্বাচন করুন" });
      }
      updates.status = request.body.status;
      updates.resolvedAt = request.body.status === "resolved" ? new Date() : null;
    }
    if (request.body.title !== undefined) {
      if (!String(request.body.title).trim()) return response.status(400).json({ message: "কেসের শিরোনাম আবশ্যক" });
      updates.title = String(request.body.title).trim();
    }
    if (request.body.startedAt !== undefined) {
      const startedAt = new Date(request.body.startedAt);
      if (Number.isNaN(startedAt.getTime())) return response.status(400).json({ message: "সঠিক শুরুর তারিখ দিন" });
      updates.startedAt = startedAt;
    }
    if (request.body.isChronic !== undefined) updates.isChronic = Boolean(request.body.isChronic);
    if (request.body.isRecurrent !== undefined) updates.isRecurrent = Boolean(request.body.isRecurrent);
    if (request.body.summary !== undefined) updates.summary = String(request.body.summary).slice(0, 2000);
    updates.updatedBy = request.user.id;
    const animalCase = await Case.findOneAndUpdate(
      { _id: request.params.caseId, clinicId: request.user.clinicId, deletedAt: null },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
    if (!animalCase) return response.status(404).json({ message: "কেসটি পাওয়া যায়নি" });
    return response.json({ case: animalCase });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:caseId", requireRole("admin", "veterinarian", "assistant"), async (request, response, next) => {
  try {
    const deletedAt = new Date();
    const animalCase = await Case.findOneAndUpdate(
      { _id: request.params.caseId, clinicId: request.user.clinicId, deletedAt: null },
      { $set: { deletedAt, status: "archived", updatedBy: request.user.id } },
      { new: true }
    ).select("_id");
    if (!animalCase) return response.status(404).json({ message: "কেসটি পাওয়া যায়নি" });
    await Visit.updateMany(
      { caseId: animalCase._id, clinicId: request.user.clinicId, deletedAt: null },
      { $set: { deletedAt, updatedBy: request.user.id } }
    );
    return response.json({ deleted: true });
  } catch (error) {
    return next(error);
  }
});

export default router;
