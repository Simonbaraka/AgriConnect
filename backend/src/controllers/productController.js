import mongoose from "mongoose";
import Product from "../models/Product.js";
import Supplier from "../models/Supplier.js";
import { Inventory } from "../models/Inventory.js";
import generateProductNumber from "../utils/generateProductNumber.js";

export const createProduct = async (req, res) => {
  let session;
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
    session = await mongoose.startSession();
    session.startTransaction();

    // Find supplier
    const supplier = await Supplier.findById(productSupplier).session(session);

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
    const productNumber = await generateProductNumber(session);

    // Create product
    const [newProduct] = await Product.create(
      [
        {
          productName,
          productCategory,
          productNumber,
          productDescription,
          productUnit,
          productPrice,
          productSupplier,
          isActive: false,
        },
      ],
      { session },
    );

    const [inventory] = await Inventory.create(
      [{ quantityAvailable: 0, product: newProduct._id }],
      { session },
    );

    await session.commitTransaction();
    return res.status(201).json({
      success: true,
      newProduct,
      inventory,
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
  } finally {
    if (session) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }

      await session.endSession();
    }
  }
};

export const getAllProducts = async (req, res) => {
  try {
    const employees = ["owner", "manager", "staff"];
    if (!employees.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to carry out this operation",
      });
    }

    const products = await Product.find().select(
      "productName productCategory productNumber productDescription productUnit productPrice productSupplier isActive",
    );

    const empty = {};
    if (products.length === 0) {
      return res
        .status(200)
        .json({ empty, message: "No Product records found" });
    }

    return res.status(200).json({
      success: true,
      products,
      message: "Products retrieved successfully",
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "An Unexpected error occurred, try again later",
    });
  }
};

export const getProductById = async (req, res) => {
  try {
    const id = req.params.id;
    const employees = ["owner", "manager", "staff"];
    if (!employees.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to carry out this operation",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID format",
      });
    }

    const product = await Product.findById(id).populate(
      "productSupplier",
      "fname lname supplierNumber",
    );
    if (!product) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found" });
    }

    return res.status(200).json({
      success: true,
      product,
      message: "Product retrieved successfully",
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "An Unexpected error occurred, try again later",
    });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const id = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID format",
      });
    }

    // 2. Check user authorization
    const employees = ["owner", "manager", "staff"];

    if (!employees.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to carry out this operation",
      });
    }

    // 3. Find the existing product
    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // 4. Define permitted fields
    const allowedUpdates = {};

    if (req.body.productName !== undefined) {
      allowedUpdates.productName = req.body.productName;
    }

    if (req.body.productCategory !== undefined) {
      allowedUpdates.productCategory = req.body.productCategory;
    }

    if (req.body.productDescription !== undefined) {
      allowedUpdates.productDescription = req.body.productDescription;
    }

    if (req.body.productPrice !== undefined) {
      allowedUpdates.productPrice = req.body.productPrice;
    }

    if (req.body.productUnit !== undefined) {
      allowedUpdates.productUnit = req.body.productUnit;
    }

    if (req.body.productSupplier !== undefined) {
      allowedUpdates.productSupplier = req.body.productSupplier;
    }

    // 5. Check whether there are valid fields to update
    if (Object.keys(allowedUpdates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    // 6. Validate supplier if the supplier is being changed
    if (allowedUpdates.productSupplier !== undefined) {
      const supplierId = allowedUpdates.productSupplier;

      if (!mongoose.Types.ObjectId.isValid(supplierId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid supplier ID format",
        });
      }

      const supplier = await Supplier.findById(supplierId);

      if (!supplier) {
        return res.status(404).json({
          success: false,
          message: "Supplier not found",
        });
      }

      if (
        supplier.registrationStatus !== "Approved" ||
        supplier.isActive !== true
      ) {
        return res.status(400).json({
          success: false,
          message: "Supplier must be approved and active",
        });
      }
    }

    // 7. Update the product
    const productUpdate = await Product.findByIdAndUpdate(id, allowedUpdates, {
      new: true,
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      productUpdate,
      message: "Product data updated successfully",
    });
  } catch (error) {
    console.error("Product update error:", error);

    // 8. Handle duplicate key errors
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A product with this unique value already exists",
      });
    }

    // 9. Handle Mongoose validation errors
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    // 10. Handle unexpected errors
    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred, try again later",
    });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const id = req.params.id;

    // 1. Validate product ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID format",
      });
    }

    // 2. Check user authorization
    const employees = ["owner", "manager", "staff"];

    if (!employees.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to carry out this operation",
      });
    }

    // 3. Find the product
    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // 4. Check whether the product is already deactivated
    if (product.isActive === false) {
      return res.status(200).json({
        success: true,
        message: "Product has already been deactivated",
      });
    }

    // 5. Deactivate the product
    product.isActive = false;

    const deactivatedProduct = await product.save();

    return res.status(200).json({
      success: true,
      deactivatedProduct,
      message: "Product deactivated successfully",
    });
  } catch (error) {
    console.error("Product deactivation error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred, try again later",
    });
  }
};

export const activateProduct = async (req, res) => {
  try {
    const id = req.params.id;

    // 1. Validate product ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID format",
      });
    }

    // 2. Check user authorization
    const employees = ["owner", "manager", "staff"];

    if (!employees.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to activate products",
      });
    }

    // 3. Find the product
    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // 4. Check whether the product is already active
    if (product.isActive === true) {
      return res.status(200).json({
        success: true,
        message: "Product is already active",
      });
    }

    // 5. Check whether the supplier is still approved and active
    const supplier = await Supplier.findById(product.productSupplier);

    if (!supplier) {
      return res.status(400).json({
        success: false,
        message: "Product supplier no longer exists",
      });
    }

    if (
      supplier.registrationStatus !== "Approved" ||
      supplier.isActive !== true
    ) {
      return res.status(400).json({
        success: false,
        message: "Product supplier must be approved and active",
      });
    }

    // 6. Activate the product
    product.isActive = true;

    const activatedProduct = await product.save();

    return res.status(200).json({
      success: true,
      activatedProduct,
      message: "Product activated successfully",
    });
  } catch (error) {
    console.error("Product activation error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred, try again later",
    });
  }
};
