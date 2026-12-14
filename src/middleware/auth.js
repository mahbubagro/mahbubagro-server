import jwt from "jsonwebtoken";

export function requireAuth(request, response, next) {
  const token = request.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return response.status(401).json({ message: "লগইন করা প্রয়োজন" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    request.user = { id: payload.sub, clinicId: payload.clinicId, role: payload.role };
    return next();
  } catch {
    return response.status(401).json({ message: "লগইন সেশনটি অবৈধ বা মেয়াদোত্তীর্ণ" });
  }
}

export function requireRole(...roles) {
  return (request, response, next) => {
    if (!roles.includes(request.user.role)) {
      return response.status(403).json({ message: "এই কাজের অনুমতি নেই" });
    }
    return next();
  };
}
