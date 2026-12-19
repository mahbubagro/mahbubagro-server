import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    clinicId: { type: mongoose.Schema.Types.ObjectId, ref: "Clinic", required: true, index: true },
    animalId: { type: mongoose.Schema.Types.ObjectId, ref: "Animal", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    startsAt: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, min: 5, max: 480, default: 30 },
    status: { type: String, enum: ["scheduled", "completed", "cancelled"], default: "scheduled", index: true },
    notes: { type: String, trim: true, default: "", maxlength: 2000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
appointmentSchema.index({ clinicId: 1, startsAt: 1, status: 1 });

export default mongoose.model("Appointment", appointmentSchema);
