import mongoose from "mongoose";
import { Inventory } from "../models/Inventory.js";
import { StockMovement } from "../models/StockMovement.js";
import { calculateStockStatus } from "../utils/stockStatus.js";

export const getAllInventory = async (req, res) => {
  try {
    const allowedRoles = ["owner", "manager", "staff"];

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to perform this task",
      });
    }

    const inventory = await Inventory.find().populate("product");
    if (inventory.length === 0) {
      return res.status(200).json({
        success: true,
        inventory: [],
        message: "No inventory records found",
      });
    }

    const mapp = inventory.map((cal) => {
      const inventoryRecord = cal.toObject();

      const stockStatusRecord = calculateStockStatus(
        inventoryRecord.quantityAvailable,
        inventoryRecord.referenceQuantity,
      );

      return {
        ...inventoryRecord,
        stockPercentage: stockStatusRecord.stockPercentage,
        stockStatus: stockStatusRecord.stockStatus,
      };
    });

    console.log("Inventory ", inventory);
    return res.status(200).json({
      success: true,
      inventory: mapp,
      message: "Inventory data retrieved successfully",
    });
  } catch (error) {
    console.error("Inventory retrieval error:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve inventory",
    });
  }
};

export const getInventoryById = async (req, res) => {
  try {
    const id = req.params.id;
    const allowedRoles = ["owner", "manager", "staff"];

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to perform this task",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Inventory ID",
      });
    }

    const inventory = await Inventory.findById(id).populate("product");
    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: "No inventory records found",
      });
    }

    const inventoryRecord = inventory.toObject();

    const stockStatusRecord = calculateStockStatus(
      inventoryRecord.quantityAvailable,
      inventoryRecord.referenceQuantity,
    );

    const inventoryWithStatus = {
      ...inventoryRecord,
      ...stockStatusRecord,
    };

    console.log("Inventory ", inventory);
    return res.status(200).json({
      success: true,
      inventory: inventoryWithStatus,
      message: "Inventory record retrieved successfully",
    });
  } catch (error) {
    console.error("Inventory retrieval error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to find Inventory",
    });
  }
};

export const updateReferenceQuantity = async (req, res) => {
  try {
    const id = req.params.id;
    const allowedRoles = ["owner", "manager"];

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to perform this task",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Inventory ID",
      });
    }

    const { referenceQuantity } = req.body;

    if (
      typeof referenceQuantity !== "number" ||
      !Number.isFinite(referenceQuantity) ||
      referenceQuantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Reference quantity must be a positive number",
      });
    }

    const inventory = await Inventory.findById(id);

    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: "No inventory records found",
      });
    }

    inventory.referenceQuantity = referenceQuantity;
    await inventory.save();
    const inventoryRecord = inventory.toObject();

    const stockStatusRecord = calculateStockStatus(
      inventoryRecord.quantityAvailable,
      inventoryRecord.referenceQuantity,
    );

    const updatedInventory = {
      ...inventoryRecord,
      ...stockStatusRecord,
    };

    return res.status(200).json({
      success: true,
      updatedInventory,
      message: "Reference quantity updated successfully",
    });
  } catch (error) {
    console.error("Reference quantity update error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update reference quantity",
    });
  }
};

