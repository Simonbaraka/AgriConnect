import mongoose from "mongoose";

const itemsSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true,
  },

  // Original quantities recorded in the Goods Receipt
  originalQuantityDelivered: {
    type: Number,
    required: true,
    min: 0.01,
    validate: {
      validator: function (value) {
        return (
          Math.abs(
            value -
              (this.originalQuantityAccepted + this.originalQuantityRejected),
          ) < 0.000001
        );
      },
      message:
        "Original delivered quantity must equal original accepted quantity plus original rejected quantity",
    },
  },

  originalQuantityAccepted: {
    type: Number,
    required: true,
    min: 0,
  },

  originalQuantityRejected: {
    type: Number,
    required: true,
    min: 0,
  },

  // Proposed corrected quantities
  proposedQuantityDelivered: {
    type: Number,
    required: true,
    min: 0.01,
    validate: {
      validator: function (value) {
        return (
          Math.abs(
            value -
              (this.proposedQuantityAccepted + this.proposedQuantityRejected),
          ) < 0.000001
        );
      },
      message:
        "Proposed delivered quantity must equal proposed accepted quantity plus proposed rejected quantity",
    },
  },

  proposedQuantityAccepted: {
    type: Number,
    required: true,
    min: 0,
  },

  proposedQuantityRejected: {
    type: Number,
    required: true,
    min: 0,
  },
});

const goodsreceiptcorrectionSchema = new mongoose.Schema(
  {
    goodsReceipt: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GoodsReceipt",
      required: true,
    },

    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    reason: {
      type: String,
      trim: true,
      required: true,
    },

    items: {
      type: [itemsSchema],
      required: true,
      validate: {
        validator: function (items) {
          return Array.isArray(items) && items.length > 0;
        },
        message: "At least one correction item is required",
      },
    },

    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    reviewedAt: {
      type: Date,
    },

    reviewNotes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);
goodsreceiptcorrectionSchema.index(
  { goodsReceipt: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "Pending",
    },
  },
);
export const GoodsReceiptCorrection = mongoose.model(
  "GoodsReceiptCorrection",
  goodsreceiptcorrectionSchema,
);
