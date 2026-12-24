import {
  ADMIN_CANCELLABLE,
  CUSTOMER_CANCELLABLE,
} from "../constants/orderStatus.js";
import { isPayHereEnabled } from "../config/payments.js";
import { roundMoney } from "./deliveryFee.js";

/**
 * Serialises an Order document (lean or Mongoose) to the exact API contract shape.
 * Fills sensible defaults for legacy orders created before Step 3 / Step 4.
 */
export function orderToJSON(order, viewer) {
  const doc = typeof order.toObject === "function" ? order.toObject() : order;
  const items = Array.isArray(doc.items)
    ? doc.items.map((item) => ({
        productId: item.productId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image,
      }))
    : [];

  const computedSubtotal =
    doc.subtotal !== undefined && doc.subtotal !== null
      ? roundMoney(doc.subtotal)
      : items.length > 0
        ? roundMoney(items.reduce((sum, item) => sum + item.price * item.quantity, 0))
        : roundMoney(doc.total ?? 0);

  const deliveryFee =
    doc.deliveryFee !== undefined && doc.deliveryFee !== null
      ? roundMoney(doc.deliveryFee)
      : 0;

  const statusHistory =
    Array.isArray(doc.statusHistory) && doc.statusHistory.length > 0
      ? doc.statusHistory.map((entry) => ({
          status: entry.status,
          at: entry.at,
          by: entry.by,
          note: entry.note ?? "",
        }))
      : [
          {
            status: doc.status,
            at: doc.date ?? doc.createdAt ?? new Date(),
            by: "system",
            note: "",
          },
        ];

  const paymentMethod = doc.paymentMethod || "cod";
  const paymentStatus =
    doc.paymentStatus || (doc.status === "delivered" ? "paid" : "unpaid");

  const paymentExpiresAt =
    paymentMethod === "payhere" &&
    (paymentStatus === "unpaid" || paymentStatus === "failed")
      ? (doc.paymentExpiresAt ?? null)
      : null;

  const isViewerAdmin = viewer?.role === "admin";
  const isViewerOwner = Boolean(
    viewer?.email &&
      typeof doc.email === "string" &&
      viewer.email.toLowerCase() === doc.email.toLowerCase()
  );

  const cancellable = isViewerAdmin
    ? ADMIN_CANCELLABLE.includes(doc.status)
    : CUSTOMER_CANCELLABLE.includes(doc.status);

  const canPay = Boolean(
    isViewerOwner &&
      paymentMethod === "payhere" &&
      doc.status === "pending" &&
      (paymentStatus === "unpaid" || paymentStatus === "failed") &&
      paymentExpiresAt &&
      new Date(paymentExpiresAt).getTime() > Date.now() &&
      isPayHereEnabled()
  );

  const paymentReference = isViewerAdmin ? (doc.paymentReference ?? "") : "";
  const paymentLog =
    isViewerAdmin && Array.isArray(doc.paymentLog)
      ? doc.paymentLog.map((entry) => ({
          at: entry.at,
          event: entry.event,
          by: entry.by,
          note: entry.note ?? "",
        }))
      : [];

  return {
    orderId: doc.orderId,
    email: doc.email,
    name: doc.name,
    phone: doc.phone ?? "",
    address: doc.address,
    city: doc.city ?? "",
    notes: doc.notes ?? "",
    date: doc.date,
    status: doc.status,
    items,
    subtotal: computedSubtotal,
    deliveryFee,
    deliveryFeeMethod: doc.deliveryFeeMethod || "flat",
    total: roundMoney(doc.total),
    statusHistory,
    cancelledAt: doc.cancelledAt ?? null,
    cancelReason: doc.cancelReason ?? "",
    cancelledBy: doc.cancelledBy ?? null,
    cancellable,
    paymentMethod,
    paymentStatus,
    paymentChannel: doc.paymentChannel ?? "",
    paymentExpiresAt,
    paidAt: doc.paidAt ?? null,
    canPay,
    paymentReference,
    paymentLog,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
