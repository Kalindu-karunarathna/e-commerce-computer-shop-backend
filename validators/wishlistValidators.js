import { z } from "zod";

export const wishlistProductParamSchema = {
  params: z.object({
    productId: z
      .string({ error: "productId is required" })
      .trim()
      .min(1, "productId is required")
      .max(50, "productId must be at most 50 characters"),
  }),
};