export const CreateStockIn = async (req, res) => {
  let session;
  try {
    const id = req.params.id;
    const { quantity, reason } = req.body;
    const allowedRoles = ["owner", "manager", "staff"];

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to perform this task",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Inventory ID",
      });
    }

    if (
      typeof quantity !== "number" ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      typeof reason !== "string" ||
      reason.trim() === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid",
      });
    }
    session = await mongoose.startSession();
    session.startTransaction();

    const inventory = await Inventory.findById(id).session(session);
    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: "No inventory records found",
      });
    }

    inventory.quantityAvailable += quantity;
    await inventory.save({ session });

    const [stockmovement] = await StockMovement.create(
      [
        {
          product: inventory.product,
          inventory: inventory._id,
          movementType: "stockIn",
          quantity,
          reason,
          performedBy: req.user._id,
        },
      ],
      { session },
    );

    await session.commitTransaction();
    return res.status(200).json({
      success: true,
      inventory,
      stockmovement,
      message: "Stock-in recorded successfully",
    });
  } catch (error) {
    console.error("Stock-in creation error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create Stock-In",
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

export const CreateStockOut = async (req, res) => {
  let session;
  try {
    const id = req.params.id;
    const { quantity, reason } = req.body;
    const allowedRoles = ["owner", "manager", "staff"];

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to perform this task",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Inventory ID",
      });
    }

    if (
      typeof quantity !== "number" ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      typeof reason !== "string" ||
      reason.trim() === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid",
      });
    }
    session = await mongoose.startSession();
    session.startTransaction();
    const inventory = await Inventory.findById(id).session(session);

    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: "No inventory records found",
      });
    }

    const updatedInventory = await Inventory.findOneAndUpdate(
      {
        _id: id,
        quantityAvailable: { $gte: quantity },
      },
      {
        $inc: {
          quantityAvailable: -quantity,
        },
      },
      {
        returnDocument: "after",
        session,
        runValidators: true,
      },
    );

    if (!updatedInventory) {
      return res.status(400).json({
        success: false,
        message: "Insufficient stock available",
      });
    }

    const [stockmovement] = await StockMovement.create(
      [
        {
          product: updatedInventory.product,
          inventory: updatedInventory._id,
          movementType: "stockOut",
          quantity,
          reason,
          performedBy: req.user._id,
        },
      ],
      { session },
    );

    await session.commitTransaction();
    return res.status(200).json({
      success: true,
      inventory: updatedInventory,
      stockmovement,
      message: "Stock-out recorded successfully",
    });
  } catch (error) {
    console.error("Stock-out retrieval error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create StockOut",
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

export const CreateStockAdjustment = async (req, res) => {
  let session;
  try {
    const { quantity, reason, adjustmentDirection } = req.body;
    const allowedRoles = ["owner", "manager", "staff"];
    const id = req.params.id;

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to perform this task",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Inventory ID",
      });
    }

    const adju = ["increase", "decrease"];
    if (
      typeof quantity !== "number" ||
      !Number.isFinite(quantity) ||
      !adju.includes(adjustmentDirection) ||
      typeof reason !== "string" ||
      reason.trim() === "" ||
      quantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid",
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const inventory = await Inventory.findById(id).session(session);

    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: "No inventory records found",
      });
    }

    let updatedInventory;

    if (adjustmentDirection === "increase") {
      updatedInventory = await Inventory.findOneAndUpdate(
        { _id: id },
        {
          $inc: {
            quantityAvailable: quantity,
          },
        },
        {
          returnDocument: "after",
          session,
          runValidators: true,
        },
      );
    } else if (adjustmentDirection === "decrease") {
      updatedInventory = await Inventory.findOneAndUpdate(
        {
          _id: id,
          quantityAvailable: { $gte: quantity },
        },
        {
          $inc: {
            quantityAvailable: -quantity,
          },
        },
        {
          returnDocument: "after",
          session,
          runValidators: true,
        },
      );

      if (!updatedInventory) {
        return res.status(400).json({
          success: false,
          message: "Insufficient stock available",
        });
      }
    }

    const [Stockadjustment] = await StockMovement.create(
      [
        {
          movementType: "adjustment",
          product: updatedInventory.product,
          adjustmentDirection,
          quantity,
          reason,
          inventory: updatedInventory._id,
          performedBy: req.user._id,
        },
      ],
      { session },
    );

    await session.commitTransaction();

    return res.status(201).json({
      success: true,
      Stockadjustment,
      inventory: updatedInventory,
      message: "Adjustment done successfully",
    });
  } catch (error) {
    console.error("Stock adjustment error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create stock adjustment",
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

export const getAllStockMovements = async (req, res) => {
  try {
    const allowedRoles = ["owner", "manager", "staff"];
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to perform this task",
      });
    }

    const stockMovements = await StockMovement.find()
      .populate("product")
      .populate("inventory")
      .populate("performedBy", "name email role");

    if (stockMovements.length === 0) {
      return res.status(200).json({
        success: true,
        stockMovements,
        message: "No stock movements recorded yet",
      });
    }

    return res.status(200).json({
      success: true,
      stockMovements,
      message: "stock movements retrieved successfully",
    });
  } catch (error) {
    console.error("stock movement retrieval error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve stock movement",
    });
  }
};

export const getStockMovementsByInventory = async (req, res) => {
  try {
    const allowedRoles = ["owner", "manager", "staff"];
    const id = req.params.id;
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to perform this task",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Inventory ID",
      });
    }

    const inventory = await Inventory.findById(id);
    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: "Inventory record not found",
      });
    }
    const stockmovement = await StockMovement.find({ inventory: id })
      .populate("product")
      .populate("performedBy", "name email role");
    if (stockmovement.length === 0) {
      return res.status(200).json({
        success: true,
        stockmovement,
        inventory,
        message: "No data found",
      });
    }
    return res.status(200).json({
      success: true,
      stockmovement,
      inventory,
      message: "Stock Movement retrieved successfully",
    });
  } catch (error) {
    console.error("stock movement retrieval error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve stock movement",
    });
  }
};
