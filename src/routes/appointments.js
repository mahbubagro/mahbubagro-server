import { Router } from "express";
import mongoose from "mongoose";
import Animal from "../models/Animal.js";
import Appointment from "../models/Appointment.js";
import { requireRole } from "../middleware/auth.js";

const router = Router();
const editableRoles = requireRole("admin", "veterinarian", "assistant");

router.get("/", async (request, response, next) => {
  try {
    const filter = { clinicId: request.user.clinicId };
    if (request.query.from || request.query.to) {
      filter.startsAt = {};
      if (request.query.from) {
        filter.startsAt.$gte = new Date(request.query.from);
        if (Number.isNaN(filter.startsAt.$gte.getTime())) return response.status(400).json({ message: "সঠিক শুরুর তারিখ দিন" });
      }
      if (request.query.to) {
        filter.startsAt.$lte = new Date(request.query.to);
        if (Number.isNaN(filter.startsAt.$lte.getTime())) return response.status(400).json({ message: "সঠিক শেষের তারিখ দিন" });
      }
      if (filter.startsAt.$gte && filter.startsAt.$lte && filter.startsAt.$gte > filter.startsAt.$lte) {
        return response.status(400).json({ message: "শুরুর তারিখ শেষের তারিখের পরে হতে পারে না" });
      }
    }
    if (["scheduled", "completed", "cancelled"].includes(request.query.status)) filter.status = request.query.status;
    if (request.query.animalId && mongoose.isValidObjectId(request.query.animalId)) filter.animalId = request.query.animalId;
    const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
    const limit = Math.min(500, Math.max(1, Number.parseInt(request.query.limit, 10) || 250));
    const [appointments, total] = await Promise.all([
      Appointment.find(filter)
        .populate("animalId", "animalCode name species ownerId")
        .sort({ startsAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Appointment.countDocuments(filter),
    ]);
    return response.json({ appointments, pagination: { page, limit, total } });
  } catch (error) {
    return next(error);
  }
});

router.post("/", editableRoles, async (request, response, next) => {
  try {
    const { animalId, title, startsAt, durationMinutes, notes } = request.body;
    if (!mongoose.isValidObjectId(animalId)) return response.status(400).json({ message: "সঠিক পশু নির্বাচন করুন" });
    if (!String(title || "").trim()) return response.status(400).json({ message: "অ্যাপয়েন্টমেন্টের কারণ লিখুন" });
    const startDate = new Date(startsAt);
    if (!startsAt || Number.isNaN(startDate.getTime())) return response.status(400).json({ message: "সঠিক তারিখ ও সময় দিন" });
    const animal = await Animal.findOne({ _id: animalId, clinicId: request.user.clinicId, deletedAt: null }).select("_id");
    if (!animal) return response.status(404).json({ message: "পশুটিকে পাওয়া যায়নি" });
    const created = await Appointment.create({
      clinicId: request.user.clinicId,
      animalId,
      title,
      startsAt: startDate,
      durationMinutes: durationMinutes === undefined ? 30 : durationMinutes,
      notes,
      createdBy: request.user.id,
      updatedBy: request.user.id,
    });
    const appointment = await Appointment.findById(created._id).populate("animalId", "animalCode name species").lean();
    return response.status(201).json({ appointment });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:appointmentId", editableRoles, async (request, response, next) => {
  try {
    const updates = {};
    for (const field of ["durationMinutes", "status", "notes"]) {
      if (request.body[field] !== undefined) updates[field] = request.body[field];
    }
    if (request.body.title !== undefined) {
      if (!String(request.body.title).trim()) return response.status(400).json({ message: "অ্যাপয়েন্টমেন্টের কারণ লিখুন" });
      updates.title = String(request.body.title).trim();
    }
    if (updates.status !== undefined && !["scheduled", "completed", "cancelled"].includes(updates.status)) {
      return response.status(400).json({ message: "অ্যাপয়েন্টমেন্টের সঠিক অবস্থা নির্বাচন করুন" });
    }
    if (updates.durationMinutes !== undefined) {
      const duration = Number(updates.durationMinutes);
      if (!Number.isFinite(duration) || duration < 5 || duration > 480) {
        return response.status(400).json({ message: "সময় ৫ থেকে ৪৮০ মিনিটের মধ্যে দিন" });
      }
      updates.durationMinutes = duration;
    }
    if (request.body.startsAt !== undefined) {
      const startsAt = new Date(request.body.startsAt);
      if (Number.isNaN(startsAt.getTime())) return response.status(400).json({ message: "সঠিক তারিখ ও সময় দিন" });
      updates.startsAt = startsAt;
    }
    if (request.body.animalId !== undefined) {
      if (!mongoose.isValidObjectId(request.body.animalId)) return response.status(400).json({ message: "সঠিক পশু নির্বাচন করুন" });
      const animal = await Animal.findOne({ _id: request.body.animalId, clinicId: request.user.clinicId, deletedAt: null }).select("_id");
      if (!animal) return response.status(404).json({ message: "পশুটিকে পাওয়া যায়নি" });
      updates.animalId = request.body.animalId;
    }
    updates.updatedBy = request.user.id;
    const appointment = await Appointment.findOneAndUpdate(
      { _id: request.params.appointmentId, clinicId: request.user.clinicId },
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("animalId", "animalCode name species").lean();
    if (!appointment) return response.status(404).json({ message: "অ্যাপয়েন্টমেন্টটি পাওয়া যায়নি" });
    return response.json({ appointment });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:appointmentId", editableRoles, async (request, response, next) => {
  try {
    const appointment = await Appointment.findOneAndDelete({
      _id: request.params.appointmentId,
      clinicId: request.user.clinicId,
    }).select("_id");
    if (!appointment) return response.status(404).json({ message: "অ্যাপয়েন্টমেন্টটি পাওয়া যায়নি" });
    return response.json({ deleted: true });
  } catch (error) {
    return next(error);
  }
});

export default router;
