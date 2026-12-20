import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import {
  getImportHistory,
  getImportById,
} from "../controllers/importHistoryController.js";

const router = express.Router();

router.get("/me", protect, getImportHistory);

router.get("/:id", protect, getImportById);

export default router;
