import crypto from "node:crypto";
import Order from "../models/order.js";
import { env } from "../config/env.js";
import { cancelOrder } from "./orderService.js";
import { notifyOrder } from "./orderEmails.js";
import { paymentLogPush } from "./paymentLog.js";
import { HttpError } from "../utils/httpError.js";

const ORDER_REF_REGEX = /^(ORD\d{3,})-(\d+)$/;

// PayHere Checkout API requires MD5 hashing for request hashes and webhook signatures.
export function payhereMd5Upper(value) {
  return crypto.createHash("md5").update(String(value)).digest("hex").toUpperCase();
}

export function buildCheckoutHash({
  merchantId,
  orderId,
  amount,
  currency,
  merchantSecret,
}) {
  const hashedSecret = payhereMd5Upper(merchantSecret);
  return payhereMd5Upper(`${merchantId}${orderId}${amount}${currency}${hashedSecret}`);
}

export function buildNotifySignature({
  merchantId,
  orderId,
  payhereAmount,
  payhereCurrency,
  statusCode,
  merchantSecret,
}) {
  const hashedSecret = payhereMd5Upper(merchantSecret);
  return payhereMd5Upper(
    `${merchantId}${orderId}${payhereAmount}${payhereCurrency}${statusCode}${hashedSecret}`
  );
}

