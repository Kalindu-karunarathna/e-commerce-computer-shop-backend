import Product from "../models/product.js";
import { isAdmin } from "../middleware/auth.js";
import { HttpError } from "../utils/httpError.js";

export async function createProduct(req, res) {
  const product = new Product(req.body);
  await product.save();
  res.status(201).json({
    message: "product save successfully.",
  });
}

export async function getAllProducts(req, res) {
  const filter = isAdmin(req) ? {} : { isAvailable: true };
  const products = await Product.find(filter);
  res.json(products);
}

export async function deleteProduct(req, res) {
  const { productId } = req.params;
  await Product.deleteOne({ productId });
  res.json({
    message: "product deleted successfully",
  });
}

export async function updateProduct(req, res) {
  const { productId } = req.params;
  await Product.updateOne({ productId }, { $set: req.body });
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
  const query = req.params.query;
  const products = await Product.find({
    $or: [
      { name: { $regex: query, $options: "i" } },
      { altNames: { $elemMatch: { $regex: query, $options: "i" } } },
    ],
    isAvailable: true,
  });
  res.json(products);
}
