import Brand from "../models/brand.js";
import { PROTECTED_BRAND } from "../constants/catalog.js";
import { createTaxonomyControllers } from "../services/taxonomy.js";

const controllers = createTaxonomyControllers({
  Model: Brand,
  label: "brand",
  productField: "brand",
  protectedName: PROTECTED_BRAND,
  writableFields: ["logo", "isActive"],
  listSort: { name: 1 },
});

export const listBrands = controllers.list;
export const listManagedBrands = controllers.listManage;
export const createBrand = controllers.create;
export const updateBrand = controllers.update;
export const deleteBrand = controllers.remove;
