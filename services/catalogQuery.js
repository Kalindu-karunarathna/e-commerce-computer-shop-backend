import Product from "../models/product.js";
import Category from "../models/category.js";
import Brand from "../models/brand.js";
import { LOW_STOCK_THRESHOLD, SORT_SPECS } from "../constants/catalog.js";
import { escapeRegex } from "../utils/slug.js";

const CI = { locale: "en", strength: 2 };

/** Adds the derived (not stored) fields to a plain product object. */
export function withDerived(product) {
  const { labelPrice, price } = product;
  const discountPercent =
    labelPrice > price ? Math.round(((labelPrice - price) / labelPrice) * 100) : 0;
  return { ...product, discountPercent, inStock: product.stock > 0 };
}

async function namesForSlugs(Model, slugs) {
  if (!slugs) return undefined; // filter not requested
  if (slugs.length === 0) return [];
  const docs = await Model.find({ slug: { $in: slugs } }).select("name").lean();
  return docs.map((doc) => doc.name);
}

function textMatch(q) {
  const rx = new RegExp(escapeRegex(q), "i");
  return [
    { name: rx },
    { altNames: rx },
    { brand: rx },
    { category: rx },
    { productId: rx },
  ];
}

function totalPagesFor(total, limit) {
  return Math.ceil(total / limit);
}

function sortStage(sort) {
  // `_id` is the stable tiebreaker so pages never overlap or skip rows.
  return { $sort: { ...SORT_SPECS[sort], _id: 1 } };
}

function pageStages({ page, limit }) {
  return [{ $skip: (page - 1) * limit }, { $limit: limit }];
}

// ---------------------------------------------------------------- public catalog

function buildCatalogMatch(filters, names, { includePrice }) {
  // TODO(Step 3): stock handling belongs to the cart/checkout step.
  const match = { isAvailable: true };

  if (names.categories) match.category = { $in: names.categories };
  if (names.brands) match.brand = { $in: names.brands };
  if (filters.q) match.$or = textMatch(filters.q);
  if (filters.inStock) match.stock = { $gt: 0 };
  if (filters.onSale) match.$expr = { $gt: ["$labelPrice", "$price"] };
  if (filters.exclude) match.productId = { $ne: filters.exclude };

  if (includePrice && (filters.minPrice !== undefined || filters.maxPrice !== undefined)) {
    match.price = {};
    if (filters.minPrice !== undefined) match.price.$gte = filters.minPrice;
    if (filters.maxPrice !== undefined) match.price.$lte = filters.maxPrice;
  }
  return match;
}

export async function runCatalogQuery(filters) {
  const [categories, brands] = await Promise.all([
    namesForSlugs(Category, filters.category),
    namesForSlugs(Brand, filters.brand),
  ]);
  const names = { categories, brands };

  const match = buildCatalogMatch(filters, names, { includePrice: true });
  const matchNoPrice = buildCatalogMatch(filters, names, { includePrice: false });

  const itemStages = [];
  if (filters.sort === "discount_desc") {
    itemStages.push({
      $addFields: {
        discountRatio: {
          $cond: [
            { $gt: ["$labelPrice", "$price"] },
            { $divide: [{ $subtract: ["$labelPrice", "$price"] }, "$labelPrice"] },
            0,
          ],
        },
      },
    });
  }
  itemStages.push(
    filters.sort === "discount_desc"
      ? { $sort: { discountRatio: -1, _id: 1 } }
      : sortStage(filters.sort),
    ...pageStages(filters),
    { $project: { discountRatio: 0, __v: 0 } }
  );

  const [facet, bounds] = await Promise.all([
    Product.aggregate([
      { $match: match },
      { $facet: { items: itemStages, total: [{ $count: "count" }] } },
    ]),
    Product.aggregate([
      { $match: matchNoPrice },
      { $group: { _id: null, min: { $min: "$price" }, max: { $max: "$price" } } },
    ]),
  ]);

  const total = facet[0]?.total[0]?.count ?? 0;
  // TODO(Step 6): add avgRating / reviewCount to catalog items and an avgRating sort.
  return {
    items: (facet[0]?.items ?? []).map(withDerived),
    page: filters.page,
    limit: filters.limit,
    total,
    totalPages: totalPagesFor(total, filters.limit),
    priceBounds: bounds[0] ? { min: bounds[0].min, max: bounds[0].max } : null,
  };
}

// ---------------------------------------------------------------- admin list

function buildManageMatch(filters, categoryNames, brandNames) {
  const match = {};
  if (filters.availability === "available") match.isAvailable = true;
  if (filters.availability === "unavailable") match.isAvailable = false;
  if (filters.stock === "low") match.stock = { $gte: 1, $lte: LOW_STOCK_THRESHOLD };
  if (filters.stock === "out") match.stock = { $lte: 0 };
  if (categoryNames) match.category = { $in: categoryNames };
  if (brandNames) match.brand = { $in: brandNames };
  if (filters.q) match.$or = textMatch(filters.q);
  return match;
}

export async function runManageQuery(filters) {
  const [categoryNames, brandNames] = await Promise.all([
    namesForSlugs(Category, filters.category ? [filters.category] : undefined),
    namesForSlugs(Brand, filters.brand ? [filters.brand] : undefined),
  ]);
  const match = buildManageMatch(filters, categoryNames, brandNames);

  const [facet, summaryRows] = await Promise.all([
    Product.aggregate([
      { $match: match },
      {
        $facet: {
          items: [sortStage(filters.sort), ...pageStages(filters), { $project: { __v: 0 } }],
          total: [{ $count: "count" }],
        },
      },
    ]),
    Product.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          unavailable: { $sum: { $cond: [{ $eq: ["$isAvailable", false] }, 1, 0] } },
          lowStock: {
            $sum: {
              $cond: [
                { $and: [{ $gte: ["$stock", 1] }, { $lte: ["$stock", LOW_STOCK_THRESHOLD] }] },
                1,
                0,
              ],
            },
          },
          outOfStock: { $sum: { $cond: [{ $lte: ["$stock", 0] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const total = facet[0]?.total[0]?.count ?? 0;
  const s = summaryRows[0];
  return {
    items: (facet[0]?.items ?? []).map(withDerived),
    page: filters.page,
    limit: filters.limit,
    total,
    totalPages: totalPagesFor(total, filters.limit),
    summary: {
      total: s?.total ?? 0,
      unavailable: s?.unavailable ?? 0,
      lowStock: s?.lowStock ?? 0,
      outOfStock: s?.outOfStock ?? 0,
    },
  };
}

// ---------------------------------------------------------------- taxonomy lookups for writes

/** Finds a Category/Brand by name, case-insensitively. Returns the document or null. */
export function findTaxonomyByName(Model, name) {
  return Model.findOne({ name }).collation(CI);
}
