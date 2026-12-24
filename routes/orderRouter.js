import express from "express";
import {
  cancelOrderByCustomer,
  createOrder,
  getAllOrders,
  getOrderById,
  getOrders,
  updateOrderPayment,
  UpdateOrderStatus,
} from "../controllers/orderControllers.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { orderCreateLimiter } from "../middleware/rateLimiters.js";
import { validate } from "../middleware/validate.js";
import {
  orderCancelSchema,
  orderCreateSchema,
  orderListQuerySchema,
  orderManageQuerySchema,
  orderPaymentUpdateSchema,
  orderStatusUpdateSchema,
} from "../validators/orderValidators.js";

const orderRouter = express.Router();

// Literal routes first, `/:orderId` routes after.
orderRouter.post("/", requireAuth, orderCreateLimiter, validate(orderCreateSchema), createOrder);
orderRouter.get("/", requireAuth, validate(orderListQuerySchema), getOrders);
orderRouter.get("/all", requireAdmin, validate(orderManageQuerySchema), getAllOrders);
orderRouter.get("/:orderId", requireAuth, getOrderById);
orderRouter.post(
  "/:orderId/cancel",
  requireAuth,
  orderCreateLimiter,
  validate(orderCancelSchema),
  cancelOrderByCustomer
);
orderRouter.put(
  "/:orderId/payment",
  requireAdmin,
  validate(orderPaymentUpdateSchema),
  updateOrderPayment
);
orderRouter.put("/:orderId", requireAdmin, validate(orderStatusUpdateSchema), UpdateOrderStatus);

export default orderRouter;
