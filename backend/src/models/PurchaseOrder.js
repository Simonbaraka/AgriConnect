import mongoose from "mongoose";

const purchaseorderschema = new mongoose.Schema(
  {
    purchaseOrderNumber: {
      type: String,
      required: true,
      unique: true,
    },

    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
    },

    orderDate: {
      type: Date,
      required: true,
      default: Date.now,
    },

    expectedDeliveryDate: {
      type: Date,
    },

    items: [
      {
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
        quantityOrdered: {
          type: Number,
          required: true,
          min: 0.01,
        },
        unitCost: {
          type: Number,
          required: true,
          min: 0,
        },
        lineTotal: {
          type: Number,
          required: false,
        },
      },
    ],

    additionalCosts: [
      {
        category: {
          type: String,
          enum: ["transport", "loading", "offloading", "packaging", "other"],
          required: true,
        },
        description: {
          type: String,
        },
        amount: {
          type: Number,
          required: true,
          min: 0.01,
        },
      },
    ],

    totalProductCost: {
      type: Number,
      required: false,
    },

    totalAdditionalCosts: {
      type: Number,
      default: 0,
    },

    procurementTotal: {
      type: Number,
      required: false,
    },

    status: {
      type: String,
      enum: [
        "Draft",
        "Pending approval",
        "Rejected",
        "Approved",
        "Ordered",
        "Partially received",
        "Received",
        "Cancelled",
      ],
      required: true,
      default: "Draft",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    approval: {
      decision: {
        type: String,
        enum: ["Approved", "Rejected"],
      },
      decidedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      decisionDate: {
        type: Date,
      },
      comments: {
        type: String,
      },
    },

    supplierReference: {
      type: String,
      required: false,
    },

    internalNotes: {
      type: String,
    },

    currency: {
      type: String,
      enum: ["UGX", "USD", "KES", "TZS", "SSP"],
      required: true,
      default: "UGX",
    },

    // Submission history
    submissionHistory: [
      {
        submittedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        submissionDate: {
          type: Date,
          default: Date.now,
        },
        comments: {
          type: String,
          trim: true,
        },
      },
    ],

    // Approval and rejection history
    approvalHistory: [
      {
        decision: {
          type: String,
          enum: ["Approved", "Rejected"],
          required: true,
        },
        decidedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        decisionDate: {
          type: Date,
          default: Date.now,
        },
        comments: {
          type: String,
          trim: true,
        },
      },
    ],
    ordering: {
      orderedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      orderedDate: Date,
      supplierReference: String,
      comments: String,
    },
  },
  {
    timestamps: true,
  },
);

const purchaseOrder = mongoose.model("PurchaseOrder", purchaseorderschema);

export default purchaseOrder;
