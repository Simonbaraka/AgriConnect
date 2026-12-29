import express from "express";
import protect from "../middleware/authMiddleware.js";
import authorizeRole from "../middleware/roleMiddleware.js";
import {
  createGoodsReceipt,
  getAllGoodsReceipts,
  getgoodsReceiptsByID,
  requestGoodsReceiptCorrection,
  getAllGoodsReceiptCorrections,
  getGoodsReceiptCorrectionByID,
  approveGoodsReceiptCorrection,
  rejectGoodsReceiptCorrection,
} from "../controllers/goodsReceiptController.js";

const router = express.Router();

// GOODS RECEIPT ROUTES

router.post(
  "/:id/receive",
  protect,
  authorizeRole("owner", "manager", "staff"),
  createGoodsReceipt,
);

router.get("/", protect, getAllGoodsReceipts);

router.get(
  "/corrections",
  protect,
  authorizeRole("owner", "manager"),
  getAllGoodsReceiptCorrections,
);
router.get("/:id", protect, getgoodsReceiptsByID);

// GOODS RECEIPT CORRECTION ROUTES

// Request a correction (Owner, Manager, Staff)
router.post("/:id/corrections", protect, requestGoodsReceiptCorrection);

// Retrieve all correction requests (Owner and Manager)

// Retrieve one correction request (Owner and Manager)
router.get(
  "/corrections/:id",
  protect,
  authorizeRole("owner", "manager"),
  getGoodsReceiptCorrectionByID,
);

router.patch(
  "/corrections/:id/approve",
  protect,
  authorizeRole("owner", "manager"),
  approveGoodsReceiptCorrection,
);

// Reject a correction (Owner and Manager)
router.patch(
  "/corrections/:id/reject",
  protect,
  authorizeRole("owner", "manager"),
  rejectGoodsReceiptCorrection,
);

export default router;
