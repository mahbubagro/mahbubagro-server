import { Router } from "express";
import mongoose from "mongoose";
import ActivityLog from "../models/ActivityLog.js";
import Animal from "../models/Animal.js";
import Appointment from "../models/Appointment.js";
import Case from "../models/Case.js";
import Owner from "../models/Owner.js";
import User from "../models/User.js";
import Visit from "../models/Visit.js";
import { requireRole } from "../middleware/auth.js";
import { createXlsxWorkbook, toCsv } from "../utils/reportExport.js";

const router = Router();
const reportRoles = requireRole("admin", "veterinarian");
const datasetNames = ["visits", "animals", "owners", "cases", "appointments"];
const datasetColumns = {
  visits: ["animalCode", "case", "visitedAt", "complaint", "diagnosis", "treatment", "medications", "feeAmount", "paidAmount", "followUpAt"],
  animals: ["animalCode", "name", "species", "breed", "tagNumber", "sex", "weightKg", "owner", "ownerPhone", "createdAt"],
  owners: ["name", "phones", "village", "address", "email", "createdAt"],
  cases: ["title", "animalCode", "status", "type", "startedAt", "summary"],
  appointments: ["title", "animalCode", "animalName", "startsAt", "durationMinutes", "status", "notes"],
};
const bangladeshOffset = "+06:00";

class DateRangeError extends Error {}

function getDateRange(query) {
  const range = {};
  for (const [key, operator, boundary] of [["from", "$gte", "T00:00:00"], ["to", "$lte", "T23:59:59.999"]]) {
    if (!query[key]) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(query[key])) throw new DateRangeError("তারিখ YYYY-MM-DD ফরম্যাটে দিন");
    const date = new Date(`${query[key]}${boundary}${bangladeshOffset}`);
    if (Number.isNaN(date.getTime())) throw new DateRangeError("সঠিক তারিখ দিন");
    range[operator] = date;
  }
  if (range.$gte && range.$lte && range.$gte > range.$lte) throw new DateRangeError("শুরুর তারিখ শেষের তারিখের পরে হতে পারে না");
  return range;
}

async function loadReportData(clinicId, range) {
  const dateQuery = Object.keys(range).length ? range : undefined;
  const [owners, animals, cases, visits, appointments] = await Promise.all([
    Owner.find({ clinicId, deletedAt: null, ...(dateQuery ? { createdAt: dateQuery } : {}) }).sort({ createdAt: -1 }).lean(),
    Animal.find({ clinicId, deletedAt: null, ...(dateQuery ? { createdAt: dateQuery } : {}) }).populate("ownerId", "fullName phones").sort({ createdAt: -1 }).lean(),
    Case.find({ clinicId, deletedAt: null, ...(dateQuery ? { startedAt: dateQuery } : {}) }).populate("animalId", "animalCode name").sort({ startedAt: -1 }).lean(),
    Visit.find({ clinicId, deletedAt: null, ...(dateQuery ? { visitedAt: dateQuery } : {}) }).populate("animalId", "animalCode name").populate("caseId", "title").sort({ visitedAt: -1 }).lean(),
    Appointment.find({ clinicId, ...(dateQuery ? { startsAt: dateQuery } : {}) }).populate("animalId", "animalCode name").sort({ startsAt: 1 }).lean(),
  ]);
  return {
    owners: owners.map((owner) => ({
      name: owner.fullName,
      phones: (owner.phones || []).map((phone) => phone.number).join(", "),
      village: owner.village,
      address: owner.address,
      email: owner.email,
      createdAt: owner.createdAt?.toISOString() || "",
    })),
    animals: animals.map((animal) => ({
      animalCode: animal.animalCode,
      name: animal.name,
      species: animal.species,
      breed: animal.breed,
      tagNumber: animal.tagNumber,
      sex: animal.sex,
      weightKg: animal.weightKg ?? "",
      owner: animal.ownerId?.fullName || "",
      ownerPhone: animal.ownerId?.phones?.[0]?.number || "",
      createdAt: animal.createdAt?.toISOString() || "",
    })),
    cases: cases.map((animalCase) => ({
      title: animalCase.title,
      animalCode: animalCase.animalId?.animalCode || "",
      status: animalCase.status,
      type: animalCase.isChronic ? "chronic" : animalCase.isRecurrent ? "recurrent" : "general",
      startedAt: animalCase.startedAt?.toISOString() || "",
      summary: animalCase.summary,
    })),
    visits: visits.map((visit) => ({
      animalCode: visit.animalId?.animalCode || "",
      case: visit.caseId?.title || "",
      visitedAt: visit.visitedAt?.toISOString() || "",
      complaint: visit.complaint,
      diagnosis: visit.diagnosis,
      treatment: visit.treatment,
      medications: (visit.medications || []).map((medication) => medication.name).join(", "),
      feeAmount: Number(visit.feeAmount || 0),
      paidAmount: (visit.payments || []).reduce((total, payment) => total + Number(payment.amount || 0), 0),
      followUpAt: visit.followUpAt?.toISOString() || "",
    })),
    appointments: appointments.map((appointment) => ({
      title: appointment.title,
      animalCode: appointment.animalId?.animalCode || "",
      animalName: appointment.animalId?.name || "",
      startsAt: appointment.startsAt?.toISOString() || "",
      durationMinutes: appointment.durationMinutes,
      status: appointment.status,
      notes: appointment.notes,
    })),
  };
}

