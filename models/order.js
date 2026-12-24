import mongoose from "mongoose";
import { ORDER_STATUSES } from "../constants/orderStatus.js";
import {
  PAYMENT_LOG_ACTORS,
  PAYMENT_LOG_EVENTS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from "../constants/payment.js";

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

const paymentLogSchema = new mongoose.Schema(
  {
    at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    event: {
      type: String,
      required: true,
      enum: PAYMENT_LOG_EVENTS,
    },
    by: {
      type: String,
      required: true,
      enum: PAYMENT_LOG_ACTORS,
    },
    note: {
      type: String,
      default: "",
      maxlength: 300,
    },
  },
  { _id: false }
);

const emailSentSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
    },
    at: {
      type: Date,
      required: true,
      default: Date.now,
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
    city: {
      type: String,
      trim: true,
      maxlength: 60,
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
      enum: ["customer", "admin", "system", null],
      default: null,
    },
    stockRestored: {
      type: Boolean,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
    },
    paymentChannel: {
      type: String,
      default: "",
    },
    paymentReference: {
      type: String,
      default: "",
    },
    paymentExpiresAt: {
      type: Date,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    paymentAttempts: {
      type: Number,
      default: 0,
    },
    paymentRefs: {
      type: [String],
      default: [],
    },
    paymentLog: {
      type: [paymentLogSchema],
      default: [],
    },
    emailsSent: {
      type: [emailSentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ email: 1, date: -1 });
orderSchema.index({ status: 1, date: -1 });
orderSchema.index({ paymentStatus: 1, date: -1 });
orderSchema.index({
  paymentMethod: 1,
  status: 1,
  paymentStatus: 1,
  paymentExpiresAt: 1,
});

const Order = mongoose.model("Order", orderSchema);

export default Order;
