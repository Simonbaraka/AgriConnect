import mongoose from "mongoose";
const supplierSchema = new mongoose.Schema(
  {
    fname: {
      type: String,
      required: true,
    },

    lname: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    contact: {
      type: String,
      required: true,
    },
    supplierType: {
      type: String,
      enum: ["Individual", "Cooperative", "Business"],
      required: true,
    },
    supplierNumber: {
      type: String,
      required: true,
      unique: true,
    },
    country: {
      type: String,
      required: true,
      default: "Uganda",
    },

    address: {
      type: String,
      required: true,
    },

    registrationStatus: {
      type: String,
      required: true,
      default: "Pending",
      enum: ["Pending", "Approved", "Rejected"],
    },

    productSupplied: {
      type: [String],
      required: true,
    },

    isActive: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

const Supplier = mongoose.model("Supplier", supplierSchema);
export default Supplier;
