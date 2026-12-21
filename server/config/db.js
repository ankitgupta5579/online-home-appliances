const mongoose = require("mongoose");

let cachedConnectionPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!cachedConnectionPromise) {
    cachedConnectionPromise = mongoose
      .connect(process.env.MONGO_URI, {
        maxPoolSize: 10,
        minPoolSize: 1,
        serverSelectionTimeoutMS: 12000,
        socketTimeoutMS: 45000,
      })
      .then((conn) => {
        console.log("MongoDB Connected Successfully!");
        console.log("Connected Database:", mongoose.connection.name);
        return conn;
      })
      .catch((error) => {
        cachedConnectionPromise = null;
        console.error("MongoDB Connection Failed:", error.message);
        throw error;
      });
  }

  return cachedConnectionPromise;
};

module.exports = connectDB;
