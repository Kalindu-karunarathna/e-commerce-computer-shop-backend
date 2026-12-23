import mongoose from "mongoose";
import { ORDER_STATUSES } from "../constants/orderStatus.js";

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
      enum: ORDER_STATUSES,
    },
    at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    by: {
      type: String,
      required: true,
      enum: ["system", "customer", "admin"],
    },
    note: {
      type: String,
      default: "",
      maxlength: 300,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      required: true,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    subtotal: {
      type: Number,
      min: 0,
    },
    deliveryFee: {
      type: Number,
      min: 0,
      default: 0,
    },
    deliveryFeeMethod: {
      type: String,
      default: "flat",
    },
    total: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      required: true,
      enum: ORDER_STATUSES,
      default: "pending",
    },
    phone: {
      type: String,
      required: false,
    },
    notes: {
      type: String,
      required: false,
    },
    items: [
      {
        productId: {
          type: String,
          required: true,
        },
        name: {
          type: String,
          required: true,
        },
        price: {
          type: Number,
          required: true,
          min: 0,
        },
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
        image: {
          type: String,
          required: true,
        },
      },
    ],
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancelReason: {
      type: String,
      default: "",
      maxlength: 300,
    },
    cancelledBy: {
      type: String,
      enum: ["customer", "admin", null],
      default: null,
    },
    stockRestored: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ email: 1, date: -1 });
orderSchema.index({ status: 1, date: -1 });

const Order = mongoose.model("Order", orderSchema);

export default Order;
