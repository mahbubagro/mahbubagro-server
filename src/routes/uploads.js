import { Router } from "express";
import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";

const router = Router();

router.post("/animal-image/signature", (request, response) => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return response.status(503).json({ message: "ছবি আপলোড এখন কনফিগার করা নেই" });
  }
  const category = request.body?.category || "animals";
  if (!["animals", "visits"].includes(category)) {
    return response.status(400).json({ message: "ছবির ধরন সঠিক নয়" });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `mahbubagro/${request.user.clinicId}/${category}/${randomUUID()}`;
  const parameters = { timestamp, public_id: publicId, allowed_formats: "jpg,jpeg,png,webp" };
  const signature = cloudinary.utils.api_sign_request(parameters, CLOUDINARY_API_SECRET);
  return response.json({
    cloudName: CLOUDINARY_CLOUD_NAME,
    apiKey: CLOUDINARY_API_KEY,
    timestamp,
    publicId,
    allowedFormats: parameters.allowed_formats,
    signature,
  });
});

export default router;
