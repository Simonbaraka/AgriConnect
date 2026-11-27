import mongoose from "mongoose";
import Supplier from "../models/Supplier.js";
import generateSupplierNumber from "../utils/generateSupplierNumber.js";
export const createSupplier = async (req, res) => {
  try {
    const {
      lname,
      fname,
      contact,
      address,
      email,
      supplierType,
      productSupplied,
    } = req.body;

    const emailcheck = await Supplier.findOne({ email });
    if (emailcheck) {
      return res.status(409).json({
        success: false,
        message: "User account already exists",
      });
    }

    if (
      lname === "" ||
      fname === "" ||
      contact === "" ||
      supplierType === "" ||
      productSupplied === "" ||
      address === "" ||
      email === ""
    ) {
      return res.status(400).json({
        message: "Bad request",
      });
    }
    const role = req.user.role;
    const users = ["owner", "manager", "staff"];
    if (!users.includes(role)) {
      return res
        .status(403)
        .json({ message: "Not authorized to create a farmer record" });
    }

    let supplierNumber = await generateSupplierNumber();
    const newSupplier = await Supplier.create({
      lname,
      fname,
      contact,
      email,
      supplierNumber,
      registrationStatus: "Pending",
      isActive: false,
      supplierType,
      address,
      productSupplied,
    });

    return res.status(201).json({
      success: true,
      newSupplier,
      message: "Farmer created successfully ",
    });
  } catch (error) {
    console.error("Create supplier error:", error);
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email address is already in use",
      });
    }

    return res.status(500).json({
      message: "Failed to create a supplier account",
    });
  }
};

//LISTING AND VIEWING FARMER PROFILES

//Accessing all farmer records
export const getAllSuppliers = async (req, res) => {
  try {
    const employees = ["owner", "manager", "staff"];
    if (!employees.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to carry out this operation",
      });
    }

    const allSuppliers = await Supplier.find().select(
      "lname fname contact email supplierNumber registrationStatus isActive supplierType address productSupplied createdAt updatedAt registrationStatus",
    );

    if (allSuppliers.length === 0) {
      return res.status(200).json({ message: "No Supplier records found" });
    }

    return res.status(200).json({
      success: true,
      allSuppliers,
      message: "Suppliers' record retrieved successfully",
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      message: "Server problem",
    });
  }
};

//Accessing a farmer by ID
export const getSupplierById = async (req, res) => {
  const allowedroles = ["owner", "manager"];
  try {
    if (!allowedroles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to find a supplier record",
      });
    }
    const id = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid supplier ID format",
      });
    }
    const supplier = await Supplier.findById(id);

    if (!supplier) {
      return res
        .status(404)
        .json({ success: false, message: "Supplier not found" });
    }

    return res.status(200).json({
      success: true,
      supplier,
      message: "Supplier profile retrieved successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message:
        "An unexpected error occurred while retrieving the supplier record...",
    });
  }
};

// UPDATING SUPPLIER PROFILE
export const supplierUpdate = async (req, res) => {
  try {
    const id = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid supplier ID format",
      });
    }

    const allowedroles = ["owner", "manager"];
    if (!allowedroles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to change a Supplier record",
      });
    }

    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return res.status(404).json({
        message: "Not found ",
      });
    }

    //fieldsto update
    const allowedUpdates = {};
    if (req.body.lname !== undefined) {
      allowedUpdates.lname = req.body.lname;
    }
    if (req.body.fname !== undefined) {
      allowedUpdates.fname = req.body.fname;
    }
    if (req.body.contact !== undefined) {
      allowedUpdates.contact = req.body.contact;
    }
    if (req.body.address !== undefined) {
      allowedUpdates.address = req.body.address;
    }
    if (req.body.email !== undefined) {
      allowedUpdates.email = req.body.email;
    }
    if (req.body.supplierType !== undefined) {
      allowedUpdates.supplierType = req.body.supplierType;
    }
    if (req.body.productSupplied !== undefined) {
      allowedUpdates.productSupplied = req.body.productSupplied;
    }

    if (Object.keys(allowedUpdates).length === 0) {
      return res
        .status(400)
        .json({ message: "No valid fields provided for update" });
    }

    const updatedFields = await Supplier.findByIdAndUpdate(
      req.params.id,
      allowedUpdates,
      { new: true, runValidators: true, returnDocument: "after" },
    );

    return res.status(200).json({
      success: true,
      updatedFields,
      message: "Supplier account updated successfully",
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email address is already in use",
      });
    }
    return res.status(500).json({
      message: "unexpected error occurred while updating the supplier data",
    });
  }
};

//DELETE SUPPLIER RECORD
export const deleteSupplierRecord = async (req, res) => {
  try {
    const id = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid supplier ID format",
      });
    }

    const allowedroles = ["owner", "manager"];
    if (!allowedroles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to change a Supplier record",
      });
    }

    // Finding the supplier who's account you want to delete
    const findsupplier = await Supplier.findById(id);
    if (!findsupplier) {
      return res.status(404).json({
        message: "Not found ",
      });
    }

    if (findsupplier.isActive === false) {
      return res.status(200).json({
        message: "Supplier is already inactive",
      });
    }

    findsupplier.isActive = false;

    const deleteSupplier = await findsupplier.save();

    return res.status(200).json({
      success: true,
      deleteSupplier,
      message: "Supplier deactivated successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "unexpected error occurred while updating the supplier data",
    });
  }
};

export const updateSupplierStatus = async (req, res) => {
  try {
    const id = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid supplier ID format",
      });
    }

    const allowedroles = ["owner", "manager"];
    if (!allowedroles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to change a Supplier record",
      });
    }

    const register = req.body.registrationStatus;
    const status = ["Approved", "Rejected"];
    if (!status.includes(register)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status entered",
      });
    }

    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Not found" });
    }

    if (register === "Approved") {
      supplier.isActive = true;
    } else if (register === "Rejeted") {
      supplier.isActive = false;
    }
    supplier.registrationStatus = register;

    const updatedsupplier = await supplier.save();

    return res.status(200).json({
      success: true,
      updatedsupplier,
      message: "Update done successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "unexpected error occurred while updating the supplier data",
    });
  }
};