router.get("/summary", reportRoles, async (request, response, next) => {
  try {
    const range = getDateRange(request.query);
    const clinicId = request.user.clinicId;
    const [visits, animals, cases, appointments, totals] = await Promise.all([
      Visit.countDocuments({ clinicId, deletedAt: null, ...(Object.keys(range).length ? { visitedAt: range } : {}) }),
      Animal.countDocuments({ clinicId, deletedAt: null, ...(Object.keys(range).length ? { createdAt: range } : {}) }),
      Case.countDocuments({ clinicId, deletedAt: null, ...(Object.keys(range).length ? { startedAt: range } : {}) }),
      Appointment.countDocuments({ clinicId, ...(Object.keys(range).length ? { startsAt: range } : {}) }),
      Visit.aggregate([
        { $match: { clinicId: new mongoose.Types.ObjectId(clinicId), deletedAt: null, ...(Object.keys(range).length ? { visitedAt: range } : {}) } },
        { $project: { feeAmount: 1, paidAmount: { $sum: "$payments.amount" } } },
        { $group: { _id: null, fees: { $sum: "$feeAmount" }, paid: { $sum: "$paidAmount" } } },
      ]),
    ]);
    return response.json({ visits, animals, cases, appointments, fees: totals[0]?.fees || 0, paid: totals[0]?.paid || 0 });
  } catch (error) {
    if (error instanceof DateRangeError) return response.status(400).json({ message: error.message });
    return next(error);
  }
});

router.get("/export", reportRoles, async (request, response, next) => {
  try {
    const format = String(request.query.format || "");
    const dataset = String(request.query.dataset || "visits");
    if (!["csv", "xlsx"].includes(format)) return response.status(400).json({ message: "CSV অথবা XLSX ফরম্যাট নির্বাচন করুন" });
    if (!datasetNames.includes(dataset)) return response.status(400).json({ message: "সঠিক রিপোর্টের ধরন নির্বাচন করুন" });
    const range = getDateRange(request.query);
    if (!range.$gte || !range.$lte) return response.status(400).json({ message: "রিপোর্ট ডাউনলোডের জন্য শুরুর ও শেষের তারিখ দিন" });
    if (range.$lte - range.$gte > 366 * 24 * 60 * 60 * 1000) return response.status(400).json({ message: "একবারে সর্বোচ্চ এক বছরের রিপোর্ট ডাউনলোড করা যাবে" });
    const data = await loadReportData(request.user.clinicId, range);
    if (format === "csv") {
      const csv = `\uFEFF${toCsv(data[dataset], datasetColumns[dataset])}`;
      response.setHeader("Content-Type", "text/csv; charset=utf-8");
      response.setHeader("Content-Disposition", `attachment; filename="${dataset}-report.csv"`);
      return response.send(csv);
    }
    const buffer = await createXlsxWorkbook(datasetNames.map((name) => ({
      name,
      columns: datasetColumns[name],
      rows: data[name],
    })));
    response.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    response.setHeader("Content-Disposition", 'attachment; filename="mahbubagro-report.xlsx"');
    return response.send(buffer);
  } catch (error) {
    if (error instanceof DateRangeError) return response.status(400).json({ message: error.message });
    return next(error);
  }
});

router.get("/backup", requireRole("admin"), async (request, response, next) => {
  try {
    const clinicId = request.user.clinicId;
    const [clinicOwners, clinicAnimals, clinicCases, clinicVisits, clinicAppointments, clinicActivities, clinicUsers] = await Promise.all([
      Owner.find({ clinicId }).lean(),
      Animal.find({ clinicId }).lean(),
      Case.find({ clinicId }).lean(),
      Visit.find({ clinicId }).lean(),
      Appointment.find({ clinicId }).lean(),
      ActivityLog.find({ clinicId }).lean(),
      User.find({ clinicId }).select("name email role isActive createdAt updatedAt").lean(),
    ]);
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Content-Disposition", 'attachment; filename="mahbubagro-backup.json"');
    return response.json({
      exportedAt: new Date().toISOString(),
      clinicId: String(clinicId),
      data: {
        owners: clinicOwners,
        animals: clinicAnimals,
        cases: clinicCases,
        visits: clinicVisits,
        appointments: clinicAppointments,
        activityLogs: clinicActivities,
        users: clinicUsers,
      },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
