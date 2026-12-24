import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const PAYHERE_SANDBOX_URL = "https://sandbox.payhere.lk/pay/checkout";
const PAYHERE_LIVE_URL = "https://www.payhere.lk/pay/checkout";

const emptyToUndefined = (val) => {
  if (val === undefined || val === null) return undefined;
  const trimmed = String(val).trim();
  return trimmed === "" ? undefined : trimmed;
};

const optionalHttpUrl = (label) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .refine(
        (val) => {
          try {
            const parsed = new URL(val);
            return parsed.protocol === "http:" || parsed.protocol === "https:";
          } catch {
            return false;
          }
        },
        { message: `${label} must be a valid http(s) URL` }
      )
      .transform((val) => val.replace(/\/+$/, ""))
      .optional()
  );

const envBoolean = (defaultValue) =>
  z.preprocess(
    (val) => {
      const cleaned = emptyToUndefined(val);
      return cleaned === undefined ? undefined : cleaned.toLowerCase();
    },
    z
      .enum(["true", "false", "1", "0"])
      .transform((v) => v === "true" || v === "1")
      .default(defaultValue)
  );

const shopNameField = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .transform((val) => val.replace(/[<>"\r\n]/g, "").trim().slice(0, 60))
    .transform((val) => val || "Computech")
    .default("Computech")
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    MONGO_URL: z.string({ error: "MONGO_URL is required" }).trim().min(1, "MONGO_URL is required"),
    JWT_KEY: z.string({ error: "JWT_KEY is required" }).min(1, "JWT_KEY is required"),
    JWT_EXPIRES_IN: z.string().trim().min(1).default("7d"),
    CORS_ORIGINS: z.string().default("http://localhost:5173"),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    EMAIL_USER: z.string().trim().optional().default(""),
    GMAIL_APP_PASSWORD: z.string().trim().optional().default(""),
    OTP_SECRET: z.string().min(1).optional(),
    FRONTEND_URL: optionalHttpUrl("FRONTEND_URL"),
    PUBLIC_API_URL: optionalHttpUrl("PUBLIC_API_URL"),
    PAYHERE_MERCHANT_ID: z.preprocess(emptyToUndefined, z.string().max(100).optional()),
    PAYHERE_MERCHANT_SECRET: z.preprocess(emptyToUndefined, z.string().max(200).optional()),
    PAYHERE_SANDBOX: envBoolean(true),
    PAYMENT_WINDOW_MINUTES: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(10).max(1440).default(30)
    ),
    SHOP_NAME: shopNameField,
    ADMIN_NOTIFY_EMAIL: z.preprocess(
      emptyToUndefined,
      z.string().toLowerCase().pipe(z.email("ADMIN_NOTIFY_EMAIL must be a valid email")).optional()
    ),
  })
  .superRefine((data, ctx) => {
    const payhereEnabled = Boolean(
      data.PAYHERE_MERCHANT_ID && data.PAYHERE_MERCHANT_SECRET && data.PUBLIC_API_URL
    );

    if (data.NODE_ENV === "production") {
      if (data.JWT_KEY.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["JWT_KEY"],
          message: "JWT_KEY must be at least 32 characters in production",
        });
      }
      if (!data.EMAIL_USER) {
        ctx.addIssue({
          code: "custom",
          path: ["EMAIL_USER"],
          message: "EMAIL_USER is required in production",
        });
      }
      if (!data.GMAIL_APP_PASSWORD) {
        ctx.addIssue({
          code: "custom",
          path: ["GMAIL_APP_PASSWORD"],
          message: "GMAIL_APP_PASSWORD is required in production",
        });
      }
      if (payhereEnabled && !data.PUBLIC_API_URL.startsWith("https://")) {
        ctx.addIssue({
          code: "custom",
          path: ["PUBLIC_API_URL"],
          message: "PUBLIC_API_URL must start with https:// in production when PayHere is enabled",
        });
      }
    }
  });

const parsed = envSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV || undefined,
  PORT: process.env.PORT || undefined,
  MONGO_URL: process.env.MONGO_URL,
  JWT_KEY: process.env.JWT_KEY,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || undefined,
  CORS_ORIGINS: process.env.CORS_ORIGINS || undefined,
  TRUST_PROXY:
    process.env.TRUST_PROXY !== undefined && process.env.TRUST_PROXY !== ""
      ? process.env.TRUST_PROXY
      : undefined,
  EMAIL_USER: process.env.EMAIL_USER || undefined,
  GMAIL_APP_PASSWORD: process.env.GMAIL_APP_PASSWORD || undefined,
  OTP_SECRET: process.env.OTP_SECRET || undefined,
  FRONTEND_URL: process.env.FRONTEND_URL,
  PUBLIC_API_URL: process.env.PUBLIC_API_URL,
  PAYHERE_MERCHANT_ID: process.env.PAYHERE_MERCHANT_ID,
  PAYHERE_MERCHANT_SECRET: process.env.PAYHERE_MERCHANT_SECRET,
  PAYHERE_SANDBOX: process.env.PAYHERE_SANDBOX,
  PAYMENT_WINDOW_MINUTES: process.env.PAYMENT_WINDOW_MINUTES,
  SHOP_NAME: process.env.SHOP_NAME,
  ADMIN_NOTIFY_EMAIL: process.env.ADMIN_NOTIFY_EMAIL,
});

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
  console.error(`Invalid environment configuration:\n${details}`);
  process.exit(1);
}

