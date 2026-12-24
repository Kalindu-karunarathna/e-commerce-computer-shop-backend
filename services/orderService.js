import Cart from "../models/cart.js";
import Order from "../models/order.js";
import Product from "../models/product.js";
import { ADMIN_CANCELLABLE, canTransition } from "../constants/orderStatus.js";
import { PAYMENT_REQUIRED_STATUSES } from "../constants/payment.js";
import { env } from "../config/env.js";
import { isPayHereEnabled } from "../config/payments.js";
import { restoreCart } from "./cartService.js";
import { calculateDeliveryFee, roundMoney } from "./deliveryFee.js";
import { nextOrderId } from "./orderCounter.js";
import { notifyOrder } from "./orderEmails.js";
import { paymentLogPush } from "./paymentLog.js";
import { HttpError } from "../utils/httpError.js";

const STOCK_CONFLICT_MESSAGE =
  "some items are no longer available in the requested quantity";

function stockIssueMessage(product) {
  if (!product || !product.isAvailable) return "no longer available";
  if (product.stock <= 0) return "out of stock";
  return `only ${product.stock} left in stock`;
}

async function rollbackStockDecrements(decremented, orderId = "unassigned") {
  for (const { productId, quantity } of decremented) {
    try {
      await Product.updateOne({ productId }, { $inc: { stock: quantity } });
    } catch {
      console.error(
        `Failed to roll back stock decrement for order=${orderId} productId=${productId}`
      );
    }
  }
}

async function safeRestoreCart(userId, claimedItems, orderId = "unassigned") {
  try {
    await restoreCart(userId, claimedItems);
  } catch {
    console.error(
      `Failed to restore cart after failed order=${orderId} products=${claimedItems.map((i) => i.productId).join(",")}`
    );
  }
}

/**
 * Places an order from the caller's server-side cart without multi-document transactions.
 * `options.saveOrder` is an optional injection hook used by tests to simulate persistence failures.
 */
