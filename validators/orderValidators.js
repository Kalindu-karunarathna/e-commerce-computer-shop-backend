import { z } from "zod";
import { ORDER_STATUSES } from "../constants/orderStatus.js";
import { PAYMENT_METHODS, PAYMENT_STATUSES } from "../constants/payment.js";

const emptyToUndefined = (val) => (val === "" || val === null ? undefined : val);

export const orderCreateSchema = {
  body: z.object({
    name: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).max(100).optional()
    ),
    phone: z
      .string({ error: "phone is required" })
      .trim()
      .min(7, "phone must be at least 7 characters")
      .max(20, "phone must be at most 20 characters")
      .regex(/^[0-9+\-\s]+$/, "phone may only contain digits, spaces, +, and -"),
    address: z
      .string({ error: "address is required" })
      .trim()
      .min(5, "address must be at least 5 characters")
      .max(300, "address must be at most 300 characters"),
    city: z
      .string({ error: "city is required" })
      .trim()
      .min(2, "city must be at least 2 characters")
      .max(60, "city must be at most 60 characters"),
    notes: z
      .string()
      .trim()
      .max(500, "notes must be at most 500 characters")
      .optional(),
    paymentMethod: z.enum(PAYMENT_METHODS, {
      error: `paymentMethod must be one of: ${PAYMENT_METHODS.join(", ")}`,
    }),
  }),
};

export const orderListQuerySchema = {
  query: z.object({
    page: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int("page must be an integer").min(1).max(100000).default(1)
    ),
    limit: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .int("limit must be an integer")
        .min(1, "limit must be >= 1")
        .max(50, "limit must be <= 50")
        .default(10)
    ),
    status: z.preprocess(emptyToUndefined, z.enum(ORDER_STATUSES).optional()),
  }),
};

export const orderManageQuerySchema = {
  query: z.object({
    page: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int("page must be an integer").min(1).max(100000).default(1)
    ),
    limit: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .int("limit must be an integer")
        .min(1, "limit must be >= 1")
        .max(100, "limit must be <= 100")
        .default(20)
    ),
    status: z.preprocess(emptyToUndefined, z.enum(ORDER_STATUSES).optional()),
    paymentStatus: z.preprocess(emptyToUndefined, z.enum(PAYMENT_STATUSES).optional()),
    paymentMethod: z.preprocess(emptyToUndefined, z.enum(PAYMENT_METHODS).optional()),
    q: z.preprocess(
      emptyToUndefined,
      z.string().trim().max(100, "q must be at most 100 characters").optional()
    ),
  }),
};

export const orderCancelSchema = {
  body: z.object({
    reason: z
      .string()
      .trim()
      .max(300, "reason must be at most 300 characters")
      .optional(),
  }),
};

export const orderStatusUpdateSchema = {
  body: z.object({
    status: z.enum(ORDER_STATUSES, {
      error: `status must be one of: ${ORDER_STATUSES.join(", ")}`,
    }),
    notes: z
      .string()
      .trim()
      .max(500, "notes must be at most 500 characters")
      .optional(),
  }),
};

export const orderPaymentUpdateSchema = {
  body: z.object({
    paymentStatus: z.enum(["paid", "refunded"], {
      error: "paymentStatus must be one of: paid, refunded",
    }),
    note: z
      .string({ error: "note is required" })
      .trim()
      .min(3, "note must be at least 3 characters")
      .max(300, "note must be at most 300 characters"),
  }),
};
