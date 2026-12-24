import { FLAT_DELIVERY_FEE_LKR } from "../constants/delivery.js";

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Computes the delivery fee for a cart or order.
 * All delivery-fee logic must go through this single function.
 */
// TODO(future): calculate the fee from the customer's location and the shop's location (distance/zone based).
// Plug-in points when implementing location-based delivery fees:
// 1. Add SHOP_LAT, SHOP_LNG (or shop address/zone config) to config/env.js.
// 2. Geocode or resolve the customer `destination` (address/district/coordinates) here.
// 3. Return `{ amount, method: "distance" | "zone" }` rounded to 2 decimals.
export function calculateDeliveryFee({ subtotal = 0, itemCount = 0, destination } = {}) {
  void subtotal;
  void destination;
  if (itemCount <= 0) {
    return { amount: 0, method: "flat" };
  }
  return {
    amount: roundMoney(FLAT_DELIVERY_FEE_LKR),
    method: "flat",
  };
}
