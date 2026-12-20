import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDB() {
  await mongoose.connect(env.MONGO_URL);
  console.info("Connected to MongoDB");
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.info("Disconnected from MongoDB");
  }
}

export function getDbStatus() {
  return mongoose.connection.readyState === 1 ? "connected" : "disconnected";
}
