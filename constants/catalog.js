export const PROTECTED_CATEGORY = "Others";
export const PROTECTED_BRAND = "Generic";
export const LOW_STOCK_THRESHOLD = 5;

export const CATALOG_PAGE = Object.freeze({ defaultLimit: 12, maxLimit: 48 });
export const MANAGE_PAGE = Object.freeze({ defaultLimit: 20, maxLimit: 100 });
export const CONTACT_PAGE = Object.freeze({ defaultLimit: 20, maxLimit: 100 });
export const MAX_FILTER_LIST = 20;

export const CATALOG_SORTS = Object.freeze([
  "newest",
  "price_asc",
  "price_desc",
  "name_asc",
  "name_desc",
  "discount_desc",
]);

export const MANAGE_SORTS = Object.freeze([
  "newest",
  "name_asc",
  "name_desc",
  "price_asc",
  "price_desc",
  "stock_asc",
]);

// Mongo $sort specs. `_id` is always appended as a stable tiebreaker.
export const SORT_SPECS = Object.freeze({
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name_asc: { name: 1 },
  name_desc: { name: -1 },
  discount_desc: { discountPercent: -1 },
  stock_asc: { stock: 1 },
});

export const CONTACT_STATUSES = Object.freeze(["new", "read", "resolved"]);

export const CANONICAL_CATEGORIES = Object.freeze([
  { name: "Laptops", sortOrder: 1 },
  { name: "Desktops", sortOrder: 2 },
  { name: "Processors", sortOrder: 3 },
  { name: "Graphics Cards", sortOrder: 4 },
  { name: "Motherboards", sortOrder: 5 },
  { name: "Memory", sortOrder: 6 },
  { name: "Storage", sortOrder: 7 },
  { name: "Power Supplies", sortOrder: 8 },
  { name: "Cooling", sortOrder: 9 },
  { name: "Cases", sortOrder: 10 },
  { name: "Monitors", sortOrder: 11 },
  { name: "Peripherals", sortOrder: 12 },
  { name: "Accessories", sortOrder: 13 },
  { name: "Cables", sortOrder: 14 },
  { name: "Others", sortOrder: 99 },
]);

// Legacy admin-form strings (lowercase key) -> canonical category name.
export const LEGACY_CATEGORY_MAP = Object.freeze({
  cpu: "Processors",
  ram: "Memory",
  "storage devices": "Storage",
  "cooling solutions": "Cooling",
  "computer cases": "Cases",
  "mouse and keyboards": "Peripherals",
  computers: "Desktops",
});
