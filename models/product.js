import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    altNames: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    labelPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    images: {
      type: [String],
      required: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    model: {
      type: String,
      required: true,
      default: "standard",
      trim: true,
    },
    brand: {
      type: String,
      required: true,
      default: "generic",
      trim: true,
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    specs: {
      type: [
        new mongoose.Schema(
          {
            key: { type: String, required: true, trim: true, maxlength: 50 },
            value: { type: String, required: true, trim: true, maxlength: 200 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Catalog query indexes (category/brand hold canonical names).
productSchema.index({ isAvailable: 1, category: 1, price: 1 });
productSchema.index({ isAvailable: 1, brand: 1 });
productSchema.index({ isAvailable: 1, createdAt: -1 });

const Product = mongoose.model("Product", productSchema);

export default Product;
