import Counter from "../models/counter.js";
import Order from "../models/order.js";

export const ORDER_COUNTER_ID = "order";

export async function getHighestOrderNumber() {
  const rows = await Order.aggregate([
    { $match: { orderId: { $regex: /^ORD\d+$/ } } },
    { $project: { num: { $toInt: { $substrBytes: ["$orderId", 3, -1] } } } },
    { $group: { _id: null, max: { $max: "$num" } } },
  ]);
  return rows[0]?.max ?? 0;
}

export async function seedOrderCounterIfMissing() {
  const maxExisting = await getHighestOrderNumber();
  try {
    await Counter.create({ _id: ORDER_COUNTER_ID, seq: maxExisting });
    return { created: true, seq: maxExisting };
  } catch (err) {
    // Another concurrent caller seeded the counter first.
    if (err?.code === 11000) {
      return { created: false, seq: maxExisting };
    }
    throw err;
  }
}

export function formatOrderId(seq) {
  return `ORD${String(seq).padStart(6, "0")}`;
}

export async function nextOrderId() {
  let counter = await Counter.findOneAndUpdate(
    { _id: ORDER_COUNTER_ID },
    { $inc: { seq: 1 } },
    { new: true }
  );

  if (!counter) {
    await seedOrderCounterIfMissing();
    counter = await Counter.findOneAndUpdate(
      { _id: ORDER_COUNTER_ID },
      { $inc: { seq: 1 } },
      { new: true }
    );
  }

  return formatOrderId(counter.seq);
}
