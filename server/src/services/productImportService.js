import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import ImportBatch from "../models/ImportBatch.js";
import ImportRow from "../models/ImportRow.js";
import Product from "../models/Product.js";
import { normalizeSku } from "../utils/productValidation.js";

const createImportError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const markRowImported = async (row, product, processingToken = null) => {
  const filter = {
    _id: row._id,
    batch: row.batch,
    user: row.user,
    status: { $in: ["processing", "valid", "import_failed"] },
  };

  if (processingToken) {
    filter.processingToken = processingToken;
  }

  await ImportRow.updateOne(filter, {
    $set: {
      status: "imported",
      product: product._id,
      importedAt: new Date(),
      importError: "",
      processingToken: null,
    },
  });
};

const markRowFailed = async (row, processingToken, message) => {
  await ImportRow.updateOne(
    {
      _id: row._id,
      batch: row.batch,
      user: row.user,
      status: "processing",
      processingToken,
    },
    {
      $set: {
        status: "import_failed",
        importError: message,
        processingToken: null,
      },
    }
  );
};

const processImportRow = async (row, processingToken) => {
  const existingSourceProduct = await Product.findOne({
    user: row.user,
    sourceRow: row._id,
  });

  if (existingSourceProduct) {
    await markRowImported(row, existingSourceProduct);
    return "imported";
  }

  const claimedRow = await ImportRow.findOneAndUpdate(
    {
      _id: row._id,
      batch: row.batch,
      user: row.user,
      status: { $in: ["valid", "import_failed"] },
    },
    {
      $set: {
        status: "processing",
        processingToken,
        importError: "",
      },
    },
    { new: true }
  );

  if (!claimedRow) {
    return "not_claimed";
  }

  const productData = {
    user: row.user,
    sku: normalizeSku(row.data.sku),
    name: String(row.data.name).trim(),
    price: Number(row.data.price),
    quantity: Number(row.data.quantity),
    supplierName: String(row.data.supplierName ?? "").trim(),
    sourceBatch: row.batch,
    sourceRow: row._id,
  };

  try {
    const product = await Product.create(productData);
    await markRowImported(claimedRow, product, processingToken);
    return "imported";
  } catch (error) {
    if (error.code === 11000) {
      const existingRowProduct = await Product.findOne({
        user: row.user,
        sourceRow: row._id,
      });

      if (existingRowProduct) {
        await markRowImported(claimedRow, existingRowProduct, processingToken);
        return "imported";
      }

      await markRowFailed(
        claimedRow,
        processingToken,
        "SKU already exists in your product catalog."
      );
      return "import_failed";
    }

    await markRowFailed(
      claimedRow,
      processingToken,
      "Product could not be saved. Review and retry this row."
    );

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return "import_failed";
    }

    throw error;
  }
};

