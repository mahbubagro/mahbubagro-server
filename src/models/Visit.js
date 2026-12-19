import mongoose from "mongoose";

const medicationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    dose: { type: String, trim: true, default: "" },
    route: { type: String, trim: true, default: "" },
    frequency: { type: String, trim: true, default: "" },
    durationDays: { type: Number, min: 0, default: null },
    startDate: { type: Date, default: null },
    lastDoseDate: { type: Date, default: null },
    milkWithdrawalDays: { type: Number, min: 0, default: null },
    meatWithdrawalDays: { type: Number, min: 0, default: null },
    instructions: { type: String, trim: true, default: "" },
  },
  { _id: true }
);

const paymentSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    paidAt: { type: Date, default: Date.now },
    method: { type: String, enum: ["cash", "mobile_banking", "bank", "other"], default: "cash" },
    note: { type: String, trim: true, default: "" },
  },
  { _id: true }
);

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { _id: false }
);

const visitSchema = new mongoose.Schema(
  {
    clinicId: { type: mongoose.Schema.Types.ObjectId, ref: "Clinic", required: true, index: true },
    animalId: { type: mongoose.Schema.Types.ObjectId, ref: "Animal", required: true, index: true },
    caseId: { type: mongoose.Schema.Types.ObjectId, ref: "Case", required: true, index: true },
    visitedAt: { type: Date, default: Date.now, index: true },
    locationType: { type: String, enum: ["farm", "clinic", "other"], default: "clinic" },
    locationAddress: { type: String, trim: true, default: "" },
    complaint: { type: String, trim: true, default: "", maxlength: 3000 },
    temperatureC: { type: Number, min: 0, default: null },
    weightKg: { type: Number, min: 0, default: null },
    diagnosis: { type: String, trim: true, default: "", maxlength: 3000 },
    treatment: { type: String, trim: true, default: "", maxlength: 5000 },
    testResults: { type: String, trim: true, default: "", maxlength: 3000 },
    medications: { type: [medicationSchema], default: [] },
    images: { type: [imageSchema], default: [] },
    doctorNotes: { type: String, trim: true, default: "", maxlength: 5000 },
    followUpAt: { type: Date, default: null },
    followUpNote: { type: String, trim: true, default: "" },
    followUpCompletedAt: { type: Date, default: null },
    feeAmount: { type: Number, min: 0, default: 0 },
    payments: { type: [paymentSchema], default: [] },
    deletedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
visitSchema.index({ clinicId: 1, animalId: 1, visitedAt: -1 });
visitSchema.index({ clinicId: 1, followUpAt: 1, followUpCompletedAt: 1 });
visitSchema.index({ clinicId: 1, visitedAt: -1 });

export default mongoose.model("Visit", visitSchema);
