import crypto from "node:crypto";
import axios from "axios";
import bcrypt from "bcrypt";
import User from "../models/user.js";
import Otp from "../models/otp.js";
import { env } from "../config/env.js";
import { signToken } from "../utils/token.js";
import { HttpError } from "../utils/httpError.js";
import { isMailConfigured, sendMail } from "../services/mailer.js";
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  generateOtp,
  hashOtp,
  verifyOtpHash,
} from "../utils/otp.js";

const GENERIC_OTP_SENT_MESSAGE =
  "If an account with that email exists, an OTP has been sent.";

export async function createUser(req, res) {
  const { email, password, firstName, lastName } = req.body;
  const normalizedEmail = email.trim().toLowerCase();
  const hashPassword = await bcrypt.hash(password, 10);

  const newUser = new User({
    email: normalizedEmail,
    password: hashPassword,
    firstName,
    lastName,
  });

  await newUser.save();
  res.status(201).json({ message: "user created successfully" });
}

export async function loginUser(req, res) {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    throw new HttpError(401, "invalid email or password");
  }

  const isPasswordCorrect = await bcrypt.compare(password, user.password);
  if (!isPasswordCorrect) {
    throw new HttpError(401, "invalid email or password");
  }

  if (user.isBlocked) {
    throw new HttpError(403, "user is blocked..contact admin..");
  }

  const token = signToken(user);
  res.json({
    message: "login successful",
    token,
    role: user.role,
  });
}

export function getUser(req, res) {
  res.json(req.user);
}

export async function GoogleLogin(req, res) {
  let response;
  try {
    response = await axios.get("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: {
        Authorization: `Bearer ${req.body.token}`,
      },
      timeout: 10000,
    });
  } catch {
    throw new HttpError(401, "invalid google token");
  }

  const {
    email,
    email_verified: emailVerified,
    given_name: givenName,
    family_name: familyName,
    picture,
  } = response.data ?? {};

  if (!email || emailVerified !== true) {
    throw new HttpError(401, "google account email is not verified");
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  let user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    const randomPassword = crypto.randomBytes(32).toString("hex");
    const hashedPassword = await bcrypt.hash(randomPassword, 10);

    user = new User({
      email: normalizedEmail,
      firstName: (givenName && String(givenName).trim()) || "User",
      lastName: (familyName && String(familyName).trim()) || "-",
      password: hashedPassword,
      isEmailVerified: true,
      image: picture || "/default.jpg",
    });

    await user.save();
  }

  if (user.isBlocked) {
    throw new HttpError(403, "user is blocked..contact admin..");
  }

  const token = signToken(user);
  res.json({
    message: "login successful",
    token,
    role: user.role,
  });
}

export async function sendOTP(req, res) {
  const email = req.body.email.trim().toLowerCase();

  const user = await User.findOne({ email });
  if (!user) {
    return res.json({ message: GENERIC_OTP_SENT_MESSAGE });
  }

  const existingOtp = await Otp.findOne({ email });
  if (
    existingOtp &&
    Date.now() - existingOtp.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS
  ) {
    return res.json({ message: GENERIC_OTP_SENT_MESSAGE });
  }

  const otpCode = generateOtp();
  const otpHash = hashOtp(otpCode);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await Otp.findOneAndUpdate(
    { email },
    {
      $set: {
        email,
        otpHash,
        expiresAt,
        attempts: 0,
        createdAt: now,
      },
    },
    { upsert: true, new: true }
  );

  // TODO(Step 4): Add transactional emails (welcome, order confirmation, shipping updates)
  if (isMailConfigured()) {
    try {
      await sendMail({
        to: email,
        subject: "Your Computech OTP Code",
        text: `Your OTP code is ${otpCode}. It will expire in 5 minutes.`,
      });
    } catch (err) {
      console.error(
        "Failed to send OTP email:",
        err instanceof Error ? err.message : "unknown mail error"
      );
    }
  } else if (env.NODE_ENV !== "production") {
    console.info(`[DEV] OTP for ${email}: ${otpCode}`);
  }

  return res.json({ message: GENERIC_OTP_SENT_MESSAGE });
}

export async function validateOtpAndUpdatePassword(req, res) {
  const email = req.body.email.trim().toLowerCase();
  const otp = req.body.otp.trim();
  const { newPassword } = req.body;

  const otpRecord = await Otp.findOne({ email });
  if (!otpRecord) {
    throw new HttpError(400, "OTP expired or invalid");
  }

  if (otpRecord.expiresAt.getTime() <= Date.now()) {
    await Otp.deleteOne({ _id: otpRecord._id });
    throw new HttpError(400, "OTP expired or invalid");
  }

  const isValid = verifyOtpHash(otp, otpRecord.otpHash);
  if (!isValid) {
    const nextAttempts = otpRecord.attempts + 1;
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      await Otp.deleteOne({ _id: otpRecord._id });
    } else {
      otpRecord.attempts = nextAttempts;
      await otpRecord.save();
    }
    throw new HttpError(400, "OTP expired or invalid");
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  await User.updateOne(
    { email },
    { $set: { password: hashedPassword, isEmailVerified: true } }
  );
  await Otp.deleteMany({ email });

  res.json({
    message: "password update successfully",
  });
}

export async function getAllUsers(req, res) {
  const users = await User.find().select("-password");
  res.json(users);
}

export async function toggleBlockUser(req, res) {
  const userId = req.params.id;
  const { isBlocked } = req.body;

  if (req.user.id === userId) {
    throw new HttpError(400, "You cannot block yourself");
  }

  const user = await User.findById(userId).select("-password");
  if (!user) {
    throw new HttpError(404, "User not found");
  }

  if (user.role === "admin") {
    throw new HttpError(400, "Cannot block another admin");
  }

  user.isBlocked = isBlocked;
  await user.save();

  res.json({
    message: isBlocked ? "User blocked" : "User unblocked",
    user,
  });
}
