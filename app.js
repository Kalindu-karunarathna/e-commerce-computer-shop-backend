import express from "express";
import jwt from "jsonwebtoken";
import morgan from "morgan";
import { env } from "./config/env.js";
import { getDbStatus } from "./config/db.js";
import { applySecurityMiddleware } from "./middleware/security.js";
import { globalLimiter } from "./middleware/rateLimiters.js";
import userRouter from "./routes/userRoutes.js";
import productRouter from "./routes/productRouter.js";
import orderRouter from "./routes/orderRouter.js";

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

app.use((req, res, next) => {
  const authorizationHeader = req.header("Authorization");
  if (authorizationHeader != null) {
    const token = authorizationHeader.replace("Bearer ", "");
    jwt.verify(token, env.JWT_KEY, (error, content) => {
      if (content == null) {
        res.status(401).json({
          message: "invalid token",
        });
        return;
      }
      req.user = content;
      next();
    });
  } else {
    next();
  }
});

app.use("/api/users", userRouter);
app.use("/api/products", productRouter);
app.use("/api/orders", orderRouter);

export default app;
