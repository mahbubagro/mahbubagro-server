import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
  {
    clinicId: { type: mongoose.Schema.Types.ObjectId, ref: "Clinic", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, required: true },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    resourceId: { type: String, default: "" },
    method: { type: String, required: true },
    statusCode: { type: Number, required: true },
  },
  { timestamps: true }
);
activityLogSchema.index({ clinicId:  1, createdAt: -1 });

export default mongoose.model("ActivityLog", activityLogSchema);
