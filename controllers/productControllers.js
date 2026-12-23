import Product from "../models/product.js";
import { isAdmin } from "../middleware/auth.js";
import { HttpError } from "../utils/httpError.js";

const MAX_SEARCH_QUERY_LENGTH = 100;
const SEARCH_RESULT_LIMIT = 50;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function createProduct(req, res) {
  const product = new Product(req.body);
  await product.save();
  res.status(201).json({
    message: "product save successfully.",
  });
}

// TODO(Step 2): Add pagination, category/brand/price filters, and sorting
// TODO(Step 6): Include aggregated product rating summary from reviews
export async function getAllProducts(req, res) {
  const filter = isAdmin(req) ? {} : { isAvailable: true };
  const products = await Product.find(filter);
  res.json(products);
}

export async function deleteProduct(req, res) {
  const { productId } = req.params;
  const result = await Product.deleteOne({ productId });

  if (result.deletedCount === 0) {
    throw new HttpError(404, "product not found");
  }

  res.json({
    message: "product deleted successfully",
  });
}

export async function updateProduct(req, res) {
  const { productId } = req.params;
  const result = await Product.updateOne(
    { productId },
    { $set: req.body },
    { runValidators: true }
  );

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

  res.json(product);
}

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
  }).limit(SEARCH_RESULT_LIMIT);

  res.json(products);
}
