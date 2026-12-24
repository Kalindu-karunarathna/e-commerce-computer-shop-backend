import express from "express";
import {
  checkoutPayHere,
  listPaymentMethods,
  payHereNotify,
} from "../controllers/paymentControllers.js";
import { requireAuth } from "../middleware/auth.js";
import { paymentInitLimiter } from "../middleware/rateLimiters.js";

const paymentRouter = express.Router();

paymentRouter.get("/methods", listPaymentMethods);
paymentRouter.post(
  "/payhere/:orderId/checkout",
  requireAuth,
  paymentInitLimiter,
  checkoutPayHere
);
paymentRouter.post(
  "/payhere/notify",
  express.urlencoded({ extended: false, limit: "20kb" }),
  payHereNotify
);

export default paymentRouter;
