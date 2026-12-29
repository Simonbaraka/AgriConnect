import mongoose, { Mongoose } from "mongoose";

import PurchaseOrder from "../models/PurchaseOrder.js";
import Product from "../models/Product.js";
import Supplier from "../models/Supplier.js";
import User from "../models/User.js";
import generatePurchaseOrderNumber from "../utils/generatePurchaseOrderNumber.js";
import purchaseOrder from "../models/PurchaseOrder.js";

export const CreatePurchaseOrder = async (req, res) => {
  let session;

  try {
    const { supplierId } = req.params;

    const {
      items,
      additionalCosts = [],
      expectedDeliveryDate,
      supplierReference,
      internalNotes,
      currency = "UGX",
    } = req.body;

    if (!mongoose.isValidObjectId(supplierId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid supplier ID",
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();
    console.log("STEP 2: Starting transaction");

    const supplier = await Supplier.findById(supplierId).session(session);
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found",
      });
    }

    if (
      supplier.isActive !== true ||
      supplier.registrationStatus !== "Approved"
    ) {
      return res.status(403).json({
        success: false,
        message: "Supplier must be active and approved",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one product is required",
      });
    }

    // 5. Build purchase order items
    const purchaseOrderItems = [];

    for (const item of items) {
      if (
        !mongoose.isValidObjectId(item.product) ||
        !Number.isFinite(item.quantityOrdered) ||
        item.quantityOrdered <= 0 ||
        !Number.isFinite(item.unitCost) ||
        item.unitCost < 0
      ) {
        throw new Error("Invalid product, quantity or unit cost");
      }

      const product = await Product.findById(item.product).session(session);
      console.log("STEP 4: Product retrieved:", product.productName);
      if (!product) {
        throw new Error(`Product ${item.product} was not found`);
      }

      if (product.isActive !== true) {
        throw new Error(`${product.productName} is inactive`);
      }

      const lineTotal = item.quantityOrdered * item.unitCost;

      purchaseOrderItems.push({
        product: product._id,
        productName: product.productName,
        productUnit: product.productUnit,
        quantityOrdered: item.quantityOrdered,
        unitCost: item.unitCost,
        lineTotal,
      });
    }

    // 6. Calculate product costs
    const totalProductCost = purchaseOrderItems.reduce(
      (total, item) => total + item.lineTotal,
      0,
    );

    // 7. Validate and calculate additional costs
    const allowedCostCategories = [
      "transport",
      "loading",
      "offloading",
      "packaging",
      "other",
    ];

    for (const cost of additionalCosts) {
      if (
        !allowedCostCategories.includes(cost.category) ||
        !Number.isFinite(cost.amount) ||
        cost.amount <= 0
      ) {
        throw new Error("Invalid additional cost information");
      }
    }

    const totalAdditionalCosts = additionalCosts.reduce(
      (total, cost) => total + cost.amount,
      0,
    );

    const procurementTotal = totalProductCost + totalAdditionalCosts;

    // 8. Generate purchase order number
    const purchaseOrderNumber = await generatePurchaseOrderNumber(session);

    // 9. Create purchase order
    const purchaseOrder = new PurchaseOrder({
      purchaseOrderNumber,
      supplier: supplier._id,
      orderDate: new Date(),
      expectedDeliveryDate,
      items: purchaseOrderItems,
      additionalCosts,
      totalProductCost,
      totalAdditionalCosts,
      procurementTotal,
      currency,
      status: "Draft",
      createdBy: req.user._id,
      supplierReference,
      internalNotes,
    });

    await purchaseOrder.save({ session });

    // 10. Commit transaction
    await session.commitTransaction();

    return res.status(201).json({
      success: true,
      message: "Purchase order created successfully",
      data: purchaseOrder,
    });
  } catch (error) {
    if (session?.inTransaction()) {
      await session.abortTransaction();
    }

    console.error("Purchase order creation error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Failed to create purchase order",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

//retrieving all purchase orders
export const getAllPurchaseOrders = async (req, res) => {
  try {
    const allowedUsers = ["owner", "manager", "staff"];

    if (!allowedUsers.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized to access data",
      });
    }

    const getall = await PurchaseOrder.find()
      .select(
        "purchaseOrderNumber supplier orderDate expectedDeliveryDate items additionalCosts totalProductCost totalAdditionalCosts procurementTotal status createdBy approval supplierReference internalNotes currency ",
      )
      .populate("supplier")
      .populate("items.product")
      .populate("createdBy")
      .populate("approval.decidedBy");

    if (getall.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    return res.status(200).json({
      success: true,
      data: getall,
    });
  } catch (error) {
    console.error("Database Error: " + error);
    return res.status(500).json({
      message: error,
    });
  }
};

export const getPurchaseOrderById = async (req, res) => {
  try {
    const allowedUsers = ["owner", "manager", "staff"];
    const id = req.params.id;

    if (!allowedUsers.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized to access data",
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized to access data",
      });
    }

    const get_by_id = await PurchaseOrder.findById(id)
      .populate("supplier")
      .populate("items.product")
      .populate("createdBy")
      .populate("approval.decidedBy");
    if (!get_by_id) {
      return res.status(404).json({
        success: false,
        message: "Purchase-Order not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: get_by_id,
    });
  } catch (error) {
    console.error("Database Error: " + error);
    return res.status(500).json({
      message: error,
    });
  }
};

