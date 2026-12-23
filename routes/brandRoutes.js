import express from "express";
import {
  listBrands,
  listManagedBrands,
  createBrand,
  updateBrand,
  deleteBrand,
} from "../controllers/brandControllers.js";
import { requireAdmin } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  brandCreateSchema,
  brandUpdateSchema,
  idParamSchema,
} from "../validators/catalogValidators.js";

const brandRouter = express.Router();

brandRouter.get("/", listBrands);
brandRouter.get("/manage", requireAdmin, listManagedBrands);
brandRouter.post("/", requireAdmin, validate(brandCreateSchema), createBrand);
brandRouter.put("/:id", requireAdmin, validate(brandUpdateSchema), updateBrand);
brandRouter.delete("/:id", requireAdmin, validate(idParamSchema), deleteBrand);

export default brandRouter;
