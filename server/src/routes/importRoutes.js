import express from "express";
import uploadCSVFile from "../middleware/uploadMiddleware.js";
import { uploadCSV } from "../controllers/importController.js";

const router = express.Router();

router.post("/upload", uploadCSVFile, uploadCSV);

export default router;