export const updateDraftPurchaseOrder = async (req, res) => {
  try {
    // 1. Check user permissions
    const allowedUsers = ["owner", "manager", "staff"];

    if (!allowedUsers.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized to access data",
      });
    }

    // 2. Validate Purchase Order ID
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Purchase Order ID",
      });
    }

    // 3. Find Purchase Order
    const puchaseOrderID = await PurchaseOrder.findById(id);

    if (!puchaseOrderID) {
      return res.status(404).json({
        success: false,
        message: "Purchase Order not found",
      });
    }

    // 4. Only Draft Purchase Orders can be updated
    if (puchaseOrderID.status !== "Draft") {
      return res.status(403).json({
        success: false,
        message: "Cannot update a Purchase Order with this status",
      });
    }

    const allowedUpdates = {};

    // 5. Validate a new supplier only if supplied
    if (req.body.supplier !== undefined) {
      if (!mongoose.isValidObjectId(req.body.supplier)) {
        return res.status(400).json({
          success: false,
          message: "Invalid Supplier ID",
        });
      }

      const newSupplier = await Supplier.findById(req.body.supplier);

      if (!newSupplier) {
        return res.status(404).json({
          success: false,
          message: "Supplier not found",
        });
      }

      if (
        newSupplier.isActive !== true ||
        newSupplier.registrationStatus !== "Approved"
      ) {
        return res.status(400).json({
          success: false,
          message: "Supplier must be active and approved",
        });
      }

      allowedUpdates.supplier = newSupplier._id;
    }

    // 6. Initialise existing product items and totals
    let updatedItems = puchaseOrderID.items || [];
    let totalProductCost = puchaseOrderID.totalProductCost || 0;

    // 7. Product Updates
    if (req.body.items !== undefined) {
      if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
        return res.status(400).json({
          success: false,
          message: "At least one product is required",
        });
      }

      const validatedItems = [];

      for (const item of req.body.items) {
        if (
          !item ||
          !mongoose.isValidObjectId(item.product) ||
          !Number.isFinite(item.quantityOrdered) ||
          item.quantityOrdered <= 0 ||
          !Number.isFinite(item.unitCost) ||
          item.unitCost < 0
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid product ID, quantity or unit cost",
          });
        }

        const product = await Product.findById(item.product);

        if (!product) {
          return res.status(404).json({
            success: false,
            message: "Product not found",
          });
        }

        if (product.isActive !== true) {
          return res.status(400).json({
            success: false,
            message: `${product.productName} is inactive`,
          });
        }

        const lineTotal = item.quantityOrdered * item.unitCost;

        validatedItems.push({
          product: product._id,
          productName: product.productName,
          productUnit: product.productUnit,
          quantityOrdered: item.quantityOrdered,
          unitCost: item.unitCost,
          lineTotal,
        });
      }

      updatedItems = validatedItems;

      totalProductCost = updatedItems.reduce(
        (total, item) => total + item.lineTotal,
        0,
      );

      allowedUpdates.items = updatedItems;
    }

    // 8. Additional Cost Updates
    let updatedAdditionalCosts = puchaseOrderID.additionalCosts || [];

    let totalAdditionalCosts = puchaseOrderID.totalAdditionalCosts || 0;

    if (req.body.additionalCosts !== undefined) {
      if (!Array.isArray(req.body.additionalCosts)) {
        return res.status(400).json({
          success: false,
          message: "Additional costs must be an array",
        });
      }

      const allowedCostCategories = [
        "transport",
        "loading",
        "offloading",
        "packaging",
        "other",
      ];

      for (const cost of req.body.additionalCosts) {
        if (
          !cost ||
          !allowedCostCategories.includes(cost.category) ||
          !Number.isFinite(cost.amount) ||
          cost.amount <= 0
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid additional cost information",
          });
        }
      }

      updatedAdditionalCosts = req.body.additionalCosts;

      totalAdditionalCosts = updatedAdditionalCosts.reduce(
        (total, cost) => total + cost.amount,
        0,
      );

      allowedUpdates.additionalCosts = updatedAdditionalCosts;
    }

    // 9. Recalculate totals when products or costs change
    if (
      req.body.items !== undefined ||
      req.body.additionalCosts !== undefined
    ) {
      allowedUpdates.totalProductCost = totalProductCost;
      allowedUpdates.totalAdditionalCosts = totalAdditionalCosts;

      allowedUpdates.procurementTotal = totalProductCost + totalAdditionalCosts;
    }

    // 10. Update other permitted fields
    if (req.body.expectedDeliveryDate !== undefined) {
      const deliveryDate = new Date(req.body.expectedDeliveryDate);

      if (Number.isNaN(deliveryDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid expected delivery date",
        });
      }

      allowedUpdates.expectedDeliveryDate = deliveryDate;
    }

    if (req.body.currency !== undefined) {
      const allowedCurrencies = ["UGX", "USD", "KES", "TZS", "SSP"];

      if (!allowedCurrencies.includes(req.body.currency)) {
        return res.status(400).json({
          success: false,
          message: "Invalid currency",
        });
      }

      allowedUpdates.currency = req.body.currency;
    }

    if (req.body.internalNotes !== undefined) {
      allowedUpdates.internalNotes = req.body.internalNotes;
    }

    // 11. Ensure there is something to update
    if (Object.keys(allowedUpdates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    // 12. Save updated Purchase Order
    Object.assign(puchaseOrderID, allowedUpdates);

    const updatedFields = await puchaseOrderID.save();

    return res.status(200).json({
      success: true,
      data: updatedFields,
      message: "Purchase Order updated successfully",
    });
  } catch (error) {
    console.error("Purchase Order Update Error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A duplicate value already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

//This method helps in order subsmission for approval by (manager or owner)
export const submitPurchaseOrder = async (req, res) => {
  let session;

  try {
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Purchase Order ID",
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    // Helper for handling validation errors
    const abortWithError = async (statusCode, message) => {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }

      return res.status(statusCode).json({
        success: false,
        message,
      });
    };

    // Find Purchase Order
    const purchaseOrderID = await PurchaseOrder.findById(id).session(session);

    if (!purchaseOrderID) {
      return await abortWithError(404, "Purchase Order not found");
    }

    if (purchaseOrderID.status !== "Draft") {
      return await abortWithError(
        400,
        "Only Draft Purchase Orders can be submitted for approval",
      );
    }

    // Validate Supplier
    const supplier = await Supplier.findById(purchaseOrderID.supplier).session(
      session,
    );

    if (!supplier) {
      return await abortWithError(404, "Supplier not found");
    }

    if (supplier.registrationStatus !== "Approved") {
      return await abortWithError(
        400,
        "Supplier must be approved before submitting a Purchase Order",
      );
    }

    if (supplier.isActive !== true) {
      return await abortWithError(400, "Supplier is inactive");
    }

    // Validate Purchase Order Items
    if (purchaseOrderID.items.length === 0) {
      return await abortWithError(400, "Items list must have items in it");
    }

    for (const item of purchaseOrderID.items) {
      const product = await Product.findById(item.product).session(session);

      if (!product) {
        return await abortWithError(404, "Product not found");
      }

      if (product.isActive !== true) {
        return await abortWithError(400, "Product not active");
      }

      if (
        !Number.isFinite(item.quantityOrdered) ||
        item.quantityOrdered <= 0 ||
        !Number.isFinite(item.unitCost) ||
        item.unitCost < 0
      ) {
        return await abortWithError(
          400,
          "Quantity must be greater than 0 and unit cost must be a valid non-negative number",
        );
      }

      // Recalculate item total
      item.lineTotal = item.quantityOrdered * item.unitCost;
    }

    // Recalculate Purchase Order totals
    purchaseOrderID.totalProductCost = purchaseOrderID.items.reduce(
      (total, item) => total + item.lineTotal,
      0,
    );

    purchaseOrderID.totalAdditionalCosts =
      purchaseOrderID.additionalCosts.reduce(
        (total, cost) => total + cost.amount,
        0,
      );

    purchaseOrderID.procurementTotal =
      purchaseOrderID.totalProductCost + purchaseOrderID.totalAdditionalCosts;

    // Prepare optional submission comments
    const comments =
      typeof req.body.comments === "string" ? req.body.comments.trim() : "";

    // Record submission history
    purchaseOrderID.submissionHistory.push({
      submittedBy: req.user._id,
      submissionDate: new Date(),
      comments: comments,
    });

    // Update Purchase Order status
    purchaseOrderID.status = "Pending approval";

    // Save changes within transaction
    await purchaseOrderID.save({ session });

    // Commit transaction
    await session.commitTransaction();

    return res.status(200).json({
      success: true,
      message: "Purchase Order submitted successfully for approval",
      data: purchaseOrderID,
    });
  } catch (error) {
    // Abort transaction if an unexpected error occurs
    if (session?.inTransaction()) {
      await session.abortTransaction();
    }

    console.error("Purchase Order Submission Error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A duplicate value already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  } finally {
    // Always close the session
    if (session) {
      await session.endSession();
    }
  }
};

export const approvePurchaseOrder = async (req, res) => {
  try {
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Purchase Order ID",
      });
    }

    const purchaseOrder = await PurchaseOrder.findById(id);

    if (!purchaseOrder) {
      return res.status(404).json({
        success: false,
        message: "Purchase Order not found",
      });
    }

    if (purchaseOrder.status !== "Pending approval") {
      return res.status(400).json({
        success: false,
        message: "Only purchase orders pending approval can be reviewed",
      });
    }

    const { decision, comments } = req.body || {};

    const allowedDecisions = ["Approved", "Rejected"];

    if (!allowedDecisions.includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Decision must be Approved or Rejected",
      });
    }

    if (decision === "Approved") {
      purchaseOrder.status = "Approved";
    } else if (decision === "Rejected") {
      purchaseOrder.status = "Draft";
    }

    const decisionDate = new Date();
    purchaseOrder.approval = {
      decision: decision,
      decidedBy: req.user._id,
      decisionDate,
      comments: comments,
    };

    purchaseOrder.approvalHistory.push({
      decision: decision,
      decidedBy: req.user._id,
      decisionDate,
      comments: comments,
    });

    await purchaseOrder.save();

    return res.status(200).json({
      success: true,
      message:
        decision === "Approved"
          ? "Purchase Order approved successfully"
          : "Purchase Order rejected successfully",
      data: purchaseOrder,
    });
  } catch (error) {
    console.error("Purchase Order Approval Error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A duplicate value already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const confirmPurchaseOrder = async (req, res) => {
  try {
    const id = req.params.id;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Purchase Order ID",
      });
    }

    const purchaseOrder = await PurchaseOrder.findById(id);
    if (!purchaseOrder) {
      return res.status(404).json({
        success: false,
        message: "Purchase Order not found",
      });
    }

    if (purchaseOrder.status !== "Approved") {
      return res.status(400).json({
        success: false,
        message: "Only approved Purchase Orders can be confirmed as ordered",
      });
    }

    const { supplierReference, comments } = req.body || {};
    purchaseOrder.ordering = {
      orderedBy: req.user._id,
      orderedDate: new Date(),
      supplierReference: supplierReference,
      comments: comments,
    };

    purchaseOrder.status = "Ordered";
    await purchaseOrder.save();
    return res.status(200).json({
      success: true,
      message: "Purchase Order confirmed as ordered successfully",
      data: purchaseOrder,
    });
  } catch (error) {
    console.error("Purchase Order Error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A duplicate value already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
