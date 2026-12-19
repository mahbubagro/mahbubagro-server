import mongoose from "mongoose";

const phoneSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, trim: true },
    normalized: { type: String, required: true, trim: true },
    label: { type: String, enum: ["primary", "alternate"], default: "primary" },
  },
  { _id: false }
);

const ownerSchema = new mongoose.Schema(
  {
    clinicId: { type: mongoose.Schema.Types.ObjectId, ref: "Clinic", required: true, index: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    phones: { type: [phoneSchema], validate: [(phones) => phones.length > 0, "At least one phone number is required"] },
    village: { type: String, trim: true, default: "", maxlength: 120 },
    address: { type: String, trim: true, default: "", maxlength: 500 },
    email: { type: String, trim: true, lowercase: true, default: "" },
    notes: { type: String, trim: true, default: "", maxlength: 2000 },
    deletedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
ownerSchema.index({ clinicId: 1, fullName: 1 });
ownerSchema.index({ clinicId: 1, "phones.normalized": 1 });
ownerSchema.index({ clinicId: 1, village: 1 });
ownerSchema.index({ clinicId: 1, createdAt: -1 });

export default mongoose.model("Owner", ownerSchema);
