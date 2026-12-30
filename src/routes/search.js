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
    const entity = ["owner", "animal", "case", "visit"].includes(request.query.entity) ? request.query.entity : "";
    const speciesValues = ["cattle", "buffalo", "goat", "sheep", "dog", "cat", "poultry", "other"];
    const species = speciesValues.includes(request.query.species) ? request.query.species : "";
    const status = ["open", "resolved", "archived"].includes(request.query.status) ? request.query.status : "";
    const hasDateFilter = Boolean(request.query.from || request.query.to);
    const dateRange = {};
    for (const [key, operator, boundary] of [["from", "$gte", "T00:00:00+06:00"], ["to", "$lte", "T23:59:59.999+06:00"]]) {
      if (!request.query[key]) continue;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(request.query[key])) {
        return response.status(400).json({ message: "তারিখ YYYY-MM-DD ফরম্যাটে দিন" });
      }
      const date = new Date(`${request.query[key]}${boundary}`);
      if (Number.isNaN(date.getTime())) return response.status(400).json({ message: "সঠিক তারিখ দিন" });
      dateRange[operator] = date;
    }
    if (dateRange.$gte && dateRange.$lte && dateRange.$gte > dateRange.$lte) {
      return response.status(400).json({ message: "শুরুর তারিখ শেষের তারিখের পরে হতে পারে না" });
    }
    if (!term && !entity && !species && !status && !hasDateFilter) return response.json({ results: [] });
    const pattern = term ? new RegExp(escapeRegex(term), "i") : null;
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
    const shouldSearch = (type) => !entity || entity === type;
    const ownerFilter = { clinicId, deletedAt: null };
    if (pattern) ownerFilter.$or = [{ fullName: pattern }, { village: pattern }, { address: pattern }, { "phones.number": pattern }, ...phoneConditions];
    if (hasDateFilter) ownerFilter.createdAt = dateRange;
    const animalFilter = { clinicId, deletedAt: null };
    if (pattern) animalFilter.$or = [{ animalCode: pattern }, { tagNumber: pattern }, { name: pattern }, { species: pattern }, { breed: pattern }, ...speciesCondition];
    if (hasDateFilter) animalFilter.createdAt = dateRange;
    if (species) animalFilter.species = species;
    const caseFilter = { clinicId, deletedAt: null };
    if (pattern) caseFilter.title = pattern;
    if (status) caseFilter.status = status;
    if (hasDateFilter) caseFilter.startedAt = dateRange;
    const visitFilter = { clinicId, deletedAt: null };
    if (pattern) visitFilter.$or = [{ diagnosis: pattern }, { complaint: pattern }, { "medications.name": pattern }];
    if (hasDateFilter) visitFilter.visitedAt = dateRange;
    const searchOwners = shouldSearch("owner") && Boolean(pattern || hasDateFilter || entity === "owner");
    const searchAnimals = shouldSearch("animal") && Boolean(pattern || species || hasDateFilter || entity === "animal");
    const searchCases = shouldSearch("case") && Boolean(pattern || status || hasDateFilter || species || entity === "case");
    const searchVisits = shouldSearch("visit") && Boolean(pattern || hasDateFilter || species || entity === "visit");
    if (species && (searchCases || searchVisits)) {
      const speciesAnimalIds = await Animal.find({ clinicId, deletedAt: null, species }).distinct("_id");
      if (searchCases) caseFilter.animalId = { $in: speciesAnimalIds };
      if (searchVisits) visitFilter.animalId = { $in: speciesAnimalIds };
    }
    const [owners, animals, cases, visits] = await Promise.all([
      searchOwners ? Owner.find(ownerFilter).select("fullName phones village").limit(8).lean() : [],
      searchAnimals ? Animal.find(animalFilter).populate("ownerId", "fullName").select("animalCode tagNumber name species breed ownerId").limit(8).lean() : [],
      searchCases ? Case.find(caseFilter).populate("animalId", "animalCode name").select("title animalId").limit(6).lean() : [],
      searchVisits ? Visit.find(visitFilter).populate("animalId", "animalCode name").select("diagnosis complaint medications animalId visitedAt").limit(6).lean() : [],
    ]);
    const results = [
      ...owners.map((owner) => ({ id: owner._id.toString(), type: "owner", label: "মালিক", title: owner.fullName, subtitle: [owner.phones[0]?.number, owner.village].filter(Boolean).join(" · "), href: `/owners/${owner._id}` })),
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
