import mongoose from "mongoose";
import ImportBatch from "../models/ImportBatch.js";
import ImportRow from "../models/ImportRow.js";
import { generateRowAssistance } from "../services/aiDataAssistantService.js";

export const assistWithImportRow = async (req, res, next) => {
  try {
    const { batchId, rowId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(batchId) ||
      !mongoose.Types.ObjectId.isValid(rowId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid batch or row ID.",
      });
    }

    const batch = await ImportBatch.findOne({
      _id: batchId,
      user: req.userId,
    }).select("_id");

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Import batch not found.",
      });
    }

    const row = await ImportRow.findOne({
      _id: rowId,
      batch: batch._id,
      user: req.userId,
    }).select("rowNumber data status validationErrors importError");

    if (!row) {
      return res.status(404).json({
        success: false,
        message: "Import row not found.",
      });
    }

    if (!["invalid", "import_failed"].includes(row.status)) {
      return res.status(409).json({
        success: false,
        message: "AI assistance is available only for invalid or failed rows.",
      });
    }

    if (!(row.validationErrors || []).length && !row.importError) {
      return res.status(400).json({
        success: false,
        message: "This row has no validation or import errors to explain.",
      });
    }

    const assistance = await generateRowAssistance(row);

    return res.status(200).json({
      success: true,
      data: {
        rowId: row._id,
        rowNumber: row.rowNumber,
        ...assistance,
      },
    });
  } catch (error) {
    next(error);
  }
};
