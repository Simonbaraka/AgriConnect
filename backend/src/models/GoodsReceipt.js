import mongoose from "mongoose";
const goodsReceiptItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true,
  },

  productName: {
    type: String,
    required: true,
  },
  productUnit: {
    type: String,
    required: true,
  },

  quantityDelivered: {
    type: Number,
    required: true,
    min: 0.01,
    validate: {
      validator: function (value) {
        return (
          Math.abs(value - (this.quantityAccepted + this.quantityRejected)) <
          0.000001
        );
      },
      message:
        "Delivered quantity must equal accepted quantity plus rejected quantity",
    },
  },
  quantityAccepted: {
    type: Number,
    required: true,
    min: 0,
  },

  quantityRejected: {
    type: Number,
    required: true,
    min: 0,
  },

  rejectionReason: {
    type: String,
    trim: true,
  },
});
const goodsReceiptSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
    },
    purchaseOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PurchaseOrder",
      required: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
    },
    receiptDate: {
      type: Date,
      required: true,
    },

    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    items: {
      type: [goodsReceiptItemSchema],
      required: true,
      validate: {
        validator: function (items) {
          return Array.isArray(items) && items.length > 0;
        },
        message: "At least one item is required",
      },
    },
    notes: {
      type: String,
      trim: true,
    },
  },

  {
    timestamps: true,
  },
);

export const GoodsReceipt = mongoose.model("GoodsReceipt", goodsReceiptSchema);
