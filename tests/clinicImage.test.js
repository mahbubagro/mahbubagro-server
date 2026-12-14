import test, { after } from "node:test";
import assert from "node:assert/strict";
import { getClinicImage } from "../src/utils/clinicImage.js";

const originalCloudName = process.env.CLOUDINARY_CLOUD_NAME;
process.env.CLOUDINARY_CLOUD_NAME = "mahbubagro";
after(() => {
  if (originalCloudName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
  else process.env.CLOUDINARY_CLOUD_NAME = originalCloudName;
});

test("builds a Cloudinary URL for an image in the current clinic folder", () => {
  const image = getClinicImage("mahbubagro/clinic-123/animals/photo-1", "clinic-123", "animals");
  assert.deepEqual(image, {
    publicId: "mahbubagro/clinic-123/animals/photo-1",
    url: "https://res.cloudinary.com/mahbubagro/image/upload/mahbubagro/clinic-123/animals/photo-1",
  });
});

test("rejects images outside the clinic folder and malformed asset paths", () => {
  assert.equal(getClinicImage("mahbubagro/other-clinic/animals/photo-1", "clinic-123", "animals"), null);
  assert.equal(getClinicImage("mahbubagro/clinic-123/animals/../photo-1", "clinic-123", "animals"), null);
  assert.equal(getClinicImage("mahbubagro/clinic-123/unknown/photo-1", "clinic-123", "unknown"), null);
});
