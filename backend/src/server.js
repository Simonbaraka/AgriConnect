import dotenv from "dotenv";
dotenv.config();
console.log("MONGO_URI loaded:", Boolean(process.env.MONGO_URI));
import app from "./app.js";
import connectDB from "./config/database.js";

const PORT = process.env.PORT || 5000;
const startServer = async () => {
  try {
    // Connect to MongoDB first
    await connectDB();

    //start express after databse connection
    app.listen(PORT, () => {
      console.log(`AgriConnect API running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (error) {
    console.error("Failed to start AgriConnect:", error);
  }
};

startServer();
