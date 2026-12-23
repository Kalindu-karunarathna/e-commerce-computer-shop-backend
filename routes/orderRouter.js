import express from "express";
import {
  createOrder,
  getOrders,
  getAllOrders,
  UpdateOrderStatus,
} from "../controllers/orderControllers.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  orderCreateSchema,
  orderStatusUpdateSchema,
} from "../validators/orderValidators.js";

const orderRouter = express.Router();

orderRouter.post("/", requireAuth, validate(orderCreateSchema), createOrder);
orderRouter.get("/", requireAuth, getOrders);
orderRouter.get("/all", requireAdmin, getAllOrders);
orderRouter.put("/:orderId", requireAdmin, validate(orderStatusUpdateSchema), UpdateOrderStatus);

export default orderRouter;
