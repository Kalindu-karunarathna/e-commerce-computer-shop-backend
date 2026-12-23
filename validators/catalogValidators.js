import { z } from "zod";
import {
  CATALOG_PAGE,
  CATALOG_SORTS,
  MANAGE_PAGE,
  MANAGE_SORTS,
  MAX_FILTER_LIST,
} from "../constants/catalog.js";

const emptyToUndefined = (value) => (value === "" ? undefined : value);

const objectIdParam = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, "invalid id"),
});
export { objectIdParam };

const queryBoolean = z.preprocess(
  emptyToUndefined,
  z
    .enum(["true", "1", "false", "0"], { error: "must be true or false" })
    .transform((v) => v === "true" || v === "1")
    .optional()
);

const queryNumber = (label) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${label} must be a number` })
      .finite(`${label} must be a number`)
      .min(0, `${label} must be >= 0`)
      .optional()
  );

const queryPage = z.preprocess(
  emptyToUndefined,
  z.coerce.number().int("page must be an integer").min(1, "page must be >= 1").max(100000).default(1)
);

const queryLimit = ({ defaultLimit, maxLimit }) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .int("limit must be an integer")
      .min(1, "limit must be >= 1")
      .max(maxLimit, `limit must be <= ${maxLimit}`)
      .default(defaultLimit)
  );

const queryText = z.preprocess(
  emptyToUndefined,
  z.string().trim().max(100, "q must be at most 100 characters").optional()
);

const csvList = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .transform((value) => [
      ...new Set(
        value
          .split(",")
          .map((part) => part.trim().toLowerCase())
          .filter(Boolean)
      ),
    ])
    .pipe(
      z
        .array(z.string().max(100))
        .max(MAX_FILTER_LIST, `at most ${MAX_FILTER_LIST} values are allowed`)
    )
    .optional()
);

const singleSlug = z.preprocess(
  emptyToUndefined,
  z.string().trim().toLowerCase().max(100).optional()
);

export const catalogQuerySchema = {
  query: z
    .object({
      page: queryPage,
      limit: queryLimit(CATALOG_PAGE),
      q: queryText,
      category: csvList,
      brand: csvList,
      minPrice: queryNumber("minPrice"),
      maxPrice: queryNumber("maxPrice"),
      inStock: queryBoolean,
      onSale: queryBoolean,
      exclude: z.preprocess(emptyToUndefined, z.string().trim().max(50).optional()),
      sort: z.preprocess(emptyToUndefined, z.enum(CATALOG_SORTS).default("newest")),
    })
    .refine(
      (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
      { path: ["minPrice"], message: "minPrice must be <= maxPrice" }
    ),
};

export const manageQuerySchema = {
  query: z.object({
    page: queryPage,
    limit: queryLimit(MANAGE_PAGE),
    q: queryText,
    category: singleSlug,
    brand: singleSlug,
    availability: z.preprocess(
      emptyToUndefined,
      z.enum(["all", "available", "unavailable"]).default("all")
    ),
    stock: z.preprocess(emptyToUndefined, z.enum(["all", "low", "out"]).default("all")),
    sort: z.preprocess(emptyToUndefined, z.enum(MANAGE_SORTS).default("newest")),
  }),
};

const urlOrEmpty = (label) =>
  z
    .string()
    .trim()
    .max(500, `${label} must be at most 500 characters`)
    .refine(
      (value) => {
        if (value === "") return true;
        try {
          const url = new URL(value);
          return url.protocol === "http:" || url.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: `${label} must be an http(s) URL` }
    );

const nameField = z
  .string({ error: "name is required" })
  .trim()
  .min(1, "name is required")
  .max(60, "name must be at most 60 characters");

export const categoryCreateSchema = {
  body: z.object({
    name: nameField,
    description: z.string().trim().max(300, "description must be at most 300 characters").optional(),
    image: urlOrEmpty("image").optional(),
    sortOrder: z.coerce.number().int("sortOrder must be an integer").min(-100000).max(100000).optional(),
    isActive: z.boolean().optional(),
  }),
};

export const categoryUpdateSchema = {
  params: objectIdParam,
  body: categoryCreateSchema.body.partial(),
};

export const brandCreateSchema = {
  body: z.object({
    name: nameField,
    logo: urlOrEmpty("logo").optional(),
    isActive: z.boolean().optional(),
  }),
};

export const brandUpdateSchema = {
  params: objectIdParam,
  body: brandCreateSchema.body.partial(),
};

export const idParamSchema = { params: objectIdParam };
