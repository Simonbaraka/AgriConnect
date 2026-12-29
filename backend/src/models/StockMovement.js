import mongoose from "mongoose";

const stockSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    inventory: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: "Inventory",
    },

    movementType: {
      type: String,
      required: true,
      enum: ["stockIn", "stockOut", "adjustment"],
    },

    quantity: {
      type: Number,
      required: true,
      min: 0.01,
    },

    reason: {
      type: String,
      required: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    adjustmentDirection: {
      type: String,
      enum: ["increase", "decrease"],
    },
    goodsReceipt: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GoodsReceipt",
    },
  },
  {
    timestamps: true,
  },
);

export const StockMovement = mongoose.model("StockMovement", stockSchema);
