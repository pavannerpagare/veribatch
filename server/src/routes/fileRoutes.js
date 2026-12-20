import express from "express";
import uploadCSVFile from "../middleware/uploadMiddleware.js";
import { uploadCSV } from "../controllers/csvController.js";

const router = express.Router();

router.post("/upload", protect, uploadCSVFile, uploadCSV);

export default router;