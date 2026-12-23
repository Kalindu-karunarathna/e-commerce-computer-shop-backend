import express from "express";
import {
  createProduct,
  getAllProducts,
  getManagedProducts,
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
import { catalogQuerySchema, manageQuerySchema } from "../validators/catalogValidators.js";

const productRouter = express.Router();

// Literal routes first, `/:productId` last.
productRouter.get("/", validate(catalogQuerySchema), getAllProducts);
productRouter.get("/manage", requireAdmin, validate(manageQuerySchema), getManagedProducts);
productRouter.get("/search/:query", searchProducts);
productRouter.get("/:productId", getProductById);
productRouter.post("/", requireAdmin, validate(productCreateSchema), createProduct);
productRouter.put("/:productId", requireAdmin, validate(productUpdateSchema), updateProduct);
productRouter.delete("/:productId", requireAdmin, deleteProduct);

export default productRouter;