export async function placeOrder(user, body, { saveOrder } = {}) {
  // 0. Reject disabled PayHere BEFORE touching the cart.
  if (body.paymentMethod === "payhere" && !isPayHereEnabled()) {
    throw new HttpError(400, "online payment is currently unavailable", [
      { field: "paymentMethod", message: "online payment is currently unavailable" },
    ]);
  }

  // 1. Atomically claim and empty the cart. Concurrent double-clicks see an empty cart -> 400.
  const claimed = await Cart.findOneAndUpdate(
    { user: user.id },
    { $set: { items: [] } },
    { new: false }
  ).lean();

  const claimedItems = claimed?.items ?? [];
  if (claimedItems.length === 0) {
    throw new HttpError(400, "your cart is empty");
  }

  // 2. Load referenced products in one query and validate availability & stock.
  const productIds = claimedItems.map((i) => i.productId);
  const products = await Product.find({ productId: { $in: productIds } })
    .select("productId name price images stock isAvailable")
    .lean();
  const productMap = new Map(products.map((p) => [p.productId, p]));

  const validationErrors = [];
  for (const { productId, quantity } of claimedItems) {
    const product = productMap.get(productId);
    if (!product || !product.isAvailable || product.stock <= 0 || quantity > product.stock) {
      validationErrors.push({
        field: `items.${productId}`,
        message: stockIssueMessage(product),
      });
    }
  }

  if (validationErrors.length > 0) {
    await safeRestoreCart(user.id, claimedItems);
    throw new HttpError(409, STOCK_CONFLICT_MESSAGE, validationErrors);
  }

  // 3. Atomic stock decrement per line with explicit compensation on any race failure.
  const decremented = [];
  const orderItems = [];

  for (const { productId, quantity } of claimedItems) {
    const decRes = await Product.updateOne(
      { productId, isAvailable: true, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } }
    );

    if (decRes.modifiedCount === 0) {
      await rollbackStockDecrements(decremented);
      await safeRestoreCart(user.id, claimedItems);

      const fresh = await Product.findOne({ productId })
        .select("stock isAvailable")
        .lean();
      throw new HttpError(409, STOCK_CONFLICT_MESSAGE, [
        { field: `items.${productId}`, message: stockIssueMessage(fresh) },
      ]);
    }

    decremented.push({ productId, quantity });
    const product = productMap.get(productId);
    orderItems.push({
      productId: product.productId,
      name: product.name,
      price: roundMoney(product.price),
      quantity,
      image: product.images?.[0] ?? "",
    });
  }

  // 4. Compute totals from live product prices and delivery fee service.
  const subtotal = roundMoney(
    orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  const { amount: deliveryFee, method: deliveryFeeMethod } = calculateDeliveryFee({
    subtotal,
    itemCount: orderItems.length,
    destination: { address: body.address, city: body.city },
  });
  // TODO(Step 7): apply coupon discount before computing final total.
  const total = roundMoney(subtotal + deliveryFee);

  // 5 & 6. Allocate atomic orderId and save order; roll back stock & cart if anything fails.
  let orderId = "unassigned";
  try {
    orderId = await nextOrderId();
    const now = new Date();
    const name = body.name || `${user.firstName} ${user.lastName}`.trim();
    const paymentExpiresAt =
      body.paymentMethod === "payhere"
        ? new Date(now.getTime() + env.PAYMENT_WINDOW_MINUTES * 60 * 1000)
        : null;

    const orderDoc = new Order({
      orderId,
      email: user.email,
      name,
      phone: body.phone,
      address: body.address,
      city: body.city,
      notes: body.notes ?? "",
      date: now,
      subtotal,
      deliveryFee,
      deliveryFeeMethod,
      total,
      status: "pending",
      items: orderItems,
      statusHistory: [
        {
          status: "pending",
          at: now,
          by: "system",
          note: "Order placed",
        },
      ],
      cancelledAt: null,
      cancelReason: "",
      cancelledBy: null,
      stockRestored: false,
      paymentMethod: body.paymentMethod,
      paymentStatus: "unpaid",
      paymentChannel: "",
      paymentReference: "",
      paymentExpiresAt,
      paidAt: null,
      paymentAttempts: 0,
      paymentRefs: [],
      paymentLog: [],
      emailsSent: [],
    });

    if (typeof saveOrder === "function") {
      await saveOrder(orderDoc);
    } else {
      await orderDoc.save();
    }

    if (body.paymentMethod === "cod") {
      void notifyOrder("order_placed", orderDoc);
      void notifyOrder("admin_new_order", orderDoc);
    }

    return orderDoc;
  } catch (err) {
    await rollbackStockDecrements(decremented, orderId);
    await safeRestoreCart(user.id, claimedItems, orderId);
    throw err;
  }
}

/**
 * Atomically cancels an order and restores stock exactly once.
 * Used by customer cancellation, admin status updates to "cancelled", and system payment expiry.
 */