export const commitImportBatch = async (batchId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw createImportError("Invalid import batch ID.", 400);
  }

  const unresolvedInvalidRows = await ImportRow.countDocuments({
    batch: batchId,
    user: userId,
    status: "invalid",
  });

  if (unresolvedInvalidRows > 0) {
    throw createImportError(
      "Correct or skip all invalid records before importing this batch.",
      409
    );
  }

  const processingToken = randomUUID();
  const staleProcessingBefore = new Date(Date.now() - 10 * 60 * 1000);
  const now = new Date();

  const batch = await ImportBatch.findOneAndUpdate(
    {
      _id: batchId,
      user: userId,
      invalidRows: 0,
      $or: [
        { status: { $in: ["ready", "partially_failed"] } },
        {
          status: "processing",
          startedAt: { $lte: staleProcessingBefore },
        },
      ],
    },
    {
      $set: {
        status: "processing",
        startedAt: now,
        processingToken,
        failureMessage: "",
      },
    },
    { new: true }
  );

  if (!batch) {
    const ownedBatch = await ImportBatch.findOne({
      _id: batchId,
      user: userId,
    }).lean();

    if (!ownedBatch) {
      throw createImportError("Import batch not found.", 404);
    }

    if (ownedBatch.invalidRows > 0) {
      throw createImportError(
        "Correct or skip all invalid records before importing this batch.",
        409
      );
    }

    if (ownedBatch.status === "completed") {
      throw createImportError("This batch has already been imported.", 409);
    }

    if (ownedBatch.status === "processing") {
      throw createImportError(
        "This batch is already being processed. Retry after processing is recovered.",
        409
      );
    }

    throw createImportError(
      "This batch is not ready for import. Revalidate it first.",
      409
    );
  }

  try {
    await ImportRow.updateMany(
      {
        batch: batch._id,
        user: userId,
        status: "processing",
        processingToken: { $ne: processingToken },
      },
      {
        $set: {
          status: "import_failed",
          processingToken: null,
          importError: "A previous import attempt was interrupted. Retry this row.",
        },
      }
    );

    const rows = await ImportRow.find({
      batch: batch._id,
      user: userId,
      status: { $in: ["valid", "import_failed"] },
    }).sort({ rowNumber: 1 });

    for (const row of rows) {
      const heartbeat = await ImportBatch.updateOne(
        {
          _id: batch._id,
          user: userId,
          status: "processing",
          processingToken,
        },
        {
          $set: {
            startedAt: new Date(),
          },
        }
      );

      if (heartbeat.modifiedCount !== 1) {
        throw createImportError(
          "Import processing lease was lost. Another retry may have started.",
          409
        );
      }

      await processImportRow(row, processingToken);
    }

    const [
      importedRows,
      failedRows,
      invalidRows,
      validRows,
      skippedRows,
      processingRows,
    ] = await Promise.all([
      ImportRow.countDocuments({
        batch: batch._id,
        user: userId,
        status: "imported",
      }),
      ImportRow.countDocuments({
        batch: batch._id,
        user: userId,
        status: "import_failed",
      }),
      ImportRow.countDocuments({
        batch: batch._id,
        user: userId,
        status: "invalid",
      }),
      ImportRow.countDocuments({
        batch: batch._id,
        user: userId,
        status: "valid",
      }),
      ImportRow.countDocuments({
        batch: batch._id,
        user: userId,
        status: "skipped",
      }),
      ImportRow.countDocuments({
        batch: batch._id,
        user: userId,
        status: "processing",
      }),
    ]);

    const hasFailures =
      failedRows > 0 ||
      invalidRows > 0 ||
      validRows > 0 ||
      processingRows > 0;
    const batchStatus = hasFailures ? "partially_failed" : "completed";

    const updatedBatch = await ImportBatch.findOneAndUpdate(
      {
        _id: batch._id,
        user: userId,
        status: "processing",
        processingToken,
      },
      {
        $set: {
          status: batchStatus,
          validRows,
          invalidRows,
          skippedRows,
          importedRows,
          failedRows: failedRows + processingRows,
          completedAt: hasFailures ? null : new Date(),
          failureMessage: hasFailures
            ? "Some records could not be imported. Review the failed rows and retry."
            : "",
          processingToken: null,
        },
      },
      { new: true }
    );

    if (!updatedBatch) {
      throw createImportError(
        "Batch processing lease was lost before finalization.",
        409
      );
    }

    return {
      batch: updatedBatch,
      importedRows,
      failedRows: failedRows + invalidRows + validRows + processingRows,
      skippedRows,
      remainingValidRows: validRows,
    };
  } catch (error) {
    await ImportBatch.updateOne(
      {
        _id: batch._id,
        user: userId,
        status: "processing",
        processingToken,
      },
      {
        $set: {
          status: "partially_failed",
          failureMessage:
            "Import processing stopped unexpectedly. Retry after reviewing the batch.",
          completedAt: null,
          processingToken: null,
        },
      }
    );

    throw error;
  }
};
