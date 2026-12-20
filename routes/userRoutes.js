import express from "express";
import {
  createUser,
  getUser,
  GoogleLogin,
  loginUser,
  validateOtpAndUpdatePassword,
  sendOTP,
  getAllUsers,
  toggleBlockUser,
} from "../controllers/userControllers.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { authLimiter, otpLimiter } from "../middleware/rateLimiters.js";

const userRouter = express.Router();

userRouter.post("/", authLimiter, createUser);
userRouter.post("/login", authLimiter, loginUser);
userRouter.get("/", requireAuth, getUser);
userRouter.post("/google-login", authLimiter, GoogleLogin);
userRouter.post("/send-otp", otpLimiter, sendOTP);
userRouter.post("/validate-otp", otpLimiter, validateOtpAndUpdatePassword);
userRouter.get("/all", requireAdmin, getAllUsers);
userRouter.put("/toggle-block/:id", requireAdmin, toggleBlockUser);

export default userRouter;
