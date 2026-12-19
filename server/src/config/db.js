import mongoose from "mongoose";

export async function connectDB() {
const mongoURI = process.env.MONGODB_URI;

if (!mongoURI) {
throw new Error("MongoDB connection string is missing");
}

await mongoose.connect(mongoURI);

console.log("MongoDB connected successfully");
}