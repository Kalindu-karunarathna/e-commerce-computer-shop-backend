import Order from "../models/order.js";
import { env } from "../config/env.js";
import { isMailConfigured, sendMail } from "./mailer.js";
import { renderOrderEmail } from "./emailTemplates.js";

const ADMIN_EMAIL_TYPES = new Set([
  "admin_new_order",
  "admin_refund_due",
  "admin_chargeback",
]);

function resolveRecipient(type, order) {
  if (ADMIN_EMAIL_TYPES.has(type)) {
    return env.ADMIN_NOTIFY_EMAIL || "";
  }
  return order?.email || "";
}

/**
 * Fire-and-forget order email notification.
 * Claims the send atomically in `emailsSent` so each type is sent at most once per order.
 * Never throws; always resolves.
 */
export async function notifyOrder(type, order) {
  if (!order?.orderId) return;

  const recipient = resolveRecipient(type, order);
  if (!recipient) {
    // Admin notify email is optional; skip silently when unset.
    return;
  }

  if (!isMailConfigured()) {
    console.info(`Email skipped (mail not configured): order=${order.orderId} type=${type}`);
    return;
  }

  let claimed = false;
  try {
    const claimRes = await Order.updateOne(
      { orderId: order.orderId, "emailsSent.type": { $ne: type } },
      { $push: { emailsSent: { type, at: new Date() } } }
    );
    if (claimRes.modifiedCount !== 1) {
      return;
    }
    claimed = true;

    const { subject, text, html } = renderOrderEmail(type, order);
    await sendMail({ to: recipient, subject, text, html });
  } catch {
    if (claimed) {
      try {
        await Order.updateOne(
          { orderId: order.orderId },
          { $pull: { emailsSent: { type } } }
        );
      } catch {
        console.error(`Failed to release email claim: order=${order.orderId} type=${type}`);
      }
    }
    console.error(`Failed to send order email: order=${order.orderId} type=${type}`);
  }
}
