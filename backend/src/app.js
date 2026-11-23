import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

const app = express();

// Security middleware
app.use(helmet());

// Allow communication with the React frontend
app.use(
  cors({
    origin: "http://localhost:5173",
  }),
);

// Parse incoming JSON requests
app.use(express.json());

// Log incoming HTTP requests
app.use(morgan("dev"));

// Health-check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "AgriConnect API is running!",
    environment: process.env.NODE_ENV || "development",
  });
});

export default app;
