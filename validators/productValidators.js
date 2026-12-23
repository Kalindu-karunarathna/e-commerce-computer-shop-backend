import { z } from "zod";

const nonEmptyString = (field, max) =>
  z
    .string({ error: `${field} is required` })
    .trim()
    .min(1, `${field} is required`)
    .max(max, `${field} must be at most ${max} characters`);

const specsField = z
  .array(
    z.object({
      key: nonEmptyString("spec key", 50),
      value: nonEmptyString("spec value", 200),
    })
  )
  .max(30, "at most 30 specs are allowed");

const imagesField = z
  .array(z.string().trim().min(1, "image URL cannot be empty"))
  .min(1, "at least 1 image is required")
  .max(10, "at most 10 images are allowed");

export const productCreateSchema = {
  body: z.object({
    productId: nonEmptyString("productId", 50),
    name: nonEmptyString("name", 200),
    altNames: z.array(z.string().trim().min(1)).default([]),
    description: nonEmptyString("description", 5000),
    price: z.coerce.number().finite().min(0, "price must be >= 0"),
    labelPrice: z.coerce.number().finite().min(0, "labelPrice must be >= 0"),
    images: imagesField,
    category: nonEmptyString("category", 100),
    model: z.string().trim().min(1).max(100).default("standard"),
    brand: z.string().trim().min(1).max(100).default("Generic"),
    stock: z.coerce.number().int("stock must be an integer").min(0, "stock must be >= 0").default(0),
    isAvailable: z.boolean().default(true),
    specs: specsField.default([]),
  }),
};

export const productUpdateSchema = {
  body: z.object({
    name: nonEmptyString("name", 200).optional(),
    altNames: z.array(z.string().trim().min(1)).optional(),
    description: nonEmptyString("description", 5000).optional(),
    price: z.coerce.number().finite().min(0, "price must be >= 0").optional(),
    labelPrice: z.coerce.number().finite().min(0, "labelPrice must be >= 0").optional(),
    images: imagesField.optional(),
    category: nonEmptyString("category", 100).optional(),
    model: z.string().trim().min(1).max(100).optional(),
    brand: z.string().trim().min(1).max(100).optional(),
    stock: z.coerce.number().int("stock must be an integer").min(0, "stock must be >= 0").optional(),
    isAvailable: z.boolean().optional(),
    specs: specsField.optional(),
  }),
};
