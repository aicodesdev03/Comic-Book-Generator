const mongoose = require("mongoose");
require("dotenv").config();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/comicmind";

let isConnected = false;

const connectDB = async () => {
  if (isConnected) return;

  try {
    console.log(`Attempting to connect to MongoDB: ${MONGODB_URI.split("@").pop()}`); // Hide password if any
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000 // 5s timeout
    });
    isConnected = true;
    console.log("MongoDB connected successfully.");
  } catch (error) {
    console.warn("==========================================================");
    console.warn("WARNING: MongoDB connection failed.");
    console.warn(`Error: ${error.message}`);
    console.warn("The server will boot but DB operations might fail.");
    console.warn("To resolve: Please ensure MongoDB is running or specify a");
    console.warn("valid MONGODB_URI in your server/.env file (e.g., MongoDB Atlas).");
    console.warn("==========================================================");
  }
};

module.exports = { connectDB, mongoose };
