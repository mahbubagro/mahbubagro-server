import { Router } from "express";
import mongoose from "mongoose";
import Animal from "../models/Animal.js";
import Owner from "../models/Owner.js";
import { nextAnimalCode } from "../utils/animalCode.js";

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

export default router;
