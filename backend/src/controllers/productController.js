import mongoose from "mongoose";
import Product from "../models/Product.js";
import Supplier from "../models/Supplier.js";
import generateProductNumber from "../utils/generateProductNumber.js";

export const createProduct = async (req, res) => {
  try {
    const {
      productName,
      productCategory,
      productDescription,
      productUnit,
      productPrice,
      productSupplier,
    } = req.body;

    if (
      !productName?.trim() ||
      !productCategory ||
      !productUnit ||
      productPrice === undefined ||
      productPrice === null ||
      productSupplier === undefined ||
      productSupplier === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required product details",
      });
    }

    // Validate product price
    if (
      typeof productPrice !== "number" ||
      !Number.isFinite(productPrice) ||
      productPrice < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Product price must be a valid non-negative number",
      });
    }

    // Validate supplier ID
    if (!mongoose.Types.ObjectId.isValid(productSupplier)) {
      return res.status(400).json({
        success: false,
        message: "Invalid supplier ID format",
      });
    }

    // Check user authorization
    const allowedUsers = ["owner", "manager", "staff"];

    if (!allowedUsers.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to register products",
      });
    }

    // Find supplier
    const supplier = await Supplier.findById(productSupplier);

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found",
      });
    }

    // Check supplier approval and active status
    if (
      supplier.registrationStatus !== "Approved" ||
      supplier.isActive !== true
    ) {
      return res.status(400).json({
        success: false,
        message: "Supplier must be approved and active",
      });
    }

    // Generate product number
    const productNumber = await generateProductNumber();

    // Create product
    const newProduct = await Product.create({
      productName,
      productCategory,
      productNumber,
      productDescription,
      productUnit,
      productPrice,
      productSupplier,
      isActive: false,
    });

    return res.status(201).json({
      success: true,
      newProduct,
      message: "Product created successfully",
    });
  } catch (error) {
    console.error("Product creation error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Product number already exists",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }
    return res.status(500).json({
      success: false,
      message: "Failed to create product",
    });
  }
};
