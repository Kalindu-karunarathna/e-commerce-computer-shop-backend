import Order from "../models/order.js";
import { env } from "../config/env.js";
import { cancelOrder } from "./orderService.js";

const SWEEP_INTERVAL_MS = 2 * 60 * 1000;
const INITIAL_DELAY_MS = 10 * 1000;

let initialTimer = null;
let intervalTimer = null;
let sweeping = false;

/**
 * Cancels unpaid/failed PayHere orders whose payment window has elapsed.
 * Safe across multiple server instances because each cancellation is an atomic claim.
 */
export async function runPaymentExpirySweep({ now = new Date(), limit = 50 } = {}) {
  const expiredOrders = await Order.find({
    paymentMethod: "payhere",
    status: "pending",
    paymentStatus: { $in: ["unpaid", "failed"] },
    paymentExpiresAt: { $lte: now },
  })
    .sort({ paymentExpiresAt: 1 })
    .limit(limit)
    .select("orderId")
    .lean();

  let cancelled = 0;

  for (const { orderId } of expiredOrders) {
    try {
      await cancelOrder({
        orderId,
        by: "system",
        allowedFrom: ["pending"],
        paymentGuard: ["unpaid", "failed"],
        reason: "Payment was not completed in time",
        logEvent: "expired",
        logNote: "Payment window expired",
      });
      cancelled += 1;
    } catch (err) {
      // 409 means another writer (payment notification or cancel) won the race; safe to ignore.
      if (err?.status !== 409) {
        console.error(`Payment expiry sweep failed: order=${orderId}`);
      }
    }
  }

  return { checked: expiredOrders.length, cancelled };
}

async function runSweepGuarded() {
  if (sweeping) return;
  sweeping = true;
  try {
    const { cancelled } = await runPaymentExpirySweep();
    if (cancelled > 0) {
      console.info(`Payment expiry sweep cancelled ${cancelled} expired order(s)`);
    }
  } catch {
    console.error("Payment expiry sweep encountered an unexpected error");
  } finally {
    sweeping = false;
  }
}

export function startPaymentExpirySweeper() {
  if (env.NODE_ENV === "test") return;
  if (intervalTimer || initialTimer) return;

  initialTimer = setTimeout(() => {
    initialTimer = null;
    void runSweepGuarded();
  }, INITIAL_DELAY_MS);
  initialTimer.unref();

  intervalTimer = setInterval(() => {
    void runSweepGuarded();
  }, SWEEP_INTERVAL_MS);
  intervalTimer.unref();
}

export function stopPaymentExpirySweeper() {
  if (initialTimer) {
    clearTimeout(initialTimer);
    initialTimer = null;
  }
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
}
