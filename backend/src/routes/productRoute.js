import express from "express";

import {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  activateProduct,
} from "../controllers/productController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", protect, createProduct);
router.get("/", protect, getAllProducts);
router.get("/:id", protect, getProductById);
router.patch("/:id", protect, updateProduct);
router.patch("/:id/status", protect, activateProduct);

export default router;
