import { Router } from "express";
import Animal from "../models/Animal.js";
import Case from "../models/Case.js";
import Owner from "../models/Owner.js";
import Visit from "../models/Visit.js";
import { normalizePhone } from "../utils/phone.js";

const router = Router();
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

router.get("/", async (request, response, next) => {
  try {
    const term = String(request.query.q || "").trim().slice(0, 100);
    if (!term) return response.json({ results: [] });
    const pattern = new RegExp(escapeRegex(term), "i");
    const clinicId = request.user.clinicId;
    const normalizedPhone = normalizePhone(term);
    const phoneConditions = normalizedPhone.length >= 4 ? [{ "phones.normalized": new RegExp(escapeRegex(normalizedPhone)) }] : [];
    const speciesMatches = {
      গরু: "cattle",
      মহিষ: "buffalo",
      ছাগল: "goat",
      ভেড়া: "sheep",
      কুকুর: "dog",
      বিড়াল: "cat",
      হাঁস: "poultry",
      মুরগি: "poultry",
    };
    const speciesCondition = speciesMatches[term] ? [{ species: speciesMatches[term] }] : [];
    const [owners, animals, cases, visits] = await Promise.all([
      Owner.find({
        clinicId,
        deletedAt: null,
        $or: [{ fullName: pattern }, { village: pattern }, { address: pattern }, { "phones.number": pattern }, ...phoneConditions],
      }).select("fullName phones village").limit(8).lean(),
      Animal.find({
        clinicId,
        deletedAt: null,
        $or: [{ animalCode: pattern }, { tagNumber: pattern }, { name: pattern }, { species: pattern }, { breed: pattern }, ...speciesCondition],
      }).populate("ownerId", "fullName").select("animalCode tagNumber name species breed ownerId").limit(8).lean(),
      Case.find({ clinicId, deletedAt: null, title: pattern }).populate("animalId", "animalCode name").select("title animalId").limit(6).lean(),
      Visit.find({ clinicId, deletedAt: null, $or: [{ diagnosis: pattern }, { complaint: pattern }, { "medications.name": pattern }] })
        .populate("animalId", "animalCode name").select("diagnosis complaint medications animalId visitedAt").limit(6).lean(),
    ]);
    const results = [
      ...owners.map((owner) => ({ id: owner._id.toString(), type: "owner", label: "মালিক", title: owner.fullName, subtitle: [owner.phones[0]?.number, owner.village].filter(Boolean).join(" · "), href: "/owners" })),
      ...animals.map((animal) => ({ id: animal._id.toString(), type: "animal", label: "পশু", title: `${animal.animalCode}${animal.name ? ` · ${animal.name}` : ""}`, subtitle: `${animal.ownerId?.fullName || "মালিক"} · ${animal.species} · ${animal.tagNumber || "ট্যাগ নেই"}`, href: `/animals/${animal._id}` })),
      ...cases.map((animalCase) => ({ id: animalCase._id.toString(), type: "case", label: "কেস", title: animalCase.title, subtitle: animalCase.animalId?.animalCode || "", href: animalCase.animalId?._id ? `/animals/${animalCase.animalId._id}` : "/cases" })),
      ...visits.map((visit) => ({ id: visit._id.toString(), type: "visit", label: "ভিজিট", title: visit.diagnosis || visit.complaint || visit.medications[0]?.name || "চিকিৎসা ভিজিট", subtitle: visit.animalId?.animalCode || "", href: visit.animalId?._id ? `/animals/${visit.animalId._id}` : "/cases" })),
    ];
    return response.json({ results: results.slice(0, 25) });
  } catch (error) {
    return next(error);
  }
});

export default router;
