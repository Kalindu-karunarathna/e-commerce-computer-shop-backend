import Product from "../models/product.js";
import Category from "../models/category.js";
import Brand from "../models/brand.js";
import Cart from "../models/cart.js";
import Wishlist from "../models/wishlist.js";
import { isAdmin } from "../middleware/auth.js";
import { HttpError } from "../utils/httpError.js";
import { escapeRegex } from "../utils/slug.js";
import {
  findTaxonomyByName,
  runCatalogQuery,
  runManageQuery,
  withDerived,
} from "../services/catalogQuery.js";

const MAX_SEARCH_QUERY_LENGTH = 100;
const SEARCH_RESULT_LIMIT = 50;

/**
 * Resolves a category/brand name to its canonical name.
 * `allowInactiveName` lets an unchanged value through even if it became inactive.
 */
async function resolveTaxonomyName(Model, label, name, allowInactiveName) {
  const doc = await findTaxonomyByName(Model, name);
  if (!doc) throw new HttpError(400, `${label} "${name}" does not exist`);
  const unchanged = allowInactiveName && doc.name.toLowerCase() === allowInactiveName.toLowerCase();
  if (!doc.isActive && !unchanged) {
    throw new HttpError(400, `${label} "${doc.name}" is inactive`);
  }
  return doc.name;
}

export async function createProduct(req, res) {
  const data = { ...req.body };
  data.category = await resolveTaxonomyName(Category, "category", data.category);
  data.brand = await resolveTaxonomyName(Brand, "brand", data.brand);

  const product = new Product(data);
  await product.save();
  res.status(201).json({
    message: "product save successfully.",
  });
}

// Public catalog: paginated, filtered, only available products (for everyone, admins included).
export async function getAllProducts(req, res) {
  res.json(await runCatalogQuery(req.validatedQuery));
}

// Admin product table: all products with filters and a summary.
export async function getManagedProducts(req, res) {
  res.json(await runManageQuery(req.validatedQuery));
}

export async function deleteProduct(req, res) {
  const { productId } = req.params;
  const result = await Product.deleteOne({ productId });

  if (result.deletedCount === 0) {
    throw new HttpError(404, "product not found");
  }

  await Promise.all([
    Cart.updateMany({}, { $pull: { items: { productId } } }),
    Wishlist.updateMany({}, { $pull: { items: { productId } } }),
  ]);

  res.json({
    message: "product deleted successfully",
  });
}

export async function updateProduct(req, res) {
  const { productId } = req.params;
  const update = { ...req.body };

  if (update.category !== undefined || update.brand !== undefined) {
    const existing = await Product.findOne({ productId }).select("category brand").lean();
    if (!existing) throw new HttpError(404, "product not found");

    if (update.category !== undefined) {
      update.category = await resolveTaxonomyName(Category, "category", update.category, existing.category);
    }
    if (update.brand !== undefined) {
      update.brand = await resolveTaxonomyName(Brand, "brand", update.brand, existing.brand);
    }
  }

  const result = await Product.updateOne({ productId }, { $set: update }, { runValidators: true });

  if (result.matchedCount === 0) {
    throw new HttpError(404, "product not found");
  }

  res.json({
    message: "product update successfully",
  });
}

export async function getProductById(req, res) {
  const { productId } = req.params;
  const product = await Product.findOne({ productId });

  if (!product || (!product.isAvailable && !isAdmin(req))) {
    throw new HttpError(404, "product not found");
  }

  res.json(withDerived(product.toJSON()));
}

// Deprecated alias kept for old clients: the frontend must use GET /api/products?q=
export async function searchProducts(req, res) {
  const rawQuery = typeof req.params.query === "string" ? req.params.query.trim() : "";

  if (!rawQuery || rawQuery.length > MAX_SEARCH_QUERY_LENGTH) {
    throw new HttpError(
      400,
      `search query must be between 1 and ${MAX_SEARCH_QUERY_LENGTH} characters`
    );
  }

  const escapedQuery = escapeRegex(rawQuery);

  const products = await Product.find({
    $or: [
      { name: { $regex: escapedQuery, $options: "i" } },
      { altNames: { $elemMatch: { $regex: escapedQuery, $options: "i" } } },
    ],
    isAvailable: true,
  })
    .limit(SEARCH_RESULT_LIMIT)
    .lean();

  res.json(products.map(withDerived));
}
