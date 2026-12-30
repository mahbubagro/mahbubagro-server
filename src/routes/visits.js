import { Router } from "express";
import mongoose from "mongoose";
import Animal from "../models/Animal.js";
import Case from "../models/Case.js";
import Visit from "../models/Visit.js";
import { getClinicImage } from "../utils/clinicImage.js";
import { requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", async (request, response, next) => {
  try {
    const filter = { clinicId: request.user.clinicId, deletedAt: null };
    if (request.query.animalId && mongoose.isValidObjectId(request.query.animalId)) filter.animalId = request.query.animalId;
    if (request.query.caseId && mongoose.isValidObjectId(request.query.caseId)) filter.caseId = request.query.caseId;
    const visits = await Visit.find(filter).populate("animalId", "animalCode name species").populate("caseId", "title status")
      .sort({ visitedAt: -1 }).limit(100).lean();
    return response.json({ visits });
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (request, response, next) => {
  try {
    const { animalId, caseId, visitedAt, locationType, locationAddress, complaint, temperatureC, weightKg, diagnosis, treatment, testResults, medications, doctorNotes, followUpAt, followUpNote } = request.body;
    const suppliedImages = request.body.images;
    if (suppliedImages !== undefined && !Array.isArray(suppliedImages)) {
      return response.status(400).json({ message: "ছবির তালিকা সঠিক নয়" });
    }
    if ((suppliedImages || []).length > 5) {
      return response.status(400).json({ message: "একটি ভিজিটে সর্বোচ্চ ৫টি ছবি যোগ করা যাবে" });
    }
    const images = (suppliedImages || []).map((image) => getClinicImage(image?.publicId, request.user.clinicId, "visits"));
    if (images.some((image) => !image)) {
      return response.status(400).json({ message: "ভিজিটের ছবির তথ্য সঠিক নয়" });
    }
    if (!mongoose.isValidObjectId(animalId) || !mongoose.isValidObjectId(caseId)) {
      return response.status(400).json({ message: "পশু ও কেস নির্বাচন করুন" });
    }
    const animalCase = await Case.findOne({ _id: caseId, animalId, clinicId: request.user.clinicId, deletedAt: null }).select("_id");
    if (!animalCase) return response.status(400).json({ message: "নির্বাচিত কেসটি এই পশুর নয়" });
    const animal = await Animal.findOne({ _id: animalId, clinicId: request.user.clinicId, deletedAt: null }).select("_id");
    if (!animal) return response.status(404).json({ message: "পশুটিকে পাওয়া যায়নি" });
    const safeMedications = Array.isArray(medications) ? medications.map((medication) => ({
      name: medication.name,
      dose: medication.dose || "",
      route: medication.route || "",
      frequency: medication.frequency || "",
      durationDays: medication.durationDays === "" ? null : medication.durationDays,
      startDate: medication.startDate || null,
      lastDoseDate: medication.lastDoseDate || null,
      milkWithdrawalDays: medication.milkWithdrawalDays === "" ? null : medication.milkWithdrawalDays,
      meatWithdrawalDays: medication.meatWithdrawalDays === "" ? null : medication.meatWithdrawalDays,
      instructions: medication.instructions || "",
    })) : [];
    if (safeMedications.some((medication) => !String(medication.name || "").trim())) {
      return response.status(400).json({ message: "প্রতিটি ওষুধের নাম দিন" });
    }
    const visit = await Visit.create({
      clinicId: request.user.clinicId,
      animalId,
      caseId,
      visitedAt: visitedAt || new Date(),
      locationType,
      locationAddress,
      complaint,
      temperatureC: temperatureC === "" ? null : temperatureC,
      weightKg: weightKg === "" ? null : weightKg,
      diagnosis,
      treatment,
      testResults,
      medications: safeMedications,
      images,
      doctorNotes,
      followUpAt: followUpAt || null,
      followUpNote,
      createdBy: request.user.id,
      updatedBy: request.user.id,
    });
    return response.status(201).json({ visit });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:visitId", requireRole("admin", "veterinarian", "assistant"), async (request, response, next) => {
  try {
    const allowedFields = ["visitedAt", "complaint", "temperatureC", "weightKg", "diagnosis", "treatment", "testResults", "doctorNotes", "followUpAt", "followUpNote"];
    const updates = {};
    for (const field of allowedFields) {
      if (request.body[field] !== undefined) updates[field] = request.body[field];
    }
    if (updates.temperatureC === "") updates.temperatureC = null;
    if (updates.weightKg === "") updates.weightKg = null;
    if (updates.followUpAt === "") updates.followUpAt = null;
    if (updates.visitedAt === "") updates.visitedAt = null;
    if (request.body.medications !== undefined) {
      if (!Array.isArray(request.body.medications)) return response.status(400).json({ message: "ওষুধের তালিকা সঠিক নয়" });
      updates.medications = request.body.medications.map((medication) => ({
        name: String(medication.name || "").trim(),
        dose: medication.dose || "",
        route: medication.route || "",
        frequency: medication.frequency || "",
        durationDays: medication.durationDays === "" || medication.durationDays == null ? null : medication.durationDays,
        startDate: medication.startDate || null,
        lastDoseDate: medication.lastDoseDate || null,
        milkWithdrawalDays: medication.milkWithdrawalDays === "" || medication.milkWithdrawalDays == null ? null : medication.milkWithdrawalDays,
        meatWithdrawalDays: medication.meatWithdrawalDays === "" || medication.meatWithdrawalDays == null ? null : medication.meatWithdrawalDays,
        instructions: medication.instructions || "",
      }));
      if (updates.medications.some((medication) => !medication.name)) {
        return response.status(400).json({ message: "প্রতিটি ওষুধের নাম দিন" });
      }
    }
    if (request.body.images !== undefined) {
      if (!Array.isArray(request.body.images) || request.body.images.length > 5) {
        return response.status(400).json({ message: "ভিজিটে সর্বোচ্চ ৫টি ছবি রাখা যাবে" });
      }
      const images = request.body.images.map((image) => getClinicImage(image?.publicId, request.user.clinicId, "visits"));
      if (images.some((image) => !image)) return response.status(400).json({ message: "ভিজিটের ছবির তথ্য সঠিক নয়" });
      updates.images = images;
    }
    updates.updatedBy = request.user.id;
    const visit = await Visit.findOneAndUpdate(
      { _id: request.params.visitId, clinicId: request.user.clinicId, deletedAt: null },
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("animalId", "animalCode name species").populate("caseId", "title status").lean();
    if (!visit) return response.status(404).json({ message: "ভিজিটটি পাওয়া যায়নি" });
    return response.json({ visit });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:visitId", requireRole("admin", "veterinarian", "assistant"), async (request, response, next) => {
  try {
    const visit = await Visit.findOneAndUpdate(
      { _id: request.params.visitId, clinicId: request.user.clinicId, deletedAt: null },
      { $set: { deletedAt: new Date(), updatedBy: request.user.id } },
      { new: true }
    ).select("_id");
    if (!visit) return response.status(404).json({ message: "ভিজিটটি পাওয়া যায়নি" });
    return response.json({ deleted: true });
  } catch (error) {
    return next(error);
  }
});

export default router;
