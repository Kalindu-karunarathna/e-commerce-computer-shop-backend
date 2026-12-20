import express from "express";
import {
  createProduct,
  getAllProducts,
  deleteProduct,
  updateProduct,
  getProductById,
  searchProducts,
} from "../controllers/productControllers.js";
import { requireAdmin } from "../middleware/auth.js";

const productRouter = express.Router();

productRouter.get("/", getAllProducts);
productRouter.get("/search/:query", searchProducts);
productRouter.get("/:productId", getProductById);
productRouter.post("/", requireAdmin, createProduct);
productRouter.put("/:productId", requireAdmin, updateProduct);
productRouter.delete("/:productId", requireAdmin, deleteProduct);

export default productRouter;
