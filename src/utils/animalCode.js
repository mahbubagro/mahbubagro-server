import Counter from "../models/Counter.js";

const SPECIES_PREFIX = {
  cattle: "COW",
  buffalo: "BUF",
  goat: "GOAT",
  sheep: "SHEEP",
  dog: "DOG",
  cat: "CAT",
  poultry: "POUL",
  other: "ANI",
};

export async function nextAnimalCode(clinicId, species) {
  const prefix = SPECIES_PREFIX[species];
  if (!prefix) throw new Error("Unsupported animal species");
  const counter = await Counter.findOneAndUpdate(
    { clinicId, key: prefix },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return `${prefix}-${String(counter.sequence).padStart(4, "0")}`;
}
