import mongoose from "mongoose";

const animalSchema = new mongoose.Schema(
  {
    clinicId: { type: mongoose.Schema.Types.ObjectId, ref: "Clinic", required: true, index: true },
    animalCode: { type: String, required: true, immutable: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "Owner", required: true, index: true },
    tagNumber: { type: String, trim: true, default: null },
    name: { type: String, trim: true, default: "" },
    species: { type: String, required: true, enum: ["cattle", "buffalo", "goat", "sheep", "dog", "cat", "poultry", "other"] },
    breed: { type: String, trim: true, default: "" },
    sex: { type: String, enum: ["male", "female", "unknown"], default: "unknown" },
    birthDate: { type: Date, default: null },
    estimatedAgeMonths: { type: Number, min: 0, default: null },
    weightKg: { type: Number, min: 0, default: null },
    weightMeasuredAt: { type: Date, default: null },
    color: { type: String, trim: true, default: "" },
    identifyingMarks: { type: String, trim: true, default: "" },
    image: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
    },
    isPregnant: { type: Boolean, default: false },
    isLactating: { type: Boolean, default: false },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    deletedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
animalSchema.index({ clinicId: 1, animalCode: 1 }, { unique: true });
animalSchema.index({ clinicId: 1, tagNumber: 1 }, { unique: true, partialFilterExpression: { tagNumber: { $type: "string" } } });
animalSchema.index({ clinicId: 1, species: 1, status: 1 });
animalSchema.index({ clinicId: 1, createdAt: -1 });

export default mongoose.model("Animal", animalSchema);
