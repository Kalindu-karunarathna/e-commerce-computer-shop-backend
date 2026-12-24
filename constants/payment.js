export const PAYMENT_METHODS = Object.freeze(["cod", "payhere"]);

export const PAYMENT_STATUSES = Object.freeze([
  "unpaid",
  "paid",
  "failed",
  "refund_due",
  "refunded",
  "chargeback",
]);

export const PAYMENT_LOG_EVENTS = Object.freeze([
  "initiated",
  "notify_paid",
  "notify_pending",
  "notify_failed",
  "notify_cancelled",
  "notify_chargeback",
  "amount_mismatch",
  "manual_paid",
  "manual_refunded",
  "refund_due",
  "expired",
  "cod_collected",
]);

export const PAYMENT_LOG_ACTORS = Object.freeze([
  "system",
  "customer",
  "admin",
  "payhere",
]);

export const PAYMENT_REQUIRED_STATUSES = Object.freeze([
  "processing",
  "shipped",
  "delivered",
]);
