import express from "express";
import {
  listCategories,
  listManagedCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryControllers.js";
import { requireAdmin } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  idParamSchema,
} from "../validators/catalogValidators.js";

const categoryRouter = express.Router();

categoryRouter.get("/", listCategories);
categoryRouter.get("/manage", requireAdmin, listManagedCategories);
categoryRouter.post("/", requireAdmin, validate(categoryCreateSchema), createCategory);
categoryRouter.put("/:id", requireAdmin, validate(categoryUpdateSchema), updateCategory);
categoryRouter.delete("/:id", requireAdmin, validate(idParamSchema), deleteCategory);

export default categoryRouter;
