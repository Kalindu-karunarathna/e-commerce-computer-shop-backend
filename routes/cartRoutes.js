import express from "express";
import {
  addToCart,
  deleteCart,
  deleteCartItem,
  getCart,
  mergeCartItems,
  updateCartItem,
} from "../controllers/cartControllers.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  cartAddItemSchema,
  cartMergeSchema,
  cartRemoveItemSchema,
  cartSetItemSchema,
} from "../validators/cartValidators.js";

const cartRouter = express.Router();

cartRouter.use(requireAuth);

cartRouter.get("/", getCart);
cartRouter.post("/items", validate(cartAddItemSchema), addToCart);
cartRouter.put("/items/:productId", validate(cartSetItemSchema), updateCartItem);
cartRouter.delete("/items/:productId", validate(cartRemoveItemSchema), deleteCartItem);
cartRouter.delete("/", deleteCart);
cartRouter.post("/merge", validate(cartMergeSchema), mergeCartItems);

export default cartRouter;
