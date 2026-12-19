import mongoose from "mongoose";

const caseSchema = new mongoose.Schema(
  {
    clinicId: { type: mongoose.Schema.Types.ObjectId, ref: "Clinic", required: true, index: true },
    animalId: { type: mongoose.Schema.Types.ObjectId, ref: "Animal", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    startedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ["open", "resolved", "archived"], default: "open", index: true },
    isChronic: { type: Boolean, default: false },
    isRecurrent: { type: Boolean, default: false },
    previousCaseId: { type: mongoose.Schema.Types.ObjectId, ref: "Case", default: null },
    resolvedAt: { type: Date, default: null },
    summary: { type: String, trim: true, default: "", maxlength: 2000 },
    deletedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
caseSchema.index({ clinicId: 1, animalId: 1, status: 1, startedAt: -1 });
caseSchema.index({ clinicId: 1, startedAt: -1 });

export default mongoose.model("Case", caseSchema);