export async function cancelOrder({
  orderId,
  by,
  allowedFrom,
  ownerEmail,
  reason = "",
  updateNotes,
  paymentGuard,
  logEvent,
  logNote,
}) {
  const now = new Date();
  const filter = {
    orderId,
    status: { $in: allowedFrom },
    ...(ownerEmail ? { email: ownerEmail } : {}),
    ...(Array.isArray(paymentGuard) && paymentGuard.length > 0
      ? { paymentStatus: { $in: paymentGuard } }
      : {}),
  };

  const $set = {
    status: "cancelled",
    cancelledAt: now,
    cancelReason: reason,
    cancelledBy: by,
    paymentExpiresAt: null,
  };
  if (updateNotes !== undefined) {
    $set.notes = updateNotes;
  }

  const $push = {
    statusHistory: {
      status: "cancelled",
      at: now,
      by,
      note: reason,
    },
    ...(logEvent ? paymentLogPush(logEvent, by, logNote ?? reason, now) : {}),
  };

  const claimed = await Order.findOneAndUpdate(
    filter,
    { $set, $push },
    { new: true }
  );

  if (!claimed) {
    const existing = await Order.findOne({ orderId }).select("email status paymentStatus").lean();
    if (!existing || (ownerEmail && existing.email !== ownerEmail)) {
      throw new HttpError(404, "order not found");
    }
    if (by === "customer") {
      throw new HttpError(409, "this order can no longer be cancelled");
    }
    if (by === "system") {
      throw new HttpError(409, "order can no longer be expired");
    }
    if (existing.status === "cancelled") {
      throw new HttpError(409, "order is already cancelled");
    }
    throw new HttpError(
      409,
      `cannot change status from ${existing.status} to cancelled`
    );
  }

  // Restore stock only when `stockRestored === false` (Step 3+ orders that actually decremented stock).
  // Missing/null/true means no stock is owed back (e.g. legacy pre-Step 3 orders or already restored).
  if (claimed.stockRestored === false && claimed.items.length > 0) {
    try {
      await Product.bulkWrite(
        claimed.items.map((item) => ({
          updateOne: {
            filter: { productId: item.productId },
            update: { $inc: { stock: item.quantity } },
          },
        })),
        { ordered: false }
      );
      await Order.updateOne({ _id: claimed._id }, { $set: { stockRestored: true } });
    } catch {
      console.error(
        `Failed to restore stock on cancel for order=${claimed.orderId} products=${claimed.items.map((i) => i.productId).join(",")}`
      );
    }
  }

  // Refund convergence: if an online-paid order was cancelled (or paid concurrently), mark refund_due.
  // TODO(future): trigger automated refund via PayHere Refund API instead of manual portal refund.
  const refundConverged = await Order.findOneAndUpdate(
    { _id: claimed._id, paymentMethod: "payhere", paymentStatus: "paid" },
    {
      $set: { paymentStatus: "refund_due" },
      $push: paymentLogPush("refund_due", by, "Order cancelled after online payment"),
    },
    { new: true }
  );

  if (refundConverged) {
    void notifyOrder("admin_refund_due", refundConverged);
  }

  const finalOrder = refundConverged || (await Order.findById(claimed._id)) || claimed;
  void notifyOrder("order_cancelled", finalOrder);

  return finalOrder;
}

/**
 * Admin order status transition with payment guard and conditional concurrency guard.
 */
export async function updateOrderStatusAdmin({ orderId, nextStatus, notes }) {
  const existing = await Order.findOne({ orderId })
    .select("status paymentMethod paymentStatus")
    .lean();
  if (!existing) {
    throw new HttpError(404, "order not found");
  }

  if (existing.status === nextStatus) {
    throw new HttpError(409, `order is already ${existing.status}`);
  }

  if (!canTransition(existing.status, nextStatus)) {
    throw new HttpError(
      409,
      `cannot change status from ${existing.status} to ${nextStatus}`
    );
  }

  if (nextStatus === "cancelled") {
    return cancelOrder({
      orderId,
      by: "admin",
      allowedFrom: ADMIN_CANCELLABLE,
      reason: notes ?? "",
      updateNotes: notes,
    });
  }

  const paymentMethod = existing.paymentMethod ?? "cod";
  const requiresPaid =
    paymentMethod === "payhere" && PAYMENT_REQUIRED_STATUSES.includes(nextStatus);

  if (requiresPaid && existing.paymentStatus !== "paid") {
    throw new HttpError(409, "payment has not been completed for this order");
  }

  const now = new Date();
  const $set = { status: nextStatus };
  if (notes !== undefined) {
    $set.notes = notes;
  }

  const conditionalFilter = {
    orderId,
    status: existing.status,
    ...(requiresPaid ? { paymentStatus: "paid" } : {}),
  };

  let updated = await Order.findOneAndUpdate(
    conditionalFilter,
    {
      $set,
      $push: {
        statusHistory: {
          status: nextStatus,
          at: now,
          by: "admin",
          note: notes ?? "",
        },
      },
    },
    { new: true }
  );

  if (!updated) {
    const fresh = await Order.findOne({ orderId })
      .select("status paymentMethod paymentStatus")
      .lean();
    if (!fresh) {
      throw new HttpError(404, "order not found");
    }
    if (fresh.status === nextStatus) {
      throw new HttpError(409, `order is already ${fresh.status}`);
    }
    if (
      (fresh.paymentMethod ?? "cod") === "payhere" &&
      PAYMENT_REQUIRED_STATUSES.includes(nextStatus) &&
      fresh.paymentStatus !== "paid"
    ) {
      throw new HttpError(409, "payment has not been completed for this order");
    }
    throw new HttpError(
      409,
      `cannot change status from ${fresh.status} to ${nextStatus}`
    );
  }

  // When a COD order becomes delivered, mark cash collected automatically.
  if (nextStatus === "delivered" && paymentMethod === "cod") {
    const collected = await Order.findOneAndUpdate(
      {
        orderId,
        paymentMethod: { $in: ["cod", null] },
        paymentStatus: { $in: ["unpaid", null] },
      },
      {
        $set: { paymentStatus: "paid", paidAt: now },
        $push: paymentLogPush("cod_collected", "system", "Cash collected on delivery", now),
      },
      { new: true }
    );
    if (collected) {
      updated = collected;
    }
  }

  const statusEmailMap = {
    processing: "order_processing",
    shipped: "order_shipped",
    delivered: "order_delivered",
  };
  if (statusEmailMap[nextStatus]) {
    void notifyOrder(statusEmailMap[nextStatus], updated);
  }

  return updated;
}

