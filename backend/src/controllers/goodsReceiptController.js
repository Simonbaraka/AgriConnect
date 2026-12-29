import mongoose from "mongoose";
import purchaseOrder from "../models/PurchaseOrder.js";
import { Inventory } from "../models/Inventory.js";
import { StockMovement } from "../models/StockMovement.js";
import { GoodsReceiptCorrection } from "../models/GoodsReceiptCorrection.js";
import { GoodsReceipt } from "../models/GoodsReceipt.js";
import generateGoodsReceiptNumber from "../utils/generateGoodsReceiptNumber.js";

export const createGoodsReceipt = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "Invalid PurchaseOrder ID",
      });
    }
    const purchaseOrderId = await purchaseOrder.findById(id).session(session);
    if (!purchaseOrderId) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Purchase Order not found",
      });
    }
    if (
      purchaseOrderId.status !== "Ordered" &&
      purchaseOrderId.status !== "Partially received"
    ) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message:
          "Goods can only be received for Ordered or Partially received Purchase Orders",
      });
    }

    const { supplier } = req.body;

    if (
      !mongoose.isValidObjectId(supplier) ||
      !purchaseOrderId.supplier.equals(supplier)
    ) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message:
          "The supplied supplier does not match the Purchase Order supplier",
      });
    }

    const { receiptDate } = req.body;
    if (!receiptDate || receiptDate !== Date.now) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Receipt date must be provided",
      });
    }

    const parsedReceiptDate = new Date(receiptDate);

    if (Number.isNaN(parsedReceiptDate.getTime())) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "Invalid receipt date",
      });
    }

    const { items } = req.body;

    if (!Array.isArray(items)) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "Items must be provided as an array",
      });
    }

    if (items.length === 0) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "At least one item is required",
      });
    }

    for (const item of items) {
      if (!item || !mongoose.isValidObjectId(item.product)) {
        await session.abortTransaction();

        return res.status(400).json({
          success: false,
          message: "Invalid receipt item or Product ID",
        });
      }

      if (
        !Number.isFinite(item.quantityDelivered) ||
        !Number.isFinite(item.quantityAccepted) ||
        !Number.isFinite(item.quantityRejected) ||
        item.quantityDelivered <= 0 ||
        item.quantityAccepted < 0 ||
        item.quantityRejected < 0
      ) {
        await session.abortTransaction();

        return res.status(400).json({
          success: false,
          message:
            "Invalid quantities. Delivered quantity must be greater than zero, while accepted and rejected quantities cannot be negative.",
        });
      }

      if (
        Math.abs(
          item.quantityDelivered -
            (item.quantityAccepted + item.quantityRejected),
        ) >= 0.000001
      ) {
        await session.abortTransaction();

        return res.status(400).json({
          success: false,
          message:
            "Delivered quantity must equal accepted quantity plus rejected quantity",
        });
      }

      if (item.quantityRejected > 0 && !item.rejectionReason?.trim()) {
        await session.abortTransaction();

        return res.status(400).json({
          success: false,
          message: "A rejection reason is required when goods are rejected",
        });
      }

      const productExists = purchaseOrderId.items.some((poItem) =>
        poItem.product.equals(item.product),
      );

      if (!productExists) {
        await session.abortTransaction();

        return res.status(400).json({
          success: false,
          message: "This product does not belong to the Purchase Order",
        });
      }
    }

    const previousReceipts = await GoodsReceipt.find({
      purchaseOrder: purchaseOrderId._id,
    }).session(session);

    const previouslyAccepted = {};
    const previouslyDelivered = {};

    for (const receipt of previousReceipts) {
      for (const item of receipt.items) {
        const productId = item.product.toString();

        previouslyAccepted[productId] =
          (previouslyAccepted[productId] || 0) + item.quantityAccepted;

        previouslyDelivered[productId] =
          (previouslyDelivered[productId] || 0) + item.quantityDelivered;
      }
    }
    const acceptedInCurrentReceipt = {};
    const deliveredInCurrentReceipt = {};
    const receiptItems = [];

    for (const item of items) {
      const productId = item.product.toString();

      const previouslyAcceptedQuantity = previouslyAccepted[productId] || 0;

      const acceptedEarlierInThisReceipt =
        acceptedInCurrentReceipt[productId] || 0;

      const previouslyDeliveredQuantity = previouslyDelivered[productId] || 0;

      const deliveredEarlierInThisReceipt =
        deliveredInCurrentReceipt[productId] || 0;

      const totalOrderedQuantity = purchaseOrderId.items
        .filter((poItem) => poItem.product.equals(item.product))
        .reduce((total, poItem) => total + poItem.quantityOrdered, 0);

      const remainingQuantity =
        totalOrderedQuantity -
        previouslyAcceptedQuantity -
        acceptedEarlierInThisReceipt;

      const remainingDeliverableQuantity =
        totalOrderedQuantity -
        previouslyDeliveredQuantity -
        deliveredEarlierInThisReceipt;

      if (item.quantityDelivered > remainingDeliverableQuantity + 0.000001) {
        await session.abortTransaction();

        return res.status(400).json({
          success: false,
          message: `Delivered quantity exceeds the remaining ordered quantity for product ${productId}`,
        });
      }

      if (item.quantityAccepted > remainingQuantity + 0.000001) {
        await session.abortTransaction();

        return res.status(400).json({
          success: false,
          message: `Accepted quantity exceeds the remaining ordered quantity for product ${productId}`,
        });
      }

      acceptedInCurrentReceipt[productId] =
        acceptedEarlierInThisReceipt + item.quantityAccepted;

      deliveredInCurrentReceipt[productId] =
        deliveredEarlierInThisReceipt + item.quantityDelivered;

      const poItem = purchaseOrderId.items.find((poItem) =>
        poItem.product.equals(item.product),
      );

      receiptItems.push({
        product: item.product,
        productName: poItem.productName,
        productUnit: poItem.productUnit,
        quantityDelivered: item.quantityDelivered,
        quantityAccepted: item.quantityAccepted,
        quantityRejected: item.quantityRejected,
        rejectionReason: item.rejectionReason?.trim(),
      });
    }

    // Generate a unique Goods Receipt number
    const receiptNumber = await generateGoodsReceiptNumber(session);

    // Create the Goods Receipt document
    const { notes } = req.body;

    const newGoodsReceipt = new GoodsReceipt({
      receiptNumber,
      purchaseOrder: purchaseOrderId._id,
      supplier: purchaseOrderId.supplier,
      receiptDate: parsedReceiptDate,
      receivedBy: req.user._id,
      items: receiptItems,
      notes,
    });

    // Save the Goods Receipt within the transaction
    await newGoodsReceipt.save({ session });

    const stockMovements = [];
    for (const item of newGoodsReceipt.items) {
      // Rejected goods must not increase inventory
      if (item.quantityAccepted === 0) {
        continue;
      }

      const inventory = await Inventory.findOneAndUpdate(
        { product: item.product },
        {
          $inc: {
            quantityAvailable: item.quantityAccepted,
          },
        },
        {
          new: true,
          session,
        },
      );

      if (!inventory) {
        await session.abortTransaction();

        return res.status(500).json({
          success: false,
          message: `Inventory record not found for product ${item.product}`,
        });
      }

      stockMovements.push({
        product: item.product,
        inventory: inventory._id,
        movementType: "stockIn",
        quantity: item.quantityAccepted,
        reason: `Goods received under ${newGoodsReceipt.receiptNumber}`,
        performedBy: req.user._id,
        goodsReceipt: newGoodsReceipt._id,
      });
    }

    if (stockMovements.length > 0) {
      await StockMovement.insertMany(stockMovements, { session });
    }

    const cumulativeAccepted = {};

    for (const productId in previouslyAccepted) {
      cumulativeAccepted[productId] = previouslyAccepted[productId];
    }

    for (const productId in acceptedInCurrentReceipt) {
      cumulativeAccepted[productId] =
        (cumulativeAccepted[productId] || 0) +
        acceptedInCurrentReceipt[productId];
    }

    const orderedQuantities = {};

    for (const item of purchaseOrderId.items) {
      const productId = item.product.toString();

      orderedQuantities[productId] =
        (orderedQuantities[productId] || 0) + item.quantityOrdered;
    }

    const allItemsReceived = Object.entries(orderedQuantities).every(
      ([productId, orderedQuantity]) => {
        const acceptedQuantity = cumulativeAccepted[productId] || 0;

        return acceptedQuantity >= orderedQuantity - 0.000001;
      },
    );

    const anyItemsReceived = Object.values(cumulativeAccepted).some(
      (quantity) => quantity > 0,
    );

    if (allItemsReceived) {
      purchaseOrderId.status = "Received";
    } else if (anyItemsReceived) {
      purchaseOrderId.status = "Partially received";
    }

    await purchaseOrderId.save({ session });

    await session.commitTransaction();

    return res.status(201).json({
      success: true,
      message: "Goods Receipt created successfully",
      data: newGoodsReceipt,
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error("Goods Receipt Error:", error);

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
    await session.endSession();
  }
};

