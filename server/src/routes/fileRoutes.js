import express from "express";
import uploadCSVFile from "../middleware/uploadMiddleware.js";
import { uploadCSV } from "../controllers/csvController.js";

const router = express.Router();

router.post("/upload", uploadCSVFile, uploadCSV);

export default router;