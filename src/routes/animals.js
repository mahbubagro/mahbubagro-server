import { Router } from "express";
import mongoose from "mongoose";
import Animal from "../models/Animal.js";
import Owner from "../models/Owner.js";
import Case from "../models/Case.js";
import Visit from "../models/Visit.js";
import { nextAnimalCode } from "../utils/animalCode.js";
import { getClinicImage } from "../utils/clinicImage.js";
import { requireRole } from "../middleware/auth.js";

const router = Router();
const speciesValues = ["cattle", "buffalo", "goat", "sheep", "dog", "cat", "poultry", "other"];

router.get("/", async (request, response, next) => {
  try {
    const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(request.query.limit, 10) || 25));
    const filter = { clinicId: request.user.clinicId, deletedAt: null, status: "active" };
    if (speciesValues.includes(request.query.species)) filter.species = request.query.species;
    if (request.query.ownerId && mongoose.isValidObjectId(request.query.ownerId)) filter.ownerId = request.query.ownerId;
    const [animals, total] = await Promise.all([
      Animal.find(filter).populate("ownerId", "fullName phones village").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Animal.countDocuments(filter),
    ]);
    return response.json({ animals, pagination: { page, limit, total } });
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (request, response, next) => {
  try {
    const { ownerId, species, tagNumber, name, breed, sex, birthDate, estimatedAgeMonths, weightKg, color, identifyingMarks, isPregnant, isLactating } = request.body;
    if (!mongoose.isValidObjectId(ownerId)) return response.status(400).json({ message: "সঠিক মালিক নির্বাচন করুন" });
    if (!speciesValues.includes(species)) return response.status(400).json({ message: "সঠিক প্রজাতি নির্বাচন করুন" });
    const image = request.body.image === undefined
      ? undefined
      : getClinicImage(request.body.image?.publicId, request.user.clinicId, "animals");
    if (request.body.image !== undefined && !image) {
      return response.status(400).json({ message: "পশুর ছবির তথ্য সঠিক নয়" });
    }
    const owner = await Owner.findOne({ _id: ownerId, clinicId: request.user.clinicId, deletedAt: null }).select("_id");
    if (!owner) return response.status(404).json({ message: "মালিককে পাওয়া যায়নি" });
    if (tagNumber) {
      const duplicate = await Animal.findOne({ clinicId: request.user.clinicId, tagNumber: String(tagNumber).trim(), deletedAt: null }).select("animalCode");
      if (duplicate) return response.status(409).json({ message: `এই ট্যাগ নম্বরটি ${duplicate.animalCode}-এ ব্যবহৃত হয়েছে` });
    }
    const animal = await Animal.create({
      clinicId: request.user.clinicId,
      animalCode: await nextAnimalCode(request.user.clinicId, species),
      ownerId,
      tagNumber: String(tagNumber || "").trim() || null,
      name,
      species,
      breed,
      sex,
      birthDate: birthDate || null,
      estimatedAgeMonths: estimatedAgeMonths === "" ? null : estimatedAgeMonths,
      weightKg: weightKg === "" ? null : weightKg,
      color,
      identifyingMarks,
      ...(image ? { image } : {}),
      isPregnant: Boolean(isPregnant),
      isLactating: Boolean(isLactating),
      createdBy: request.user.id,
      updatedBy: request.user.id,
    });
    return response.status(201).json({ animal });
  } catch (error) {
    return next(error);
  }
});

router.get("/:animalId", async (request, response, next) => {
  try {
    const animal = await Animal.findOne({ _id: request.params.animalId, clinicId: request.user.clinicId, deletedAt: null })
      .populate("ownerId", "fullName phones village address").lean();
    if (!animal) return response.status(404).json({ message: "পশুটিকে পাওয়া যায়নি" });
    return response.json({ animal });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:animalId", requireRole("admin", "veterinarian", "assistant"), async (request, response, next) => {
  try {
    const allowedFields = ["ownerId", "species", "tagNumber", "name", "breed", "sex", "birthDate", "estimatedAgeMonths", "weightKg", "color", "identifyingMarks", "isPregnant", "isLactating"];
    const updates = {};
    for (const field of allowedFields) {
      if (request.body[field] !== undefined) updates[field] = request.body[field];
    }
    if (updates.species && !speciesValues.includes(updates.species)) {
      return response.status(400).json({ message: "সঠিক প্রজাতি নির্বাচন করুন" });
    }
    if (updates.ownerId && !mongoose.isValidObjectId(updates.ownerId)) {
      return response.status(400).json({ message: "সঠিক মালিক নির্বাচন করুন" });
    }
    if (updates.ownerId) {
      const owner = await Owner.findOne({ _id: updates.ownerId, clinicId: request.user.clinicId, deletedAt: null }).select("_id");
      if (!owner) return response.status(404).json({ message: "মালিককে পাওয়া যায়নি" });
    }
    if (updates.tagNumber) {
      const duplicate = await Animal.findOne({
        clinicId: request.user.clinicId,
        tagNumber: String(updates.tagNumber).trim(),
        deletedAt: null,
        _id: { $ne: request.params.animalId },
      }).select("animalCode");
      if (duplicate) return response.status(409).json({ message: `এই ট্যাগ নম্বরটি ${duplicate.animalCode}-এ ব্যবহৃত হয়েছে` });
    }
    if (updates.tagNumber !== undefined) updates.tagNumber = String(updates.tagNumber).trim() || null;
    if (updates.birthDate === "") updates.birthDate = null;
    if (updates.estimatedAgeMonths === "") updates.estimatedAgeMonths = null;
    if (updates.weightKg === "") updates.weightKg = null;
    updates.updatedBy = request.user.id;
    const animal = await Animal.findOneAndUpdate(
      { _id: request.params.animalId, clinicId: request.user.clinicId, deletedAt: null },
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("ownerId", "fullName phones village address").lean();
    if (!animal) return response.status(404).json({ message: "পশুটিকে পাওয়া যায়নি" });
    return response.json({ animal });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:animalId/image", requireRole("admin", "veterinarian", "assistant"), async (request, response, next) => {
  try {
    const image = getClinicImage(request.body?.publicId, request.user.clinicId, "animals");
    if (!image) return response.status(400).json({ message: "পশুর ছবির তথ্য সঠিক নয়" });
    const animal = await Animal.findOneAndUpdate(
      { _id: request.params.animalId, clinicId: request.user.clinicId, deletedAt: null },
      { $set: { image, updatedBy: request.user.id } },
      { new: true, runValidators: true }
    ).lean();
    if (!animal) return response.status(404).json({ message: "পশুটিকে পাওয়া যায়নি" });
    return response.json({ animal });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:animalId", requireRole("admin", "veterinarian", "assistant"), async (request, response, next) => {
  try {
    const animal = await Animal.findOneAndUpdate(
      { _id: request.params.animalId, clinicId: request.user.clinicId, deletedAt: null },
      { $set: { deletedAt: new Date(), status: "archived", updatedBy: request.user.id } },
      { new: true }
    ).select("_id");
    if (!animal) return response.status(404).json({ message: "পশুটিকে পাওয়া যায়নি" });
    const deletedAt = new Date();
    await Promise.all([
      Case.updateMany({ animalId: animal._id, clinicId: request.user.clinicId, deletedAt: null }, { $set: { deletedAt, updatedBy: request.user.id } }),
      Visit.updateMany({ animalId: animal._id, clinicId: request.user.clinicId, deletedAt: null }, { $set: { deletedAt, updatedBy: request.user.id } }),
    ]);
    return response.json({ deleted: true });
  } catch (error) {
    return next(error);
  }
});

export default router;
