import express from "express";
import { commitBatch } from "../controllers/productImportController.js";

import { protect } from "../middleware/authMiddleware.js";
import uploadCSVFile from "../middleware/uploadMiddleware.js";
import { uploadCSV } from "../controllers/importController.js";

import {
  getImportHistory,
  getImportById,
} from "../controllers/importHistoryController.js";

import {
  editImportRow,
  skipImportRow,
  revalidateBatch,
} from "../controllers/importRowController.js";

const router = express.Router();

router.post("/upload", protect, uploadCSVFile, uploadCSV);

router.get("/me", protect, getImportHistory);

router.patch("/:batchId/rows/:rowId", protect, editImportRow);
router.patch("/:batchId/rows/:rowId/skip", protect, skipImportRow);
router.post("/:batchId/revalidate", protect, revalidateBatch);
router.post("/:batchId/commit", protect, commitBatch);

router.get("/:id", protect, getImportById);

export default router;
