import mongoose from "mongoose";

const counterSchema = new mongoose.Schema({
  clinicId: { type: mongoose.Schema.Types.ObjectId, ref: "Clinic", required: true },
  key: { type: String, required: true },
  sequence: { type: Number, default: 0 },
});
counterSchema.index({ clinicId: 1, key: 1 }, { unique: true });

export default mongoose.model("Counter", counterSchema);
