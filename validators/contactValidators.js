import { z } from "zod";
import { CONTACT_PAGE, CONTACT_STATUSES } from "../constants/catalog.js";
import { objectIdParam } from "./catalogValidators.js";

export const contactCreateSchema = {
  body: z.object({
    name: z
      .string({ error: "name is required" })
      .trim()
      .min(1, "name is required")
      .max(100, "name must be at most 100 characters"),
    email: z
      .string({ error: "email is required" })
      .trim()
      .toLowerCase()
      .max(254, "email must be at most 254 characters")
      .pipe(z.email("invalid email address")),
    subject: z.string().trim().max(150, "subject must be at most 150 characters").optional(),
    message: z
      .string({ error: "message is required" })
      .trim()
      .min(10, "message must be at least 10 characters")
      .max(2000, "message must be at most 2000 characters"),
    // Honeypot: real users never fill this in.
    website: z.string().optional(),
  }),
};

const emptyToUndefined = (value) => (value === "" ? undefined : value);

export const contactListSchema = {
  query: z.object({
    status: z.preprocess(emptyToUndefined, z.enum(["all", ...CONTACT_STATUSES]).default("all")),
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100000).default(1)),
    limit: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .int()
        .min(1, "limit must be >= 1")
        .max(CONTACT_PAGE.maxLimit, `limit must be <= ${CONTACT_PAGE.maxLimit}`)
        .default(CONTACT_PAGE.defaultLimit)
    ),
  }),
};

export const contactStatusSchema = {
  params: objectIdParam,
  body: z.object({
    status: z.enum(CONTACT_STATUSES, { error: `status must be one of: ${CONTACT_STATUSES.join(", ")}` }),
  }),
};

export const contactIdSchema = { params: objectIdParam };
