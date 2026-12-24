import nodemailer from "nodemailer";
import { env } from "../config/env.js";

let transporter = null;
let customTransport = null;

/**
 * For tests only: override the mail transport (an object with `sendMail(msg)`).
 * Pass `null` to restore the default Nodemailer SMTP transport.
 */
export function setMailTransport(transport) {
  customTransport = transport || null;
}

export function isMailConfigured() {
  return Boolean(customTransport || (env.EMAIL_USER && env.GMAIL_APP_PASSWORD));
}

function getTransporter() {
  if (customTransport) {
    return customTransport;
  }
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
    from: {
      name: env.SHOP_NAME,
      address: env.EMAIL_USER || "no-reply@computech.local",
    },
    to,
    subject,
    text,
    html,
  });
}
