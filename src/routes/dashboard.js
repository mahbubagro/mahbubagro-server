import { Router } from "express";
import mongoose from "mongoose";
import Animal from "../models/Animal.js";
import Case from "../models/Case.js";
import Owner from "../models/Owner.js";
import Visit from "../models/Visit.js";
import Appointment from "../models/Appointment.js";
import { getDhakaDayRange } from "../utils/date.js";

const router = Router();

router.get("/summary", async (request, response, next) => {
  try {
    const clinicId = request.user.clinicId;
    const { start, end } = getDhakaDayRange();
    const [animals, openCases, todayFollowUps, todayAppointments, paymentRows] = await Promise.all([
      Animal.countDocuments({ clinicId, deletedAt: null, status: "active" }),
      Case.countDocuments({ clinicId, deletedAt: null, status: "open" }),
      Visit.find({
        clinicId,
        deletedAt: null,
        followUpAt: { $gte: start, $lt: end },
        followUpCompletedAt: null,
      }).populate("animalId", "animalCode name ownerId").sort({ followUpAt: 1 }).limit(30).lean(),
      Appointment.find({
        clinicId,
        startsAt: { $gte: start, $lt: end },
        status: "scheduled",
      }).populate("animalId", "animalCode name").sort({ startsAt: 1 }).limit(30).lean(),
      Visit.aggregate([
        { $match: { clinicId: new mongoose.Types.ObjectId(clinicId), deletedAt: null } },
        { $project: { feeAmount: 1, paidAmount: { $sum: "$payments.amount" } } },
        { $match: { $expr: { $gt: ["$feeAmount", "$paidAmount"] } } },
        { $group: { _id: null, outstandingAmount: { $sum: { $subtract: ["$feeAmount", "$paidAmount"] } }, unpaidVisits: { $sum: 1 } } },
      ]),
    ]);
    const ownerIds = [...new Set(todayFollowUps.map((visit) => visit.animalId?.ownerId?.toString()).filter(Boolean))];
    const owners = await Owner.find({ _id: { $in: ownerIds }, clinicId }).select("fullName").lean();
    const ownerNames = new Map(owners.map((owner) => [owner._id.toString(), owner.fullName]));
    const populated = todayFollowUps.map((visit) => {
      const animal = visit.animalId;
      return {
        id: visit._id.toString(),
        animalCode: animal?.animalCode || "",
        animalName: animal?.name || "",
        ownerName: ownerNames.get(animal?.ownerId?.toString()) || "",
        reason: visit.followUpNote || visit.diagnosis || visit.complaint || "",
        time: new Intl.DateTimeFormat("bn-BD", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(visit.followUpAt),
      };
    });
    const appointments = todayAppointments.map((appointment) => ({
      id: appointment._id.toString(),
      animalCode: appointment.animalId?.animalCode || "",
      animalName: appointment.animalId?.name || "",
      title: appointment.title,
      time: new Intl.DateTimeFormat("bn-BD", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(appointment.startsAt),
    }));
    return response.json({
      animals,
      openCases,
      followUpsToday: populated.length,
      todayFollowUps: populated,
      todayAppointments: appointments,
      outstandingAmount: paymentRows[0]?.outstandingAmount || 0,
      unpaidVisits: paymentRows[0]?.unpaidVisits || 0,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
