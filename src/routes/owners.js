import { Router } from "express";
import Owner from "../models/Owner.js";
import Animal from "../models/Animal.js";
import { normalizePhone } from "../utils/phone.js";

const router = Router();

router.get("/", async (request, response, next) => {
  try {
    const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(request.query.limit, 10) || 25));
    const filter = { clinicId: request.user.clinicId, deletedAt: null };
    const [owners, total] = await Promise.all([
      Owner.find(filter).sort({ fullName: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Owner.countDocuments(filter),
    ]);
    return response.json({ owners, pagination: { page, limit, total } });
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (request, response, next) => {
  try {
    const { fullName, phones, village, address, email, notes } = request.body;
    if (!String(fullName || "").trim()) return response.status(400).json({ message: "মালিকের নাম আবশ্যক" });
    if (!Array.isArray(phones) || !phones.length) return response.status(400).json({ message: "অন্তত একটি ফোন নম্বর দিন" });
    const normalizedPhones = phones.map((phone) => ({
      number: String(phone.number || "").trim(),
      normalized: normalizePhone(phone.number),
      label: phone.label === "alternate" ? "alternate" : "primary",
    }));
    if (normalizedPhones.some((phone) => !phone.number || !phone.normalized)) {
      return response.status(400).json({ message: "সঠিক ফোন নম্বর দিন" });
    }
    const owner = await Owner.create({
      clinicId: request.user.clinicId,
      fullName,
      phones: normalizedPhones,
      village,
      address,
      email,
      notes,
      createdBy: request.user.id,
      updatedBy: request.user.id,
    });
    return response.status(201).json({ owner });
  } catch (error) {
    return next(error);
  }
});

router.get("/:ownerId", async (request, response, next) => {
  try {
    const owner = await Owner.findOne({ _id: request.params.ownerId, clinicId: request.user.clinicId, deletedAt: null }).lean();
    if (!owner) return response.status(404).json({ message: "মালিককে পাওয়া যায়নি" });
    const animals = await Animal.find({ ownerId: owner._id, clinicId: request.user.clinicId, deletedAt: null }).sort({ createdAt: -1 }).lean();
    return response.json({ owner, animals });
  } catch (error) {
    return next(error);
  }
});

export default router;
