import { commitImportBatch } from "../services/productImportService.js";

export const commitBatch = async (req, res, next) => {
  try {
    const result = await commitImportBatch(
      req.params.batchId,
      req.userId
    );

    return res.status(200).json({
      success: true,
      message:
        result.batch.status === "completed"
          ? "All approved records were imported successfully."
          : "Import finished with some records requiring attention.",
      batch: {
        id: result.batch._id,
        status: result.batch.status,
        totalRows: result.batch.totalRows,
        importedRows: result.importedRows,
        failedRows: result.failedRows,
        skippedRows: result.skippedRows,
        remainingValidRows: result.remainingValidRows,
        completedAt: result.batch.completedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};