export function verifyNotifySignature({
  merchantId,
  orderId,
  payhereAmount,
  payhereCurrency,
  statusCode,
  md5sig,
  merchantSecret,
}) {
  if (typeof md5sig !== "string" || !md5sig) return false;
  const expected = buildNotifySignature({
    merchantId,
    orderId,
    payhereAmount,
    payhereCurrency,
    statusCode,
    merchantSecret,
  });
  const receivedBuf = Buffer.from(md5sig.trim().toUpperCase(), "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (receivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(receivedBuf, expectedBuf);
}

/**
 * Strips HTML angle brackets, control chars, and emoji; collapses whitespace; caps length; never empty.
 */
export function sanitisePayHereText(value, maxLen = 100) {
  const cleaned = String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/[\uD800-\uDFFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen)
    .trim();
  return cleaned || "-";
}

function splitName(fullName) {
  const cleaned = sanitisePayHereText(fullName, 100);
  if (cleaned === "-") {
    return { firstName: "Customer", lastName: "Customer" };
  }
  const spaceIdx = cleaned.indexOf(" ");
  if (spaceIdx === -1) {
    return { firstName: cleaned, lastName: "Customer" };
  }
  const firstName = cleaned.slice(0, spaceIdx).trim() || "Customer";
  const lastName = cleaned.slice(spaceIdx + 1).trim() || "Customer";
  return { firstName, lastName };
}

export function getPaymentMethods() {
  return {
    methods: [
      { id: "cod", label: "Cash on Delivery", enabled: true },
      {
        id: "payhere",
        label: "Card / online payment (PayHere)",
        enabled: env.PAYHERE.enabled,
        sandbox: env.PAYHERE.sandbox,
      },
    ],
    paymentWindowMinutes: env.PAYMENT_WINDOW_MINUTES,
  };
}

async function evaluateOrderPayability(order, now) {
  if (order.paymentMethod !== "payhere") {
    throw new HttpError(409, "this order is not an online payment order");
  }
  if (!env.PAYHERE.enabled) {
    throw new HttpError(503, "online payment is currently unavailable");
  }
  if (order.paymentStatus === "paid") {
    throw new HttpError(409, "this order is already paid");
  }
  if (
    order.status !== "pending" ||
    (order.paymentStatus !== "unpaid" && order.paymentStatus !== "failed")
  ) {
    throw new HttpError(409, "this order can no longer be paid");
  }
  if (!order.paymentExpiresAt || new Date(order.paymentExpiresAt).getTime() <= now.getTime()) {
    try {
      await cancelOrder({
        orderId: order.orderId,
        by: "system",
        allowedFrom: ["pending"],
        paymentGuard: ["unpaid", "failed"],
        reason: "Payment was not completed in time",
        logEvent: "expired",
        logNote: "Payment window expired on checkout attempt",
      });
    } catch (err) {
      if (err?.status !== 409) throw err;
    }
    throw new HttpError(409, "the payment window for this order has expired");
  }
}

export async function initiatePayHereCheckout(orderId, user) {
  const order = await Order.findOne({ orderId }).lean();
  if (!order || order.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new HttpError(404, "order not found");
  }

  const now = new Date();
  await evaluateOrderPayability(order, now);

  const claimed = await Order.findOneAndUpdate(
    {
      orderId,
      email: user.email,
      paymentMethod: "payhere",
      status: "pending",
      paymentStatus: { $in: ["unpaid", "failed"] },
      paymentExpiresAt: { $gt: now },
    },
    { $inc: { paymentAttempts: 1 } },
    { new: true }
  );

  if (!claimed) {
    const fresh = await Order.findOne({ orderId }).lean();
    if (!fresh) throw new HttpError(404, "order not found");
    await evaluateOrderPayability(fresh, new Date());
    throw new HttpError(409, "this order can no longer be paid");
  }

  const attempt = claimed.paymentAttempts;
  const ref = `${orderId}-${attempt}`;

  await Order.updateOne(
    { _id: claimed._id },
    {
      $addToSet: { paymentRefs: ref },
      $push: paymentLogPush("initiated", "customer", `Attempt ${attempt} (${ref})`, now),
    }
  );

  const currency = "LKR";
  const amount = Number(claimed.total).toFixed(2);
  const hash = buildCheckoutHash({
    merchantId: env.PAYHERE.merchantId,
    orderId: ref,
    amount,
    currency,
    merchantSecret: env.PAYHERE.merchantSecret,
  });

  const { firstName, lastName } = splitName(claimed.name);
  const encodedOrderId = encodeURIComponent(orderId);
  const city =
    claimed.city && claimed.city.trim()
      ? sanitisePayHereText(claimed.city, 60)
      : "Colombo";

  const fields = {
    merchant_id: env.PAYHERE.merchantId,
    return_url: `${env.FRONTEND_URL}/orders/${encodedOrderId}?payment=return`,
    cancel_url: `${env.FRONTEND_URL}/orders/${encodedOrderId}?payment=cancelled`,
    notify_url: `${env.PUBLIC_API_URL}/api/payments/payhere/notify`,
    order_id: ref,
    items: sanitisePayHereText(`${env.SHOP_NAME} order ${orderId}`, 100),
    currency,
    amount,
    first_name: firstName,
    last_name: lastName,
    email: String(claimed.email),
    phone: sanitisePayHereText(claimed.phone, 20),
    address: sanitisePayHereText(claimed.address, 100),
    city,
    country: "Sri Lanka",
    hash,
    custom_1: orderId,
    custom_2: String(attempt),
  };

  return {
    actionUrl: env.PAYHERE.actionUrl,
    fields,
    expiresAt: claimed.paymentExpiresAt,
  };
}

function asTrimmedString(val) {
  return typeof val === "string" ? val.trim() : "";
}

/**
 * Processes a PayHere server-to-server notification.
 * Throws HttpError(400) for invalid merchant/signature/payload; otherwise handles idempotently for 200 OK.
 */
export async function handlePayHereNotify(body) {
  if (!env.PAYHERE.enabled) {
    throw new HttpError(400, "online payment is not configured");
  }

  const merchantId = asTrimmedString(body?.merchant_id);
  const rawOrderId = asTrimmedString(body?.order_id);
  const paymentId = asTrimmedString(body?.payment_id).slice(0, 100);
  const payhereAmount = asTrimmedString(body?.payhere_amount);
  const payhereCurrency = asTrimmedString(body?.payhere_currency);
  const statusCode = asTrimmedString(body?.status_code);
  const md5sig = asTrimmedString(body?.md5sig);
  const method = asTrimmedString(body?.method).slice(0, 50);

  if (
    !merchantId ||
    !rawOrderId ||
    !payhereAmount ||
    !payhereCurrency ||
    !statusCode ||
    !md5sig
  ) {
    throw new HttpError(400, "missing required notification fields");
  }

  if (merchantId !== env.PAYHERE.merchantId) {
    console.warn("payhere notify: merchant mismatch");
    throw new HttpError(400, "invalid merchant");
  }

  const sigValid = verifyNotifySignature({
    merchantId,
    orderId: rawOrderId,
    payhereAmount,
    payhereCurrency,
    statusCode,
    md5sig,
    merchantSecret: env.PAYHERE.merchantSecret,
  });

  if (!sigValid) {
    console.warn("payhere notify: invalid signature");
    throw new HttpError(400, "invalid signature");
  }

  const match = rawOrderId.match(ORDER_REF_REGEX);
  if (!match) {
    console.warn("payhere notify: unrecognized order reference format");
    return;
  }

  const baseOrderId = match[1];
  const order = await Order.findOne({ orderId: baseOrderId }).lean();
  if (!order || order.paymentMethod !== "payhere") {
    console.warn(`payhere notify: ignored order=${baseOrderId}`);
    return;
  }

  if (!Array.isArray(order.paymentRefs) || !order.paymentRefs.includes(rawOrderId)) {
    console.warn(`payhere notify: unknown reference order=${baseOrderId}`);
    return;
  }

  const now = new Date();

  if (statusCode === "2") {
    const parsedAmount = Number(payhereAmount);
    const amountMatches =
      Number.isFinite(parsedAmount) &&
      parsedAmount.toFixed(2) === Number(order.total).toFixed(2);
    const currencyMatches = payhereCurrency.toUpperCase() === "LKR";

    if (!currencyMatches || !amountMatches) {
      await Order.updateOne(
        { _id: order._id },
        {
          $push: paymentLogPush(
            "amount_mismatch",
            "payhere",
            `Expected LKR ${Number(order.total).toFixed(2)}, got ${payhereCurrency} ${payhereAmount}`,
            now
          ),
        }
      );
      console.warn(`payhere notify: amount or currency mismatch order=${baseOrderId}`);
      return;
    }

    const updated = await Order.findOneAndUpdate(
      {
        orderId: baseOrderId,
        paymentMethod: "payhere",
        paymentStatus: { $in: ["unpaid", "failed"] },
      },
      {
        $set: {
          paymentStatus: "paid",
          paidAt: now,
          paymentReference: paymentId,
          paymentChannel: method,
          paymentExpiresAt: null,
        },
        $push: paymentLogPush("notify_paid", "payhere", `Ref ${rawOrderId}`, now),
      },
      { new: true }
    );

    if (!updated) {
      // Duplicate or already-processed notification: idempotent no-op.
      return;
    }

    // Mirror refund convergence: payment arrived after (or concurrently with) cancellation.
    // TODO(future): trigger automated refund via PayHere Refund API or Retrieval API reconciliation.
    if (updated.status === "cancelled") {
      const converged = await Order.findOneAndUpdate(
        { _id: updated._id, status: "cancelled", paymentStatus: "paid" },
        {
          $set: { paymentStatus: "refund_due" },
          $push: paymentLogPush(
            "refund_due",
            "system",
            "Payment received after order cancellation",
            now
          ),
        },
        { new: true }
      );
      if (converged) {
        void notifyOrder("admin_refund_due", converged);
      }
      return;
    }

    void notifyOrder("payment_received", updated);
    void notifyOrder("admin_new_order", updated);
    return;
  }

  if (statusCode === "0") {
    await Order.updateOne(
      { _id: order._id },
      { $push: paymentLogPush("notify_pending", "payhere", `Ref ${rawOrderId}`, now) }
    );
    return;
  }

  if (statusCode === "-1" || statusCode === "-2") {
    const event = statusCode === "-1" ? "notify_cancelled" : "notify_failed";
    await Order.updateOne(
      { _id: order._id, paymentStatus: { $in: ["unpaid", "failed"] } },
      {
        $set: { paymentStatus: "failed" },
        $push: paymentLogPush(event, "payhere", `Ref ${rawOrderId}`, now),
      }
    );
    return;
  }

  if (statusCode === "-3") {
    const cbOrder = await Order.findOneAndUpdate(
      { _id: order._id },
      {
        $set: { paymentStatus: "chargeback" },
        $push: paymentLogPush("notify_chargeback", "payhere", `Ref ${rawOrderId}`, now),
      },
      { new: true }
    );
    if (cbOrder) {
      void notifyOrder("admin_chargeback", cbOrder);
    }
    return;
  }

  console.warn(`payhere notify: unknown status_code order=${baseOrderId}`);
}
