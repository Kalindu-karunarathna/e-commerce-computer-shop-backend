import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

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
  })
  .superRefine((data, ctx) => {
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
    }
  });

const parsed = envSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV || undefined,
  PORT: process.env.PORT || undefined,
  MONGO_URL: process.env.MONGO_URL,
  JWT_KEY: process.env.JWT_KEY,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || undefined,
  CORS_ORIGINS: process.env.CORS_ORIGINS || undefined,
  TRUST_PROXY: process.env.TRUST_PROXY !== undefined && process.env.TRUST_PROXY !== "" ? process.env.TRUST_PROXY : undefined,
  EMAIL_USER: process.env.EMAIL_USER || undefined,
  GMAIL_APP_PASSWORD: process.env.GMAIL_APP_PASSWORD || undefined,
  OTP_SECRET: process.env.OTP_SECRET || undefined,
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