export const getAllGoodsReceipts = async (req, res) => {
  try {
    const goodsReceipts = await GoodsReceipt.find()
      .populate("purchaseOrder")
      .populate("supplier")
      .populate("receivedBy")
      .populate("items.product")
      .sort({ createdAt: -1 });

    if (goodsReceipts.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        message: "Empty receipt ",
      });
    }

    return res.status(200).json({
      success: true,
      data: goodsReceipts,
      message: "GoodsReceipt retrieved successfully",
    });
  } catch (error) {
    console.error("Goods Receipt Error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};

export const getgoodsReceiptsByID = async (req, res) => {
  try {
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({
        success: false,
        message: "Invalid Goods Receipt ID",
      });
    }

    const getgoodsReceiptID = await GoodsReceipt.findById(id)
      .populate("purchaseOrder")
      .populate("supplier")
      .populate("receivedBy")
      .populate("items.product");
    if (!getgoodsReceiptID) {
      return res
        .status(404)
        .json({ success: false, message: "GoodsReceipt ID not found" });
    }

    return res.status(200).json({
      success: true,
      data: getgoodsReceiptID,
      message: "GoodReceipt retrieved successfully",
    });
  } catch (error) {
    console.error("Goods Receipt Error:", error);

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

export const requestGoodsReceiptCorrection = async (req, res) => {
  try {
    const id = req.params.id;

    const { reason, items } = req.body;

    if (typeof reason !== "string" || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Reason must be provided",
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Goods Receipt ID",
      });
    }

    const goodsreceipt = await GoodsReceipt.findById(id);

    if (!goodsreceipt) {
      return res.status(404).json({
        success: false,
        message: "Goods Receipt not found",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one correction item is required",
      });
    }

    const validatedItems = [];

    for (const item of items) {
      if (
        !item ||
        !mongoose.isValidObjectId(item.product) ||
        !Number.isFinite(item.proposedQuantityDelivered) ||
        !Number.isFinite(item.proposedQuantityAccepted) ||
        !Number.isFinite(item.proposedQuantityRejected) ||
        item.proposedQuantityDelivered <= 0 ||
        item.proposedQuantityAccepted < 0 ||
        item.proposedQuantityRejected < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid product ID or proposed quantities",
        });
      }

      if (
        Math.abs(
          item.proposedQuantityDelivered -
            (item.proposedQuantityAccepted + item.proposedQuantityRejected),
        ) >= 0.000001
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Proposed delivered quantity must equal proposed accepted quantity plus proposed rejected quantity",
        });
      }

      const originalItem = goodsreceipt.items.find((receiptItem) =>
        receiptItem.product.equals(item.product),
      );

      if (!originalItem) {
        return res.status(400).json({
          success: false,
          message: "Product does not belong to this Goods Receipt",
        });
      }

      if (
        Math.abs(
          item.proposedQuantityDelivered - originalItem.quantityDelivered,
        ) >= 0.000001
      ) {
        return res.status(400).json({
          success: false,
          message: "Proposed delivered quantity must remain unchanged",
        });
      }

      const alreadyAdded = validatedItems.some((correctionItem) =>
        correctionItem.product.equals(item.product),
      );

      if (alreadyAdded) {
        return res.status(400).json({
          success: false,
          message: "A product can only appear once in a correction request",
        });
      }

      if (
        item.proposedQuantityAccepted === originalItem.quantityAccepted &&
        item.proposedQuantityRejected === originalItem.quantityRejected
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Proposed quantities must differ from the original quantities",
        });
      }

      validatedItems.push({
        product: originalItem.product,

        originalQuantityDelivered: originalItem.quantityDelivered,
        originalQuantityAccepted: originalItem.quantityAccepted,
        originalQuantityRejected: originalItem.quantityRejected,

        proposedQuantityDelivered: item.proposedQuantityDelivered,
        proposedQuantityAccepted: item.proposedQuantityAccepted,
        proposedQuantityRejected: item.proposedQuantityRejected,
      });
    }

    const pendingCorrection = await GoodsReceiptCorrection.findOne({
      goodsReceipt: id,
      status: "Pending",
    });

    if (pendingCorrection) {
      return res.status(409).json({
        success: false,
        message:
          "A correction request is already pending for this Goods Receipt",
      });
    }

    const correction = new GoodsReceiptCorrection({
      goodsReceipt: goodsreceipt._id,
      requestedBy: req.user._id,
      reason: reason.trim(),
      items: validatedItems,
    });

    await correction.save();

    return res.status(201).json({
      success: true,
      message: "Goods Receipt correction requested successfully",
      data: correction,
    });
  } catch (error) {
    console.error("Goods Receipt Error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "A correction request is already pending for this Goods Receipt",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const getAllGoodsReceiptCorrections = async (req, res) => {
  try {
    const corrections = await GoodsReceiptCorrection.find()
      .populate("goodsReceipt")
      .populate("requestedBy")
      .populate("reviewedBy")
      .populate("items.product")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: corrections.length,
      data: corrections,
    });
  } catch (error) {
    console.error("Goods Receipt Error:", error);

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

export const getGoodsReceiptCorrectionByID = async (req, res) => {
  try {
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid goodsReceipt ID ",
      });
    }

    const correction = await GoodsReceiptCorrection.findById(id)
      .populate("goodsReceipt")
      .populate("requestedBy")
      .populate("reviewedBy")
      .populate("items.product");

    if (!correction) {
      return res.status(404).json({
        success: false,
        message: "Correction doesn't exist",
      });
    }

    return res.status(200).json({
      success: true,
      data: correction,
      message: "Retrieved correction receipt successfully",
    });
  } catch (error) {
    console.error("Goods Receipt Error:", error);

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

export const approveGoodsReceiptCorrection = async (req, res) => {
  let session;

  try {
    session = await mongoose.startSession();
    session.startTransaction();

    const { id } = req.params;
    const { reviewNotes } = req.body;

    // 1. Validate correction ID
    if (!mongoose.isValidObjectId(id)) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "Invalid correction ID",
      });
    }

    // 2. Validate optional review notes
    if (reviewNotes !== undefined && typeof reviewNotes !== "string") {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "Review notes must be a string",
      });
    }

    // 3. Find the correction
    const correction =
      await GoodsReceiptCorrection.findById(id).session(session);

    if (!correction) {
      await session.abortTransaction();

      return res.status(404).json({
        success: false,
        message: "Goods Receipt correction not found",
      });
    }

    if (correction.status !== "Pending") {
      await session.abortTransaction();

      return res.status(409).json({
        success: false,
        message: `Cannot approve a correction with status ${correction.status}`,
      });
    }

    // 4. Find the original Goods Receipt
    const goodsReceipt = await GoodsReceipt.findById(
      correction.goodsReceipt,
    ).session(session);

    if (!goodsReceipt) {
      await session.abortTransaction();

      return res.status(404).json({
        success: false,
        message: "Original Goods Receipt not found",
      });
    }

    // 5. Find the related Purchase Order
    const po = await purchaseOrder
      .findById(goodsReceipt.purchaseOrder)
      .session(session);

    if (!po) {
      await session.abortTransaction();

      return res.status(404).json({
        success: false,
        message: "Related Purchase Order not found",
      });
    }

    const stockMovements = [];
    const tolerance = 0.000001;

    // 6. Process each correction item
    for (const correctionItem of correction.items) {
      const receiptItem = goodsReceipt.items.find((item) =>
        item.product.equals(correctionItem.product),
      );

      if (!receiptItem) {
        await session.abortTransaction();

        return res.status(400).json({
          success: false,
          message: "Correction product does not belong to the Goods Receipt",
        });
      }

      // Prevent applying a correction to outdated receipt quantities
      if (
        Math.abs(
          receiptItem.quantityDelivered -
            correctionItem.originalQuantityDelivered,
        ) >= tolerance ||
        Math.abs(
          receiptItem.quantityAccepted -
            correctionItem.originalQuantityAccepted,
        ) >= tolerance ||
        Math.abs(
          receiptItem.quantityRejected -
            correctionItem.originalQuantityRejected,
        ) >= tolerance
      ) {
        await session.abortTransaction();

        return res.status(409).json({
          success: false,
          message:
            "Original Goods Receipt quantities have changed. Correction cannot be applied.",
        });
      }

      // Delivered quantity must remain unchanged
      if (
        Math.abs(
          correctionItem.proposedQuantityDelivered -
            receiptItem.quantityDelivered,
        ) >= tolerance
      ) {
        await session.abortTransaction();

        return res.status(400).json({
          success: false,
          message: "Delivered quantity cannot be changed",
        });
      }

      // 7. Calculate the inventory adjustment
      const adjustment =
        correctionItem.proposedQuantityAccepted - receiptItem.quantityAccepted;

      if (Math.abs(adjustment) >= tolerance) {
        const existingInventory = await Inventory.findOne({
          product: correctionItem.product,
        }).session(session);

        if (!existingInventory) {
          await session.abortTransaction();

          return res.status(404).json({
            success: false,
            message: `Inventory record not found for product ${correctionItem.product}`,
          });
        }

        let updatedInventory;

        if (adjustment > 0) {
          // Accepted quantity increased
          updatedInventory = await Inventory.findOneAndUpdate(
            { _id: existingInventory._id },
            {
              $inc: {
                quantityAvailable: adjustment,
              },
            },
            {
              new: true,
              session,
            },
          );
        } else {
          // Accepted quantity decreased
          const decreaseAmount = Math.abs(adjustment);

          updatedInventory = await Inventory.findOneAndUpdate(
            {
              _id: existingInventory._id,
              quantityAvailable: { $gte: decreaseAmount },
            },
            {
              $inc: {
                quantityAvailable: -decreaseAmount,
              },
            },
            {
              new: true,
              session,
            },
          );

          if (!updatedInventory) {
            await session.abortTransaction();

            return res.status(409).json({
              success: false,
              message:
                "Insufficient inventory to apply this correction. Stock cannot become negative.",
            });
          }
        }

        // 8. Record the inventory adjustment
        stockMovements.push({
          product: correctionItem.product,
          inventory: updatedInventory._id,
          movementType: "adjustment",
          quantity: Math.abs(adjustment),
          adjustmentDirection: adjustment > 0 ? "increase" : "decrease",
          reason: `Goods Receipt correction approved for ${goodsReceipt.receiptNumber}`,
          performedBy: req.user._id,
          goodsReceipt: goodsReceipt._id,
        });
      }

      // 9. Update the original Goods Receipt quantities
      receiptItem.quantityAccepted = correctionItem.proposedQuantityAccepted;

      receiptItem.quantityRejected = correctionItem.proposedQuantityRejected;

      if (receiptItem.quantityRejected === 0) {
        receiptItem.rejectionReason = undefined;
      }
    }

    // 10. Save the corrected Goods Receipt
    await goodsReceipt.save({ session });

    // 11. Save all stock movements
    if (stockMovements.length > 0) {
      await StockMovement.insertMany(stockMovements, { session });
    }

    // 12. Recalculate cumulative accepted quantities
    const allReceipts = await GoodsReceipt.find({
      purchaseOrder: po._id,
    }).session(session);

    const cumulativeAccepted = {};

    for (const receipt of allReceipts) {
      for (const item of receipt.items) {
        const productId = item.product.toString();

        cumulativeAccepted[productId] =
          (cumulativeAccepted[productId] || 0) + item.quantityAccepted;
      }
    }

    // Prevent cumulative accepted quantities from exceeding PO quantities
    for (const [productId, acceptedQuantity] of Object.entries(
      cumulativeAccepted,
    )) {
      const orderedQuantity = orderedQuantities[productId] || 0;

      if (acceptedQuantity > orderedQuantity + tolerance) {
        await session.abortTransaction();

        return res.status(409).json({
          success: false,
          message: `Accepted quantity exceeds the ordered quantity for product ${productId}`,
        });
      }
    }

    const allItemsReceived = Object.entries(orderedQuantities).every(
      ([productId, orderedQuantity]) => {
        const acceptedQuantity = cumulativeAccepted[productId] || 0;

        return acceptedQuantity >= orderedQuantity - tolerance;
      },
    );

    const anyItemsReceived = Object.values(cumulativeAccepted).some(
      (quantity) => quantity > tolerance,
    );

    if (allItemsReceived) {
      po.status = "Received";
    } else if (anyItemsReceived) {
      po.status = "Partially received";
    } else {
      po.status = "Ordered";
    }

    await po.save({ session });

    // 13. Atomically approve the correction
    const approvedCorrection = await GoodsReceiptCorrection.findOneAndUpdate(
      {
        _id: id,
        status: "Pending",
      },
      {
        $set: {
          status: "Approved",
          reviewedBy: req.user._id,
          reviewedAt: new Date(),
          reviewNotes: reviewNotes?.trim(),
        },
      },
      {
        new: true,
        runValidators: true,
        session,
      },
    );

    if (!approvedCorrection) {
      await session.abortTransaction();

      return res.status(409).json({
        success: false,
        message: "This correction has already been reviewed",
      });
    }

    // 14. Commit all changes
    await session.commitTransaction();

    return res.status(200).json({
      success: true,
      message: "Goods Receipt correction approved successfully",
      data: approvedCorrection,
    });
  } catch (error) {
    if (session?.inTransaction()) {
      await session.abortTransaction();
    }
    if (session) {
      await session.endSession();
    }
    console.error("Approve Goods Receipt Correction Error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  } finally {
    await session.endSession();
  }
};

