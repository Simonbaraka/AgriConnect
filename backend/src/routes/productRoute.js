import express from "express";

import {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
} from "../controllers/productController.js";
import protect from "../middleware/authMiddleware.js";
import authorizeRole from "../middleware/roleMiddleware.js";

const router = express.Router();

router.post("/", protect, createProduct);
router.get("/", protect, getAllProducts);
router.get("/:id", protect, getProductById);
router.patch("/:id", protect, updateProduct);

export default router;
