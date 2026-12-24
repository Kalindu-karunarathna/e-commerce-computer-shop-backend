import mongoose from "mongoose";

export const MAX_WISHLIST_ITEMS = 200;

const wishlistItemSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      trim: true,
    },
    addedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false }
);

const wishlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    items: {
      type: [wishlistItemSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length <= MAX_WISHLIST_ITEMS,
        message: `wishlist cannot exceed ${MAX_WISHLIST_ITEMS} items`,
      },
    },
  },
  { timestamps: true }
);

const Wishlist = mongoose.model("Wishlist", wishlistSchema);

export default Wishlist;
