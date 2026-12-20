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

const markRowImported = async (row, product) => {
  await ImportRow.updateOne(
    {
      _id: row._id,
      batch: row.batch,
      user: row.user,
      status: { $in: ["processing", "valid", "import_failed"] },
    },
    {
      $set: {
        status: "imported",
        product: product._id,
        importedAt: new Date(),
        importError: "",
      },
    }
  );
};

const processImportRow = async (row) => {
  const existingSourceProduct = await Product.findOne({
    user: row.user,
    sourceRow: row._id,
  });

  if (existingSourceProduct) {
    await markRowImported(row, existingSourceProduct);
    return { status: "imported" };
  }

  const claimedRow = await ImportRow.findOneAndUpdate(
    {
      _id: row._id,
      batch: row.batch,
      user: row.user,
      status: { $in: ["valid", "processing", "import_failed"] },
    },
    {
      $set: {
        status: "processing",
        importError: "",
      },
    },
    { new: true }
  );

  if (!claimedRow) {
    return { status: "skipped" };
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
    await markRowImported(row, product);
    return { status: "imported" };
  } catch (error) {
    if (error.code === 11000) {
      const existingRowProduct = await Product.findOne({
        user: row.user,
        sourceRow: row._id,
      });

      if (existingRowProduct) {
        await markRowImported(row, existingRowProduct);
        return { status: "imported" };
      }

      await ImportRow.updateOne(
        {
          _id: row._id,
          batch: row.batch,
          user: row.user,
          status: "processing",
        },
        {
          $set: {
            status: "import_failed",
            importError: "SKU already exists in your product catalog.",
          },
        }
      );

      return {
        status: "import_failed",
        message: "SKU already exists in your product catalog.",
      };
    }

    await ImportRow.updateOne(
      {
        _id: row._id,
        batch: row.batch,
        user: row.user,
        status: "processing",
      },
      {
        $set: {
          status: "import_failed",
          importError: "Product could not be saved. Review and retry this row.",
        },
      }
    );

    return {
      status: "import_failed",
      message: "Product could not be saved. Review and retry this row.",
    };
  }
};

export const commitImportBatch = async (batchId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw createImportError("Invalid import batch ID.", 400);
  }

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
    const rows = await ImportRow.find({
      batch: batch._id,
      user: userId,
      status: { $in: ["valid", "processing", "import_failed"] },
    }).sort({ rowNumber: 1 });

    for (const row of rows) {
      await processImportRow(row);
    }

    const [importedRows, failedRows, invalidRows, validRows, skippedRows] =
      await Promise.all([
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
      ]);

    const processingRows = await ImportRow.countDocuments({
      batch: batch._id,
      user: userId,
      status: "processing",
    });

    const hasFailures = failedRows > 0 || invalidRows > 0 || processingRows > 0;
    const batchStatus = hasFailures ? "partially_failed" : "completed";

    const updatedBatch = await ImportBatch.findOneAndUpdate(
      {
        _id: batch._id,
        user: userId,
        status: "processing",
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
        },
      },
      { new: true }
    );

    if (!updatedBatch) {
      throw createImportError(
        "Batch processing state changed unexpectedly.",
        409
      );
    }

    return {
      batch: updatedBatch,
      importedRows,
      failedRows: failedRows + invalidRows + processingRows,
      skippedRows,
      remainingValidRows: validRows,
    };
  } catch (error) {
    await ImportBatch.updateOne(
      {
        _id: batch._id,
        user: userId,
        status: "processing",
      },
      {
        $set: {
          status: "partially_failed",
          failureMessage: "Import processing stopped unexpectedly. Retry after reviewing the batch.",
          completedAt: null,
        },
      }
    );

    throw error;
  }
};
