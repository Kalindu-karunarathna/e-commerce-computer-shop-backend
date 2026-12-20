import express from "express";
import {
  createOrder,
  getOrders,
  UpdateOrderStatus,
} from "../controllers/orderControllers.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";

const orderRouter = express.Router();

orderRouter.post("/", requireAuth, createOrder);
orderRouter.get("/", requireAuth, getOrders);
orderRouter.put("/:orderId", requireAdmin, UpdateOrderStatus);

export default orderRouter;
