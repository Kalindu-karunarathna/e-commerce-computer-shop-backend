import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

export const RATE_LIMITS = Object.freeze({
  GLOBAL: Object.freeze({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: 600,
  }),
  LOGIN: Object.freeze({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: 10,
  }),
  GOOGLE_LOGIN: Object.freeze({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: 20,
  }),
  REGISTER: Object.freeze({
    windowMs: ONE_HOUR_MS,
    limit: 10,
  }),
  SEND_OTP: Object.freeze({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: 5,
  }),
  VALIDATE_OTP: Object.freeze({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: 10,
  }),
  CONTACT: Object.freeze({
    windowMs: ONE_HOUR_MS,
    limit: 5,
  }),
  ORDER_CREATE: Object.freeze({
    windowMs: ONE_HOUR_MS,
    limit: 15,
  }),
  PAYMENT_INIT: Object.freeze({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: 10,
  }),
});

const RATE_LIMIT_MESSAGE = Object.freeze({
  message: "too many requests, please try again later",
});

function skipInTest() {
  return env.NODE_ENV === "test";
}

function ipAndEmailKeyGenerator(req) {
  const ipKey = ipKeyGenerator(req.ip || "unknown");
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  return email ? `${ipKey}:${email}` : ipKey;
}

function createLimiter({ windowMs, limit }, extraOptions = {}) {
  return rateLimit({
    windowMs,
    limit,
    statusCode: 429,
    message: RATE_LIMIT_MESSAGE,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipInTest,
    ...extraOptions,
  });
}

export const globalLimiter = createLimiter(RATE_LIMITS.GLOBAL);

export const loginLimiter = createLimiter(RATE_LIMITS.LOGIN, {
  skipSuccessfulRequests: true,
  keyGenerator: ipAndEmailKeyGenerator,
});

export const googleLoginLimiter = createLimiter(RATE_LIMITS.GOOGLE_LOGIN, {
  skipSuccessfulRequests: true,
});

export const registerLimiter = createLimiter(RATE_LIMITS.REGISTER);

export const contactLimiter = createLimiter(RATE_LIMITS.CONTACT);

export const sendOtpLimiter = createLimiter(RATE_LIMITS.SEND_OTP, {
  keyGenerator: ipAndEmailKeyGenerator,
});

export const validateOtpLimiter = createLimiter(RATE_LIMITS.VALIDATE_OTP, {
  keyGenerator: ipAndEmailKeyGenerator,
});

export const orderCreateLimiter = createLimiter(RATE_LIMITS.ORDER_CREATE, {
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip || "unknown"),
});

export const paymentInitLimiter = createLimiter(RATE_LIMITS.PAYMENT_INIT, {
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip || "unknown"),
});
