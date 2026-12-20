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
import { validate } from "../middleware/validate.js";
import {
  registerSchema,
  loginSchema,
  googleLoginSchema,
  sendOtpSchema,
  validateOtpSchema,
  toggleBlockSchema,
} from "../validators/userValidators.js";

const userRouter = express.Router();

userRouter.post("/", authLimiter, validate(registerSchema), createUser);
userRouter.post("/login", authLimiter, validate(loginSchema), loginUser);
userRouter.get("/", requireAuth, getUser);
userRouter.post("/google-login", authLimiter, validate(googleLoginSchema), GoogleLogin);
userRouter.post("/send-otp", otpLimiter, validate(sendOtpSchema), sendOTP);
userRouter.post("/validate-otp", otpLimiter, validate(validateOtpSchema), validateOtpAndUpdatePassword);
userRouter.get("/all", requireAdmin, getAllUsers);
userRouter.put("/toggle-block/:id", requireAdmin, validate(toggleBlockSchema), toggleBlockUser);

export default userRouter;
