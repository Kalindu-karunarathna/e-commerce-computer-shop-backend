import express from "express";
import {
  addToWishlist,
  getWishlist,
  removeFromWishlist,
} from "../controllers/wishlistControllers.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { wishlistProductParamSchema } from "../validators/wishlistValidators.js";

const wishlistRouter = express.Router();

wishlistRouter.use(requireAuth);

wishlistRouter.get("/", getWishlist);
wishlistRouter.post("/:productId", validate(wishlistProductParamSchema), addToWishlist);
wishlistRouter.delete("/:productId", validate(wishlistProductParamSchema), removeFromWishlist);

export default wishlistRouter;
