import { z } from "zod";

const nonEmptyString = (field, max) =>
  z
    .string({ error: `${field} is required` })
    .trim()
    .min(1, `${field} is required`)
    .max(max, `${field} must be at most ${max} characters`);

export const productCreateSchema = {
  body: z.object({
    productId: nonEmptyString("productId", 50),
    name: nonEmptyString("name", 200),
    altNames: z.array(z.string().trim().min(1)).default([]),
    description: nonEmptyString("description", 5000),
    price: z.coerce.number().finite().min(0, "price must be >= 0"),
    labelPrice: z.coerce.number().finite().min(0, "labelPrice must be >= 0"),
    images: z
      .array(z.string().trim().min(1, "image URL cannot be empty"))
      .min(1, "at least 1 image is required")
      .max(10, "at most 10 images are allowed"),
    category: nonEmptyString("category", 100),
    model: z.string().trim().min(1).max(100).default("standard"),
    brand: z.string().trim().min(1).max(100).default("generic"),
    stock: z.coerce.number().int("stock must be an integer").min(0, "stock must be >= 0").default(0),
    isAvailable: z.boolean().default(true),
  }),
};

export const productUpdateSchema = {
  body: z.object({
    name: nonEmptyString("name", 200).optional(),
    altNames: z.array(z.string().trim().min(1)).optional(),
    description: nonEmptyString("description", 5000).optional(),
    price: z.coerce.number().finite().min(0, "price must be >= 0").optional(),
    labelPrice: z.coerce.number().finite().min(0, "labelPrice must be >= 0").optional(),
    images: z
      .array(z.string().trim().min(1, "image URL cannot be empty"))
      .min(1, "at least 1 image is required")
      .max(10, "at most 10 images are allowed")
      .optional(),
    category: nonEmptyString("category", 100).optional(),
    model: z.string().trim().min(1).max(100).optional(),
    brand: z.string().trim().min(1).max(100).optional(),
    stock: z.coerce.number().int("stock must be an integer").min(0, "stock must be >= 0").optional(),
    isAvailable: z.boolean().optional(),
  }),
};
