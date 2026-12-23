import Order from "../models/order.js";
import { CUSTOMER_CANCELLABLE, ORDER_STATUSES } from "../constants/orderStatus.js";
import { isAdmin } from "../middleware/auth.js";
import { escapeRegex } from "../utils/slug.js";
import { HttpError } from "../utils/httpError.js";
import {
  cancelOrder,
  placeOrder,
  updateOrderStatusAdmin,
} from "../services/orderService.js";
import { orderToJSON } from "../services/orderView.js";

export async function createOrder(req, res) {
  const order = await placeOrder(req.user, req.body);
  res.status(201).json({
    message: "order placed successfully",
    orderId: order.orderId,
    order: orderToJSON(order, req.user),
  });
}

export async function getOrders(req, res) {
  const { page, limit, status } = req.validatedQuery;
  const filter = { email: req.user.email };
  if (status) filter.status = status;

  const [docs, total] = await Promise.all([
    Order.find(filter)
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  res.json({
    items: docs.map((doc) => orderToJSON(doc, req.user)),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
}

export async function getAllOrders(req, res) {
  const { page, limit, status, q } = req.validatedQuery;
  const filter = {};
  if (status) filter.status = status;
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { orderId: rx },
      { email: rx },
      { name: rx },
      { phone: rx },
    ];
  }

  const [docs, total, countRows] = await Promise.all([
    Order.find(filter)
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter),
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  for (const row of countRows) {
    if (row._id in counts) counts[row._id] = row.count;
  }

  res.json({
    items: docs.map((doc) => orderToJSON(doc, req.user)),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    counts,
  });
}

export async function getOrderById(req, res) {
  const { orderId } = req.params;
  const order = await Order.findOne({ orderId }).lean();

  if (!order || (!isAdmin(req) && order.email !== req.user.email)) {
    throw new HttpError(404, "order not found");
  }

  res.json(orderToJSON(order, req.user));
}

export async function cancelOrderByCustomer(req, res) {
  const { orderId } = req.params;
  const reason = req.body.reason ?? "";

  const order = await cancelOrder({
    orderId,
    by: "customer",
    allowedFrom: CUSTOMER_CANCELLABLE,
    ownerEmail: req.user.email,
    reason,
  });

  res.json({
    message: "order cancelled",
    order: orderToJSON(order, req.user),
  });
}

export async function UpdateOrderStatus(req, res) {
  const { orderId } = req.params;
  const { status, notes } = req.body;

  const order = await updateOrderStatusAdmin({
    orderId,
    nextStatus: status,
    notes,
  });

  res.json({
    message: "order updated successfully",
    order: orderToJSON(order, req.user),
  });
}