const corsOrigins = Object.freeze(
  parsed.data.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

const defaultFrontendUrl = (corsOrigins[0] || "http://localhost:5173").replace(/\/+$/, "");
const payhereMerchantId = parsed.data.PAYHERE_MERCHANT_ID || "";
const payhereMerchantSecret = parsed.data.PAYHERE_MERCHANT_SECRET || "";
const publicApiUrl = parsed.data.PUBLIC_API_URL || "";

const payhereRequiredMap = [
  ["PAYHERE_MERCHANT_ID", Boolean(payhereMerchantId)],
  ["PAYHERE_MERCHANT_SECRET", Boolean(payhereMerchantSecret)],
  ["PUBLIC_API_URL", Boolean(publicApiUrl)],
];
const presentCount = payhereRequiredMap.filter(([, present]) => present).length;
if (presentCount > 0 && presentCount < payhereRequiredMap.length) {
  const missingNames = payhereRequiredMap
    .filter(([, present]) => !present)
    .map(([name]) => name);
  console.warn(
    `PayHere is partially configured and will remain disabled; missing: ${missingNames.join(", ")}`
  );
}

const payhereEnabled = presentCount === payhereRequiredMap.length;
const payhereSandbox = parsed.data.PAYHERE_SANDBOX;

if (parsed.data.NODE_ENV === "production" && payhereSandbox) {
  console.warn("PayHere is configured in sandbox mode in production");
}

const payhereConfig = Object.freeze({
  enabled: payhereEnabled,
  merchantId: payhereMerchantId,
  merchantSecret: payhereMerchantSecret,
  sandbox: payhereSandbox,
  actionUrl: payhereSandbox ? PAYHERE_SANDBOX_URL : PAYHERE_LIVE_URL,
});

export const env = Object.freeze({
  NODE_ENV: parsed.data.NODE_ENV,
  PORT: parsed.data.PORT,
  MONGO_URL: parsed.data.MONGO_URL,
  JWT_KEY: parsed.data.JWT_KEY,
  JWT_EXPIRES_IN: parsed.data.JWT_EXPIRES_IN,
  CORS_ORIGINS: corsOrigins,
  TRUST_PROXY: parsed.data.TRUST_PROXY,
  EMAIL_USER: parsed.data.EMAIL_USER,
  GMAIL_APP_PASSWORD: parsed.data.GMAIL_APP_PASSWORD,
  OTP_SECRET: parsed.data.OTP_SECRET || parsed.data.JWT_KEY,
  FRONTEND_URL: parsed.data.FRONTEND_URL || defaultFrontendUrl,
  PUBLIC_API_URL: publicApiUrl,
  PAYHERE: payhereConfig,
  PAYMENT_WINDOW_MINUTES: parsed.data.PAYMENT_WINDOW_MINUTES,
  SHOP_NAME: parsed.data.SHOP_NAME,
  ADMIN_NOTIFY_EMAIL: parsed.data.ADMIN_NOTIFY_EMAIL || "",
});

const SEED_PASSWORD_DENY_LIST = new Set([
  "changeme123!",
  "password",
  "password123",
  "admin123",
  "admin",
]);

const seedEnvSchema = z
  .object({
    SEED_ADMIN_EMAIL: z
      .string({ error: "SEED_ADMIN_EMAIL is required" })
      .trim()
      .min(1, "SEED_ADMIN_EMAIL is required")
      .toLowerCase()
      .pipe(z.email("SEED_ADMIN_EMAIL must be a valid email address")),
    SEED_ADMIN_PASSWORD: z
      .string({ error: "SEED_ADMIN_PASSWORD is required" })
      .min(10, "SEED_ADMIN_PASSWORD must be at least 10 characters")
      .max(72, "SEED_ADMIN_PASSWORD must be at most 72 characters"),
  })
  .superRefine((data, ctx) => {
    const normalizedPassword = data.SEED_ADMIN_PASSWORD.trim().toLowerCase();
    if (SEED_PASSWORD_DENY_LIST.has(normalizedPassword)) {
      ctx.addIssue({
        code: "custom",
        path: ["SEED_ADMIN_PASSWORD"],
        message: "SEED_ADMIN_PASSWORD is too weak or uses a disallowed default value",
      });
    }

    const emailLocalPart = data.SEED_ADMIN_EMAIL.split("@")[0]?.toLowerCase();
    if (emailLocalPart && normalizedPassword === emailLocalPart) {
      ctx.addIssue({
        code: "custom",
        path: ["SEED_ADMIN_PASSWORD"],
        message: "SEED_ADMIN_PASSWORD must not match the email local part",
      });
    }
  });

export function getSeedEnv() {
  const seedParsed = seedEnvSchema.safeParse({
    SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL || undefined,
    SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD || undefined,
  });

  if (!seedParsed.success) {
    const details = seedParsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "seed"}: ${issue.message}`)
      .join("\n");
    console.error(`Invalid seed environment configuration:\n${details}`);
    process.exit(1);
  }

  return Object.freeze(seedParsed.data);
}
