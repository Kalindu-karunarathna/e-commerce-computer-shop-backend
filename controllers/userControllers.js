import User from "../models/user.js";
import bcrypt from "bcrypt";
import { env } from "../config/env.js";
import { signToken } from "../utils/token.js";
import { HttpError } from "../utils/httpError.js";
import axios from "axios";
import nodemailer from "nodemailer";
import Otp from "../models/otp.js";

const transporter = nodemailer.createTransport({
  service: "gmail",
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: env.EMAIL_USER,
    pass: env.GMAIL_APP_PASSWORD,
  },
});

export async function createUser(req, res) {
  const data = req.body;
  const hashPassword = await bcrypt.hash(data.password, 10);

  const newUser = new User({
    email: data.email,
    password: hashPassword,
    firstName: data.firstName,
    lastName: data.lastName,
  });

  await newUser.save();
  res.status(201).json({ message: "user created successfully" });
}

export async function loginUser(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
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

  const user = await User.findOne({ email: response.data.email });

  if (user == null) {
    const newUser = new User({
      email: response.data.email,
      firstName: response.data.given_name,
      lastName: response.data.family_name,
      password: "123",
      image: response.data.picture,
    });

    await newUser.save();
    const token = signToken(newUser);
    return res.json({
      message: "login successful",
      token,
      role: newUser.role,
    });
  }

  if (user.isBlocked) {
    throw new HttpError(403, "user is blocked..contact admin..");
  }

  const token = signToken(user);
  return res.json({
    message: "login successful",
    token,
    role: user.role,
  });
}

export async function validateOtpAndUpdatePassword(req, res) {
  const otp = req.body.otp.trim();
  const newPassword = req.body.newPassword;
  const email = req.body.email.trim();

  const otpRecord = await Otp.findOne({ email, otp });

  if (!otpRecord || otpRecord.expiresAt < Date.now()) {
    throw new HttpError(400, "OTP expired or invalid");
  }

  await Otp.deleteMany({ email });

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  await User.updateOne(
    { email },
    { $set: { password: hashedPassword, isEmailVerified: true } }
  );

  res.json({
    message: "password update successfully",
  });
}

export async function sendOTP(req, res) {
  const email = req.body.email.trim();

  const user = await User.findOne({ email });
  if (user === null) {
    throw new HttpError(404, "user not found");
  }

  await Otp.deleteMany({ email });

  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

  const otpDoc = new Otp({
    email,
    otp: otpCode,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  await otpDoc.save();

  const message = {
    from: env.EMAIL_USER,
    to: email,
    subject: "your OTP code.",
    text: `Your OTP code is ${otpCode}. It will expire in 5 minutes.`,
  };

  await transporter.sendMail(message);

  res.json({
    message: "OTP sent successfully",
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
