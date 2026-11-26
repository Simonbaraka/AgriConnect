import {
  getAllUsers,
  getUserById,
  updateUserProfile,
  UpdateUserRole,
  toggleUserStatus,
  deleteUser,
} from "../controllers/userController.js";
import express from "express";
import authorizeRole from "../middleware/roleMiddleware.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();
router.get("/", protect, authorizeRole("owner"), getAllUsers);
router.get("/:id", protect, getUserById);
router.patch("/:id", protect, updateUserProfile);
router.patch("/:id/role", protect, UpdateUserRole);
router.patch("/:id/status", protect, toggleUserStatus);
router.delete("/:id", protect, deleteUser);

export default router;
