import csv from "csv-parser";
import { Readable } from "node:stream";

import ImportRecord from "../models/importRecord.js";
import { validateCSVRecords } from "../utils/csvValidation.js";

export const uploadCSV = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Please upload a valid CSV file.",
    });
  }

  const records = [];
  let columns = [];

  const parser = csv({
    strict: true,
  });

  parser.on("headers", (headers) => {
    columns = headers;
  });

  parser.on("data", (row) => {
    records.push(row);
  });

  parser.on("error", (error) => {
    error.statusCode = 400;
    next(error);
  });

  parser.on("end", async () => {
    try {
      if (columns.length === 0) {
        return res.status(400).json({
          success: false,
          message: "CSV file must contain column headers.",
        });
      }

      if (records.length === 0) {
        return res.status(400).json({
          success: false,
          message: "CSV file contains no data rows.",
        });
      }

      const validation = validateCSVRecords(records, columns);

      if (
        validation.missingColumns.length > 0 ||
        validation.duplicateColumns.length > 0
      ) {
        return res.status(400).json({
          success: false,
          message: "CSV headers are invalid.",
          missingColumns: validation.missingColumns,
          duplicateColumns: validation.duplicateColumns,
        });
      }

      if (!req.userId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      const savedImport = await ImportRecord.create({
        user: req.userId,
        fileName: req.file.originalname,
        totalRecords: records.length,
        totalColumns: columns.length,
        totalValidRecords: validation.totalValidRecords,
        totalInvalidRecords: validation.totalInvalidRecords,
        columns,
        validRecords: validation.validRecords,
        invalidRecords: validation.invalidRecords,
      });

      return res.status(200).json({
        success: true,
        message: "CSV parsed, validated and saved successfully.",
        importId: savedImport._id,
        fileName: req.file.originalname,
        totalRecords: records.length,
        totalColumns: columns.length,
        totalValidRecords: validation.totalValidRecords,
        totalInvalidRecords: validation.totalInvalidRecords,
        columns,
        preview: records.slice(0, 10),
        validRecords: validation.validRecords,
        invalidRecords: validation.invalidRecords,
        data: records,
      });
    } catch (error) {
      next(error);
    }
  });

  Readable.from([req.file.buffer]).pipe(parser);
};
