import express from "express";
import authorizeRole from "../middleware/roleMiddleware.js";
import protect from "../middleware/authMiddleware.js";
import {
  CreatePurchaseOrder,
  getAllPurchaseOrders,
  getPurchaseOrderById,
  updateDraftPurchaseOrder,
  submitPurchaseOrder,
  approvePurchaseOrder,
  confirmPurchaseOrder,
} from "../controllers/PurchaseOrderController.js";
import { createGoodsReceipt } from "../controllers/goodsReceiptController.js";
const router = express.Router();

router.post("/:supplierId", protect, CreatePurchaseOrder);
router.get("/", protect, getAllPurchaseOrders);
router.get("/:id", protect, getPurchaseOrderById);
router.patch("/:id", protect, updateDraftPurchaseOrder);
router.patch("/:id/submit", protect, submitPurchaseOrder);
router.patch(
  "/:id/approve",
  protect,
  authorizeRole("owner", "manager"),
  approvePurchaseOrder,
);

router.patch("/:id/order", protect, confirmPurchaseOrder);

export default router;