/**
 * Admin manual payment status update (`paid` or `refunded`) with atomic conditional guard.
 */
export async function updateOrderPaymentAdmin({ orderId, targetStatus, note }) {
  const existing = await Order.findOne({ orderId })
    .select("status paymentMethod paymentStatus")
    .lean();

  if (!existing) {
    throw new HttpError(404, "order not found");
  }

  const currentPaymentStatus =
    existing.paymentStatus || (existing.status === "delivered" ? "paid" : "unpaid");

  const now = new Date();

  if (targetStatus === "paid") {
    if (existing.status === "cancelled") {
      throw new HttpError(409, "order is cancelled");
    }
    if (currentPaymentStatus !== "unpaid" && currentPaymentStatus !== "failed") {
      throw new HttpError(
        409,
        `cannot change payment status from ${currentPaymentStatus} to paid`
      );
    }

    const updated = await Order.findOneAndUpdate(
      {
        orderId,
        status: { $ne: "cancelled" },
        paymentStatus: { $in: ["unpaid", "failed", null] },
      },
      {
        $set: {
          paymentStatus: "paid",
          paidAt: now,
          paymentExpiresAt: null,
        },
        $push: paymentLogPush("manual_paid", "admin", note, now),
      },
      { new: true }
    );

    if (!updated) {
      const fresh = await Order.findOne({ orderId })
        .select("status paymentStatus")
        .lean();
      if (!fresh) throw new HttpError(404, "order not found");
      if (fresh.status === "cancelled") throw new HttpError(409, "order is cancelled");
      const freshStatus = fresh.paymentStatus || "unpaid";
      throw new HttpError(
        409,
        `cannot change payment status from ${freshStatus} to paid`
      );
    }

    if ((updated.paymentMethod ?? "cod") === "payhere") {
      void notifyOrder("payment_received", updated);
      void notifyOrder("admin_new_order", updated);
    }
    return updated;
  }

  if (targetStatus === "refunded") {
    if (currentPaymentStatus !== "refund_due") {
      throw new HttpError(
        409,
        `cannot change payment status from ${currentPaymentStatus} to refunded`
      );
    }

    const updated = await Order.findOneAndUpdate(
      { orderId, paymentStatus: "refund_due" },
      {
        $set: { paymentStatus: "refunded" },
        $push: paymentLogPush("manual_refunded", "admin", note, now),
      },
      { new: true }
    );

    if (!updated) {
      const fresh = await Order.findOne({ orderId }).select("paymentStatus").lean();
      if (!fresh) throw new HttpError(404, "order not found");
      throw new HttpError(
        409,
        `cannot change payment status from ${fresh.paymentStatus || "unpaid"} to refunded`
      );
    }

    void notifyOrder("refund_completed", updated);
    return updated;
  }

  throw new HttpError(400, "invalid paymentStatus");
}
