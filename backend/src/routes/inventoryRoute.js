import express from "express";
import {
  CreateStockIn,
  CreateStockOut,
  CreateStockAdjustment,
} from "../controllers/inventoryController.js";
import protect from "../middleware/authMiddleware.js";
const router = express.Router();

router.post("/:id/stock-in", protect, CreateStockIn);
router.post("/:id/stock-out", protect, CreateStockOut);
router.patch("/:id/stockadjustment", protect, CreateStockAdjustment);

export default router;
