import {
  revalidateImportBatch,
} from "../services/importRowService.js";

const sendBatchUpdate = (res, result, message) => {
  const updatedRow = result.rows.find(
    (row) =>
      row._id.toString() ===
      (result.editedRowId || result.skippedRowId)
  );

  return res.status(200).json({
    success: true,
    message,
    batch: {
      id: result.batch._id,
      status: result.batch.status,
      totalRows: result.batch.totalRows,
      validRows: result.batch.validRows,
      invalidRows: result.batch.invalidRows,
      skippedRows: result.batch.skippedRows,
    },
    row: updatedRow
      ? {
          id: updatedRow._id,
          rowNumber: updatedRow.rowNumber,
          data: updatedRow.data,
          status: updatedRow.status,
          validationErrors: updatedRow.validationErrors,
        }
      : null,
    rows: result.rows.map((row) => ({
      id: row._id,
      rowNumber: row.rowNumber,
      data: row.data,
      status: row.status,
      validationErrors: row.validationErrors,
    })),
  });
};

export const editImportRow = async (req, res, next) => {
  try {
    const { batchId, rowId } = req.params;
    const { data } = req.body || {};

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      Object.keys(data).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one product field to update.",
      });
    }

    const result = await revalidateImportBatch(
      batchId,
      req.userId,
      {
        editedRowId: rowId,
        newData: data,
      }
    );

    result.editedRowId = rowId;

    return sendBatchUpdate(
      res,
      result,
      "Record updated and batch revalidated."
    );
  } catch (error) {
    next(error);
  }
};

export const skipImportRow = async (req, res, next) => {
  try {
    const { batchId, rowId } = req.params;

    const result = await revalidateImportBatch(
      batchId,
      req.userId,
      {
        skippedRowId: rowId,
      }
    );

    result.skippedRowId = rowId;

    return sendBatchUpdate(
      res,
      result,
      "Record skipped and batch revalidated."
    );
  } catch (error) {
    next(error);
  }
};

export const revalidateBatch = async (req, res, next) => {
  try {
    const { batchId } = req.params;

    const result = await revalidateImportBatch(
      batchId,
      req.userId
    );

    return sendBatchUpdate(
      res,
      result,
      "Import batch revalidated successfully."
    );
  } catch (error) {
    next(error);
  }
};
