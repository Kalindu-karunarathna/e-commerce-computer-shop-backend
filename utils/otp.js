import crypto from "node:crypto";
import { env } from "../config/env.js";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;

export function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtp(otp) {
  return crypto
    .createHmac("sha256", env.OTP_SECRET)
    .update(String(otp))
    .digest("hex");
}

export function verifyOtpHash(otp, expectedHash) {
  if (typeof expectedHash !== "string" || !expectedHash) {
    return false;
  }

  const candidateHex = hashOtp(otp);
  const candidateBuf = Buffer.from(candidateHex, "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");

  if (candidateBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}
