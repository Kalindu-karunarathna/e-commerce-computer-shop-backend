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
import { validate } from "../middleware/validate.js";
import {
  productCreateSchema,
  productUpdateSchema,
} from "../validators/productValidators.js";

const productRouter = express.Router();

productRouter.get("/", getAllProducts);
productRouter.get("/search/:query", searchProducts);
productRouter.get("/:productId", getProductById);
productRouter.post("/", requireAdmin, validate(productCreateSchema), createProduct);
productRouter.put("/:productId", requireAdmin, validate(productUpdateSchema), updateProduct);
productRouter.delete("/:productId", requireAdmin, deleteProduct);

export default productRouter;
