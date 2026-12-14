const imageCategories = new Set(["animals", "visits"]);

export function getClinicImage(publicId, clinicId, category) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloudName || !imageCategories.has(category) || typeof publicId !== "string") return null;

  const prefix = `mahbubagro/${clinicId}/${category}/`;
  if (!publicId.startsWith(prefix)) return null;
  const assetPath = publicId.slice(prefix.length);
  if (!assetPath || assetPath.split("/").some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) return null;

  return {
    publicId,
    url: `https://res.cloudinary.com/${cloudName}/image/upload/${publicId}`,
  };
}
