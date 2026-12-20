import mongoose from "mongoose";
import ImportBatch from "../models/ImportBatch.js";
import ImportRow from "../models/ImportRow.js";

const toBatchSummary = (batch) => ({
  ...batch,
  totalRecords: batch.totalRows,
  totalValidRecords: batch.validRows,
  totalInvalidRecords: batch.invalidRows,
});

export const getImportHistory = async (req, res, next) => {
  try {
    const batches = await ImportBatch.find({ user: req.userId })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      totalImports: batches.length,
      data: batches.map(toBatchSummary),
    });
  } catch (error) {
    next(error);
  }
};

export const getImportById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid import batch ID.",
      });
    }

    const batch = await ImportBatch.findOne({
      _id: id,
      user: req.userId,
    }).lean();

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Import batch not found.",
      });
    }

    const rows = await ImportRow.find({
      batch: batch._id,
      user: req.userId,
    })
      .sort({ rowNumber: 1 })
      .lean();

    const validRecords = rows
      .filter((row) => row.status === "valid" || row.status === "imported")
      .map((row) => ({
        _id: row._id,
        rowNumber: row.rowNumber,
        data: row.data,
        status: row.status,
      }));

    const invalidRecords = rows
      .filter((row) => row.status === "invalid" || row.status === "import_failed")
      .map((row) => ({
        _id: row._id,
        rowNumber: row.rowNumber,
        data: row.data,
        errors: row.validationErrors,
        status: row.status,
        importError: row.importError,
      }));

    const skippedRecords = rows
      .filter((row) => row.status === "skipped")
      .map((row) => ({
        _id: row._id,
        rowNumber: row.rowNumber,
        data: row.data,
        status: row.status,
      }));

    return res.status(200).json({
      success: true,
      data: {
        ...toBatchSummary(batch),
        validRecords,
        invalidRecords,
        skippedRecords,
      },
    });
  } catch (error) {
    next(error);
  }
};
