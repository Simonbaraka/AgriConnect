import {
  createSupplier,
  getAllSuppliers,
  getSupplierById,
  supplierUpdate,
  deleteSupplierRecord,
  updateSupplierStatus,
} from "../controllers/supplierController.js";
import express from "express";
import protect from "../middleware/authMiddleware.js";
import authorizeRole from "../middleware/roleMiddleware.js";

const router = express.Router();

router.post("/", protect, createSupplier);
router.get("/", protect, authorizeRole("owner", "manager"), getAllSuppliers);
router.get("/:id", protect, getSupplierById);
router.patch("/:id", protect, supplierUpdate);
router.delete("/:id", protect, deleteSupplierRecord);
router.patch("/:id/status", protect, updateSupplierStatus);

export default router;
