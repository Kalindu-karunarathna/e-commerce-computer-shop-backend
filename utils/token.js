import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function buildUserPayload(user) {
  return {
    id: user._id.toString(),
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    isEmailVerified: Boolean(user.isEmailVerified),
    image: user.image,
  };
}

export function signToken(user) {
  return jwt.sign(buildUserPayload(user), env.JWT_KEY, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export function verifyToken(token) {
  return jwt.verify(token, env.JWT_KEY);
}
