import { z } from "zod";
import { ORDER_STATUSES } from "../constants/orderStatus.js";

export const orderCreateSchema = {
  body: z.object({
    name: z.preprocess(
      (val) => (val === "" || val === null ? undefined : val),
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
    items: z
      .array(
        z.object({
          productId: z
            .string({ error: "productId is required" })
            .trim()
            .min(1, "productId is required"),
          quantity: z
            .number({ error: "quantity must be an integer" })
            .int("quantity must be an integer")
            .min(1, "quantity must be at least 1")
            .max(100, "quantity must be at most 100"),
        })
      )
      .min(1, "order must contain at least 1 item")
      .max(50, "order can contain at most 50 items"),
  }),
};

export const orderStatusUpdateSchema = {
  body: z.object({
    status: z.enum(ORDER_STATUSES, {
      error: `status must be one of: ${ORDER_STATUSES.join(", ")}`,
    }),
    notes: z.string().trim().max(500, "notes must be at most 500 characters").optional(),
  }),
};
