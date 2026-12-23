import mongoose from "mongoose";
import User from "../models/user.js";
import { buildUserPayload, verifyToken } from "../utils/token.js";

export async function attachUser(req, res, next) {
  const authorizationHeader = req.header("Authorization");
  if (!authorizationHeader) {
    return next();
  }

  if (!authorizationHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "invalid token" });
  }

  const token = authorizationHeader.slice("Bearer ".length).trim();
  if (!token) {
    return res.status(401).json({ message: "invalid token" });
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return res.status(401).json({ message: "invalid token" });
  }

  let user = null;
  if (payload?.id) {
    if (!mongoose.Types.ObjectId.isValid(payload.id)) {
      return res.status(401).json({ message: "invalid token" });
    }
    user = await User.findById(payload.id).select("-password");
  } else if (typeof payload?.email === "string" && payload.email.trim()) {
    user = await User.findOne({ email: payload.email.trim().toLowerCase() }).select("-password");
  }

  if (!user) {
    return res.status(401).json({ message: "invalid token" });
  }

  if (user.isBlocked) {
    return res.status(403).json({ message: "user is blocked..contact admin.." });
  }

  req.user = buildUserPayload(user);
  return next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: "unauthorized" });
  }
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: "unauthorized" });
  }
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "forbidden" });
  }
  return next();
}

export function isAdmin(req) {
  return Boolean(req.user && req.user.role === "admin");
}
