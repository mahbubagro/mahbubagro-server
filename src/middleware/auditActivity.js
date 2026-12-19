import ActivityLog from "../models/ActivityLog.js";

const actionByMethod = { POST: "তৈরি", PATCH: "পরিবর্তন", PUT: "পরিবর্তন", DELETE: "মুছে ফেলা" };

export function auditActivity(request, response, next) {
  const routePath = request.originalUrl.split("?")[0].replace(/^\/api\/v1\/?/, "/");
  const isBackup = routePath === "/reports/backup";
  const isExport = request.method === "GET" && (routePath.startsWith("/reports/export") || isBackup);
  const action = isExport ? "ডাউনলোড" : actionByMethod[request.method];
  if (!action) return next();

  response.once("finish", () => {
    if (response.statusCode < 200 || response.statusCode >= 400) return;
    const pathParts = routePath.split("/").filter(Boolean);
    const resource = isExport ? (isBackup ? "backup" : "report") : pathParts[0] || "api";
    const resourceId = isExport ? "" : pathParts[1] || "";
    ActivityLog.create({
      clinicId: request.user.clinicId,
      userId: request.user.id,
      role: request.user.role,
      action,
      resource,
      resourceId,
      method: request.method,
      statusCode: response.statusCode,
    }).catch((error) => console.error("Activity audit write failed:", error));
  });
  return next();
}
