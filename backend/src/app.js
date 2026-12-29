import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import authRoute from "./routes/authRoute.js";
import UserRoute from "./routes/userRoute.js";
import supplierRoute from "./routes/supplierRoute.js";
import productRoute from "./routes/productRoute.js";
import inventoryRoute from "./routes/inventoryRoute.js";
import purchaseOrderRoute from "./routes/purchaseOrderRoute.js";
import goodsReceiptRoute from "./routes/goodsReceiptRoute.js";
const app = express();

// Security middleware
app.use(helmet());

// Allow communication with the React frontend
app.use(
  cors({
    origin: "http://localhost:5173",
  }),
);

// Log incoming HTTP requests
app.use(morgan("dev"));

// Parse incoming JSON requests
app.use(express.json());
app.use("/api/auth", authRoute);
app.use("/api/users", UserRoute);
app.use("/api/supplier", supplierRoute);
app.use("/api/product", productRoute);
app.use("/api/inventory", inventoryRoute);
app.use("/api/purchase-orders", purchaseOrderRoute);
app.use("/api/goods-receipts", goodsReceiptRoute);
// Health-check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "AgriConnect API is running!",
    environment: process.env.NODE_ENV || "development",
  });
});

export default app;
