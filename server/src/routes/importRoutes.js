import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import uploadCSVFile from "../middleware/uploadMiddleware.js";
import { uploadCSV } from "../controllers/importController.js";

const router = express.Router();

router.post("/upload", protect, uploadCSVFile, uploadCSV);

export default router;