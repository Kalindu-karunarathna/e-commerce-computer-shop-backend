import { z } from "zod";
import { MAX_CART_LINES, MAX_CART_LINE_QTY } from "../models/cart.js";

const productIdField = z
  .string({ error: "productId is required" })
  .trim()
  .min(1, "productId is required")
  .max(50, "productId must be at most 50 characters");

const quantityField = z
  .number({ error: "quantity must be an integer" })
  .int("quantity must be an integer")
  .min(1, "quantity must be at least 1")
  .max(MAX_CART_LINE_QTY, `quantity must be at most ${MAX_CART_LINE_QTY}`);

export const cartAddItemSchema = {
  body: z.object({
    productId: productIdField,
    quantity: quantityField.default(1),
  }),
};

export const cartSetItemSchema = {
  params: z.object({
    productId: productIdField,
  }),
  body: z.object({
    quantity: quantityField,
  }),
};

export const cartRemoveItemSchema = {
  params: z.object({
    productId: productIdField,
  }),
};

export const cartMergeSchema = {
  body: z.object({
    items: z
      .array(
        z.object({
          productId: productIdField,
          quantity: quantityField,
        })
      )
      .max(MAX_CART_LINES, `at most ${MAX_CART_LINES} items can be merged`),
  }),
};
