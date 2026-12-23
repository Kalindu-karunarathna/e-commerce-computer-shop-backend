import { z } from "zod";

const emailField = z
  .string({ error: "email is required" })
  .trim()
  .toLowerCase()
  .max(254, "email must be at most 254 characters")
  .pipe(z.email("invalid email address"));

const passwordField = z
  .string({ error: "password is required" })
  .min(8, "password must be at least 8 characters")
  .max(72, "password must be at most 72 characters");

export const registerSchema = {
  body: z.object({
    email: emailField,
    password: passwordField,
    firstName: z
      .string({ error: "firstName is required" })
      .trim()
      .min(1, "firstName is required")
      .max(50, "firstName must be at most 50 characters"),
    lastName: z
      .string({ error: "lastName is required" })
      .trim()
      .min(1, "lastName is required")
      .max(50, "lastName must be at most 50 characters"),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z
      .string({ error: "email is required" })
      .trim()
      .toLowerCase()
      .min(1, "email is required"),
    password: z
      .string({ error: "password is required" })
      .min(1, "password is required"),
  }),
};

export const googleLoginSchema = {
  body: z.object({
    token: z
      .string({ error: "token is required" })
      .trim()
      .min(1, "token is required"),
  }),
};

export const sendOtpSchema = {
  body: z.object({
    email: emailField,
  }),
};

export const validateOtpSchema = {
  body: z.object({
    email: emailField,
    otp: z
      .string({ error: "otp is required" })
      .trim()
      .regex(/^\d{6}$/, "otp must be exactly 6 digits"),
    newPassword: z
      .string({ error: "newPassword is required" })
      .min(8, "newPassword must be at least 8 characters")
      .max(72, "newPassword must be at most 72 characters"),
  }),
};

export const toggleBlockSchema = {
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "invalid user id"),
  }),
  body: z.object({
    isBlocked: z.boolean({ error: "isBlocked must be a boolean" }),
  }),
};
