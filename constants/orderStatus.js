export const ORDER_STATUSES = Object.freeze([
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
]);

export const ORDER_STATUS_RANK = Object.freeze({
  pending: 0,
  processing: 1,
  shipped: 2,
  delivered: 3,
});

export const CUSTOMER_CANCELLABLE = Object.freeze(["pending"]);
export const ADMIN_CANCELLABLE = Object.freeze(["pending", "processing"]);

/**
 * Admin status transition rules:
 * - Forward-only: pending -> processing -> shipped -> delivered (skipping allowed)
 * - cancelled is allowed only from pending or processing
 * - delivered and cancelled are final
 */
export function canTransition(from, to) {
  if (from === to) return false;
  if (from === "delivered" || from === "cancelled") return false;
  if (to === "cancelled") return ADMIN_CANCELLABLE.includes(from);
  const fromRank = ORDER_STATUS_RANK[from];
  const toRank = ORDER_STATUS_RANK[to];
  if (fromRank === undefined || toRank === undefined) return false;
  return toRank > fromRank;
}
