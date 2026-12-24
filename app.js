import express from "express";
import morgan from "morgan";
import { env } from "./config/env.js";
import { getDbStatus } from "./config/db.js";
import { applySecurityMiddleware } from "./middleware/security.js";
import { globalLimiter } from "./middleware/rateLimiters.js";
import { attachUser } from "./middleware/auth.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import userRouter from "./routes/userRoutes.js";
import productRouter from "./routes/productRouter.js";
import orderRouter from "./routes/orderRouter.js";
import categoryRouter from "./routes/categoryRoutes.js";
import brandRouter from "./routes/brandRoutes.js";
import contactRouter from "./routes/contactRoutes.js";
import cartRouter from "./routes/cartRoutes.js";
import wishlistRouter from "./routes/wishlistRoutes.js";
import paymentRouter from "./routes/paymentRoutes.js";

const app = express();

applySecurityMiddleware(app);
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(globalLimiter);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    db: getDbStatus(),
    uptime: Math.floor(process.uptime()),
  });
});

app.use(attachUser);

app.use("/api/users", userRouter);
app.use("/api/products", productRouter);
app.use("/api/orders", orderRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/brands", brandRouter);
app.use("/api/contact", contactRouter);
app.use("/api/cart", cartRouter);
app.use("/api/wishlist", wishlistRouter);
app.use("/api/payments", paymentRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
