import mongoose from "mongoose";

export const MAX_CART_LINES = 50;
export const MAX_CART_LINE_QTY = 100;

const cartItemSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: MAX_CART_LINE_QTY,
      validate: {
        validator: Number.isInteger,
        message: "quantity must be an integer",
      },
    },
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length <= MAX_CART_LINES,
        message: `cart cannot exceed ${MAX_CART_LINES} distinct items`,
      },
    },
  },
  { timestamps: true }
);

const Cart = mongoose.model("Cart", cartSchema);

export default Cart;