export const rejectGoodsReceiptCorrection = async (req, res) => {
  try {
    const id = req.params.id;
    const { reviewNotes } = req.body;

    // 1. Validate correction ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid correction ID",
      });
    }

    // 2. Validate review notes
    if (typeof reviewNotes !== "string" || !reviewNotes.trim()) {
      return res.status(400).json({
        success: false,
        message: "Review notes are required when rejecting a correction",
      });
    }

    // 3. Find correction request
    const correction = await GoodsReceiptCorrection.findById(id);

    if (!correction) {
      return res.status(404).json({
        success: false,
        message: "Goods Receipt correction not found",
      });
    }

    // 4. Ensure correction is still pending
    if (correction.status !== "Pending") {
      return res.status(409).json({
        success: false,
        message: `Cannot reject a correction with status ${correction.status}`,
      });
    }

    // 5. Atomically reject the correction
    const rejectedCorrection = await GoodsReceiptCorrection.findOneAndUpdate(
      {
        _id: id,
        status: "Pending",
      },
      {
        $set: {
          status: "Rejected",
          reviewedBy: req.user._id,
          reviewedAt: new Date(),
          reviewNotes: reviewNotes.trim(),
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!rejectedCorrection) {
      return res.status(409).json({
        success: false,
        message: "This correction has already been reviewed",
      });
    }
    // 6. Return response
    return res.status(200).json({
      success: true,
      message: "Goods Receipt correction rejected successfully",
      data: rejectedCorrection,
    });
  } catch (error) {
    console.error("Reject Goods Receipt Correction Error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
