import Category from "../models/category.js";
import { PROTECTED_CATEGORY } from "../constants/catalog.js";
import { createTaxonomyControllers } from "../services/taxonomy.js";

const controllers = createTaxonomyControllers({
  Model: Category,
  label: "category",
  productField: "category",
  protectedName: PROTECTED_CATEGORY,
  writableFields: ["description", "image", "sortOrder", "isActive"],
  listSort: { sortOrder: 1, name: 1 },
});

export const listCategories = controllers.list;
export const listManagedCategories = controllers.listManage;
export const createCategory = controllers.create;
export const updateCategory = controllers.update;
export const deleteCategory = controllers.remove;
