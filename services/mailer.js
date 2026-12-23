import nodemailer from "nodemailer";
import { env } from "../config/env.js";

let transporter = null;

export function isMailConfigured() {
  return Boolean(env.EMAIL_USER && env.GMAIL_APP_PASSWORD);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: env.EMAIL_USER,
        pass: env.GMAIL_APP_PASSWORD,
      },
    });
  }
  return transporter;
}

export async function sendMail({ to, subject, text, html }) {
  if (!isMailConfigured()) {
    throw new Error("Mail service is not configured");
  }

  return getTransporter().sendMail({
    from: env.EMAIL_USER,
    to,
    subject,
    text,
    html,
  });
}
