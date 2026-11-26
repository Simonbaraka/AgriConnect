import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    productName: {
      type: String,
      required: true,
    },
    productNumber: {
      type: String,
      required: true,
      unique: true,
    },
    productCategory: {
      type: String,
      enum: ["Vegetables", "Grains", "Fruits", "Other"],
      required: true,
    },

    productDescription: {
      type: String,
    },

    productUnit: {
      type: String,
      enum: ["kg", "bag", "bunch", "piece", "litre"],
      required: true,
      default: "kg",
    },

    productPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    productSupplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
    },

    isActive: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  { timestamps: true },
);

const Product = mongoose.model("Product", productSchema);
export default Product;
