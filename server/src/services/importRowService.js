import mongoose from "mongoose";
import ImportBatch from "../models/ImportBatch.js";
import ImportRow from "../models/ImportRow.js";
import Product from "../models/Product.js";
import {
  normalizeSku,
  validateProductRecords,
} from "../utils/productValidation.js";

const EDITABLE_BATCH_STATUSES = ["review", "ready", "partially_failed"];

const createServiceError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

export const revalidateImportBatch = async (
  batchId,
  userId,
  { editedRowId = null, newData = null, skippedRowId = null } = {}
) => {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw createServiceError("Invalid import batch ID.", 400);
  }

  if (
    editedRowId &&
    !mongoose.Types.ObjectId.isValid(editedRowId)
  ) {
    throw createServiceError("Invalid import row ID.", 400);
  }

  if (
    skippedRowId &&
    !mongoose.Types.ObjectId.isValid(skippedRowId)
  ) {
    throw createServiceError("Invalid import row ID.", 400);
  }

  const batch = await ImportBatch.findOne({
    _id: batchId,
    user: userId,
  });

  if (!batch) {
    throw createServiceError("Import batch not found.", 404);
  }

  if (!EDITABLE_BATCH_STATUSES.includes(batch.status)) {
    throw createServiceError(
      "This batch can no longer be modified.",
      409
    );
  }

  const rows = await ImportRow.find({
    batch: batch._id,
    user: userId,
  }).sort({ rowNumber: 1 });

  if (rows.length === 0) {
    throw createServiceError("Import batch contains no rows.", 400);
  }

  const rowMap = new Map(rows.map((row) => [row._id.toString(), row]));

  if (editedRowId && !rowMap.has(editedRowId)) {
    throw createServiceError("Import row not found in this batch.", 404);
  }

  if (
    editedRowId &&
    ["skipped", "imported"].includes(rowMap.get(editedRowId).status)
  ) {
    throw createServiceError(
      "Skipped or imported rows cannot be edited.",
      409
    );
  }

  if (skippedRowId && !rowMap.has(skippedRowId)) {
    throw createServiceError("Import row not found in this batch.", 404);
  }

  if (
    skippedRowId &&
    ["imported", "processing"].includes(rowMap.get(skippedRowId).status)
  ) {
    throw createServiceError(
      "Imported or processing rows cannot be skipped.",
      409
    );
  }

  if (editedRowId && skippedRowId) {
    throw createServiceError(
      "A row cannot be edited and skipped in the same request.",
      400
    );
  }

  if (editedRowId) {
    const editableFields = new Set([
      "sku",
      "name",
      "price",
      "quantity",
      "supplierName",
    ]);
    const fields = Object.keys(newData || {});
    const unsupportedFields = fields.filter(
      (field) => !editableFields.has(field)
    );

    if (fields.length === 0 || unsupportedFields.length > 0) {
      throw createServiceError(
        unsupportedFields.length > 0
          ? `Unsupported product fields: ${unsupportedFields.join(", ")}.`
          : "Provide at least one supported product field.",
        400
      );
    }

    for (const [field, value] of Object.entries(newData)) {
      const isTextField = ["sku", "name", "supplierName"].includes(field);
      const validType =
        value === null ||
        (isTextField
          ? typeof value === "string"
          : typeof value === "string" || typeof value === "number");

      if (!validType) {
        throw createServiceError(
          `Invalid value type for ${field}.`,
          400
        );
      }
    }
  }

  const now = new Date();
  const activeRows = [];

  rows.forEach((row) => {
    const rowId = row._id.toString();

    if (rowId === skippedRowId) {
      row.status = "skipped";
      row.validationErrors = [];
      row.importError = "";
      row.validatedAt = now;
      return;
    }

    if (row.status === "skipped" || row.status === "imported") {
      return;
    }

    if (rowId === editedRowId) {
      const allowedFields = new Set([
        "sku",
        "name",
        "price",
        "quantity",
        "supplierName",
      ]);
      const unsupportedFields = Object.keys(newData || {}).filter(
        (field) => !allowedFields.has(field)
      );

      if (unsupportedFields.length > 0) {
        throw createServiceError(
          `Unsupported product fields: ${unsupportedFields.join(", ")}.`,
          400
        );
      }

      row.data = { ...row.data, ...newData };
      row.correctedAt = now;
    }

    activeRows.push(row);
  });

  const skus = [
    ...new Set(
      activeRows
        .map((row) => normalizeSku(row.data?.sku))
        .filter(Boolean)
    ),
  ];

  const activeRowIds = activeRows.map((row) => row._id);

  const existingProducts = skus.length
    ? await Product.find({
        user: userId,
        sku: { $in: skus },
        sourceRow: { $nin: activeRowIds },
      })
        .select("sku")
        .lean()
    : [];

  const validation = validateProductRecords(
    activeRows.map((row) => row.data),
    batch.columns,
    existingProducts.map((product) => product.sku),
    { rowNumbers: activeRows.map((row) => row.rowNumber) }
  );

  if (
    validation.missingColumns.length > 0 ||
    validation.duplicateColumns.length > 0 ||
    validation.unexpectedColumns.length > 0
  ) {
    throw createServiceError(
      "The stored batch headers are invalid and cannot be revalidated.",
      409
    );
  }

  const validationByRow = new Map();

  validation.validRecords.forEach((record) => {
    validationByRow.set(record.rowNumber, {
      status: "valid",
      data: record.data,
      validationErrors: [],
    });
  });

  validation.invalidRecords.forEach((record) => {
    validationByRow.set(record.rowNumber, {
      status: "invalid",
      data: record.data,
      validationErrors: record.errors,
    });
  });

  const operations = rows.map((row) => {
    const rowId = row._id.toString();

    if (
      rowId === skippedRowId ||
      row.status === "skipped" ||
      row.status === "imported"
    ) {
      return {
        updateOne: {
          filter: { _id: row._id, batch: batch._id, user: userId },
          update: {
            $set: {
              status: row.status,
              validationErrors: row.validationErrors,
              importError: row.importError,
              ...(rowId === skippedRowId ? { validatedAt: now } : {}),
            },
          },
        },
      };
    }

    const result = validationByRow.get(row.rowNumber);

    return {
      updateOne: {
        filter: { _id: row._id, batch: batch._id, user: userId },
        update: {
          $set: {
            data: result.data,
            status: result.status,
            validationErrors: result.validationErrors,
            importError: "",
            validatedAt: now,
            ...(rowId === editedRowId ? { correctedAt: now } : {}),
          },
        },
      },
    };
  });

  await ImportRow.bulkWrite(operations, { ordered: true });

  const counts = {
    validRows: validation.totalValidRecords,
    invalidRows: validation.totalInvalidRecords,
    skippedRows: rows.filter(
      (row) => row._id.toString() === skippedRowId || row.status === "skipped"
    ).length,
    importedRows: rows.filter((row) => row.status === "imported").length,
    failedRows: 0,
  };

  batch.set(counts);
  batch.status = counts.invalidRows > 0 ? "review" : "ready";
  await batch.save();

  const updatedRows = await ImportRow.find({
    batch: batch._id,
    user: userId,
  })
    .sort({ rowNumber: 1 })
    .lean();

  return {
    batch,
    rows: updatedRows,
    validation,
  };
};
