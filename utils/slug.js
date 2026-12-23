import { HttpError } from "./httpError.js";

export const MAX_SLUG_LENGTH = 60;

export function slugify(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");
}

// Same as slugify but rejects names that produce an empty slug (e.g. only symbols).
export function requireSlug(value) {
  const slug = slugify(value);
  if (!slug) {
    throw new HttpError(400, "name must contain letters or digits", [
      { field: "name", message: "name must contain letters or digits" },
    ]);
  }
  return slug;
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
