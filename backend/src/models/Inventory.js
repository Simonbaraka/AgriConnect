import mongoose from "mongoose";

const inventorySchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      unique: true,
    },
    quantityAvailable: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },

    referenceQuantity: {
      type: Number,
      min: 0.01,
    },
  },
  {
    timestamps: true,
  },
);

export const Inventory = mongoose.model("Inventory", inventorySchema);
