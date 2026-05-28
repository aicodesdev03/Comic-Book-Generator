const mongoose = require("mongoose");
const dns = require("dns");
require("dotenv").config();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/comicmind";

// If using MongoDB Atlas (srv), configure DNS servers to prevent querySrv ECONNREFUSED in local networks
if (MONGODB_URI.startsWith("mongodb+srv")) {
  try {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
    console.log("Configured public DNS (8.8.8.8, 1.1.1.1) for MongoDB Atlas SRV resolution.");
  } catch (dnsErr) {
    console.warn("Unable to configure custom DNS servers:", dnsErr.message);
  }
}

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
