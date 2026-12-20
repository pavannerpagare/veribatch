import csv from "csv-parser";
import { Readable } from "node:stream";

import ImportBatch from "../models/ImportBatch.js";
import ImportRow from "../models/ImportRow.js";
import Product from "../models/Product.js";
import {
  normalizeSku,
  validateProductRecords,
} from "../utils/productValidation.js";

const getHeaderValue = (record, headers, field) => {
  const header = headers.find(
    (item) => String(item).trim().toLowerCase() === field
  );

  return record[header];
};

export const uploadCSV = async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Please upload a valid CSV file.",
    });
  }

  if (!req.userId) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  try {
    const records = [];
    let columns = [];
    const parser = csv({ strict: true });

    parser.on("headers", (headers) => {
      columns = headers;
    });

    Readable.from([req.file.buffer]).pipe(parser);

    for await (const record of parser) {
      records.push(record);
    }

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

    const headerValidation = validateProductRecords([], columns);

    if (
      headerValidation.missingColumns.length > 0 ||
      headerValidation.duplicateColumns.length > 0 ||
      headerValidation.unexpectedColumns.length > 0
    ) {
      return res.status(400).json({
        success: false,
        message: "CSV headers are invalid.",
        missingColumns: headerValidation.missingColumns,
        duplicateColumns: headerValidation.duplicateColumns,
        unexpectedColumns: headerValidation.unexpectedColumns,
      });
    }

    const uploadedSkus = [
      ...new Set(
        records
          .map((record) =>
            normalizeSku(getHeaderValue(record, columns, "sku"))
          )
          .filter(Boolean)
      ),
    ];

    const existingProducts = await Product.find({
      user: req.userId,
      sku: { $in: uploadedSkus },
    })
      .select("sku")
      .lean();

    const validation = validateProductRecords(
      records,
      columns,
      existingProducts.map((product) => product.sku)
    );

    const batchStatus =
      validation.totalInvalidRecords > 0 ? "review" : "ready";

    const batch = await ImportBatch.create({
      user: req.userId,
      fileName: req.file.originalname,
      columns,
      status: batchStatus,
      totalRows: records.length,
      validRows: validation.totalValidRecords,
      invalidRows: validation.totalInvalidRecords,
    });

    const now = new Date();
    const rowDocuments = [
      ...validation.validRecords.map((record) => ({
        batch: batch._id,
        user: req.userId,
        rowNumber: record.rowNumber,
        originalData: record.originalData,
        data: record.data,
        status: "valid",
        validationErrors: [],
        validatedAt: now,
      })),
      ...validation.invalidRecords.map((record) => ({
        batch: batch._id,
        user: req.userId,
        rowNumber: record.rowNumber,
        originalData: record.originalData,
        data: record.data,
        status: "invalid",
        validationErrors: record.errors,
        validatedAt: now,
      })),
    ];

    try {
      await ImportRow.insertMany(rowDocuments, { ordered: true });
    } catch (error) {
      const cleanup = await Promise.allSettled([
        ImportRow.deleteMany({ batch: batch._id, user: req.userId }),
        ImportBatch.deleteOne({ _id: batch._id, user: req.userId }),
      ]);

      cleanup.forEach((result) => {
        if (result.status === "rejected") {
          console.error("Import batch cleanup failed:", result.reason);
        }
      });

      throw error;
    }

    return res.status(201).json({
      success: true,
      message: "CSV parsed, validated and saved for review.",
      batchId: batch._id,
      importId: batch._id,
      fileName: batch.fileName,
      status: batch.status,
      totalRecords: batch.totalRows,
      totalColumns: columns.length,
      totalValidRecords: batch.validRows,
      totalInvalidRecords: batch.invalidRows,
      columns,
      preview: records.slice(0, 10),
      validRecords: validation.validRecords,
      invalidRecords: validation.invalidRecords,
    });
  } catch (error) {
    if (error.message && /Row length does not match headers/.test(error.message)) {
      error.statusCode = 400;
    }

    next(error);
  }
};
