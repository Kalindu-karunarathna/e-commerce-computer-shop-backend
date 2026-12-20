import { rateLimit } from "express-rate-limit";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export const RATE_LIMITS = Object.freeze({
  GLOBAL: Object.freeze({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: 300,
  }),
  AUTH: Object.freeze({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: 10,
  }),
  OTP: Object.freeze({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: 5,
  }),
});

const RATE_LIMIT_MESSAGE = Object.freeze({
  message: "too many requests, please try again later",
});

function createLimiter({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    statusCode: 429,
    message: RATE_LIMIT_MESSAGE,
    standardHeaders: true,
    legacyHeaders: false,
  });
}

export const globalLimiter = createLimiter(RATE_LIMITS.GLOBAL);
export const authLimiter = createLimiter(RATE_LIMITS.AUTH);
export const otpLimiter = createLimiter(RATE_LIMITS.OTP);
