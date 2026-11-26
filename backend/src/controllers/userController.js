import authorizeRole from "../middleware/roleMiddleware.js";
import User from "../models/User.js";

// GETTING ALL USERS
export const getAllUsers = async (req, res) => {
  try {
    const response = await User.find().select(
      "name email role createdAt updatedAt isActive",
    );
    res.status(200).json({
      response,
      message: "Users retrieved successfully ",
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to retrieve users" });
  }
};

//GETTING USERS BY IDs
export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (req.user.role === "owner") {
      // Owners can access any user's profile.
    } else if (user._id.toString() === req.user._id.toString()) {
      // Users can access their own profiles.
    } else {
      return res.status(403).json({ message: "Access not granted" });
    }

    return res.status(200).json({
      user,
      message: "User successfully retrieved",
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to retrieve user" });
  }
};

//UPDATING USER PROFILES
export const updateUserProfile = async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.id);

    if (!targetUser) {
      return res.status(404).json({
        message: "User doesn't exist",
      });
    }

    // 2. Check whether the requester is allowed to update this profile
    if (
      req.user.role !== "owner" &&
      targetUser._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: "You are not allowed to update this profile",
      });
    }

    // 3. Only allow name and email to be updated through this endpoint
    const allowedUpdates = {};

    if (req.body.name !== undefined) {
      allowedUpdates.name = req.body.name;
    }

    if (req.body.email !== undefined) {
      allowedUpdates.email = req.body.email;
    }

    // 4. Ensure the request contains at least one permitted field
    if (Object.keys(allowedUpdates).length === 0) {
      return res.status(400).json({
        message: "Please provide a name or email to update",
      });
    }

    // 5. Update the user after authorization
    const updateUser = await User.findByIdAndUpdate(
      req.params.id,
      allowedUpdates,
      {
        new: true,
        returnDocument: true,
      },
    );

    // 6. Return the updated profile
    return res.status(200).json({
      updateUser,
      message: "User updated successfully",
    });
  } catch (error) {
    // Handle duplicate email errors
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email address is already in use",
      });
    }

    return res.status(500).json({
      message: "Failed to update user profile",
    });
  }
};

//UPDATE USER ROLE
export const UpdateUserRole = async (req, res) => {
  try {
    // 1. Find the user whose role we want to update
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // 2. Only owners can update user roles
    if (req.user.role !== "owner") {
      return res.status(403).json({
        message: "Only owners can update user roles",
      });
    }

    // 3. Get the new role from the request body
    const { role } = req.body;

    // 4. Validate the requested role
    if (!["owner", "manager", "staff"].includes(role)) {
      return res.status(400).json({
        message: "Invalid role",
      });
    }

    // 5. Update the user's role
    const updateRole = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      {
        new: true,
        returnDocument: true,
      },
    );

    // 6. Return the updated user
    return res.status(200).json({
      updateRole,
      message: "User role updated successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to update user role",
    });
  }
};

// UPDATE

export const toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (req.user.role !== "owner") {
      return res.status(403).json({
        message: "Only owners can update user status",
      });
    }

    if (req.params.id === req.user._id.toString()) {
      return res.status(403).json({
        message: "You cannot deactivate your own account",
      });
    }

    const { isActive } = req.body;

    const allowedUpdates = {};

    if (req.body.isActive !== undefined) {
      allowedUpdates.isActive = req.body.isActive;
    }
    if (isActive === undefined) {
      return res.status(400).json({
        message: "Account Status missing",
      });
    }
    const statusType = typeof isActive;
    if (statusType !== "boolean") {
      return res
        .status(400)
        .json({ message: "Account status must be provided as a boolean" });
    }

    const updatedStatus = await User.findByIdAndUpdate(
      req.params.id,
      allowedUpdates,
      {
        new: true,
        runValidators: true,
      },
    );

    return res
      .status(200)
      .json({ updatedStatus, message: "Status updated successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Server error",
    });
  }
};

//DELETING USER ACCOUNTS

export const deleteUser = async (req, res) => {
  try {
    if (req.user.role !== "owner") {
      return res.status(403).json({
        message: "Only owners can delete user accounts",
      });
    }

    // 2. Prevent an owner from deleting their own account
    if (req.params.id === req.user._id.toString()) {
      return res.status(403).json({
        message: "You cannot delete your own account",
      });
    }

    // 3. Find the user
    const findUser = await User.findById(req.params.id);

    if (!findUser) {
      return res.status(404).json({
        message: "User doesn't exist",
      });
    }

    // 4. Prevent deletion of the last owner
    if (findUser.role === "owner") {
      const ownerCount = await User.countDocuments({
        role: "owner",
        isActive: true,
      });

      if (ownerCount <= 1) {
        return res.status(400).json({
          message: "Cannot delete the last active owner",
        });
      }
    }

    await User.findByIdAndDelete(req.params.id);
    return res.status(200).json({
      message: "User deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete user",
    });
  }
};
