import mongoose from "mongoose";
import ImportBatch from "../models/ImportBatch.js";
import ImportRecord from "../models/importRecord.js";
import ImportRow from "../models/ImportRow.js";

const toBatchSummary = (batch) => ({
  ...batch,
  recordType: "product_batch",
  totalRecords: batch.totalRows,
  totalValidRecords: batch.validRows + batch.importedRows,
  totalInvalidRecords: batch.invalidRows,
  totalImportedRecords: batch.importedRows,
  totalSkippedRecords: batch.skippedRows,
  totalFailedRecords: batch.failedRows,
});

const toLegacySummary = (record) => ({
  ...record,
  recordType: "legacy_csv_import",
});

export const getImportHistory = async (req, res, next) => {
  try {
    const [batches, legacyImports] = await Promise.all([
      ImportBatch.find({ user: req.userId }).lean(),
      ImportRecord.find({ user: req.userId })
        .select("-validRecords -invalidRecords")
        .lean(),
    ]);

    const imports = [
      ...batches.map(toBatchSummary),
      ...legacyImports.map(toLegacySummary),
    ].sort(
      (first, second) =>
        new Date(second.createdAt).getTime() -
        new Date(first.createdAt).getTime()
    );

    return res.status(200).json({
      success: true,
      totalImports: imports.length,
      data: imports,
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
        message: "Invalid import ID.",
      });
    }

    const batch = await ImportBatch.findOne({
      _id: id,
      user: req.userId,
    }).lean();

    if (!batch) {
      const legacyImport = await ImportRecord.findOne({
        _id: id,
        user: req.userId,
      }).lean();

      if (!legacyImport) {
        return res.status(404).json({
          success: false,
          message: "Import record not found.",
        });
      }

      return res.status(200).json({
        success: true,
        data: {
          ...legacyImport,
          recordType: "legacy_csv_import",
          skippedRecords: [],
        },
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
