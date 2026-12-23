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
import {
  registerLimiter,
  loginLimiter,
  googleLoginLimiter,
  sendOtpLimiter,
  validateOtpLimiter,
} from "../middleware/rateLimiters.js";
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

userRouter.post("/", registerLimiter, validate(registerSchema), createUser);
userRouter.post("/login", loginLimiter, validate(loginSchema), loginUser);
userRouter.get("/", requireAuth, getUser);
userRouter.post("/google-login", googleLoginLimiter, validate(googleLoginSchema), GoogleLogin);
userRouter.post("/send-otp", sendOtpLimiter, validate(sendOtpSchema), sendOTP);
userRouter.post("/validate-otp", validateOtpLimiter, validate(validateOtpSchema), validateOtpAndUpdatePassword);
userRouter.get("/all", requireAdmin, getAllUsers);
userRouter.put("/toggle-block/:id", requireAdmin, validate(toggleBlockSchema), toggleBlockUser);

export default userRouter;
