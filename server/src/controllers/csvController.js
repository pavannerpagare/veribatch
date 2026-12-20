import csv from "csv-parser";
import { Readable } from "stream";

export const uploadCSV = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Please upload a valid CSV file.",
    });
  }

  const records = [];

  const parser = csv();

  parser.on("data", (row) => {
    records.push(row);
  });

  parser.on("end", () => {
    if (records.length === 0) {
      return res.status(400).json({
        success: false,
        message: "CSV file is empty or contains no data rows.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "CSV file parsed successfully.",
      totalRecords: records.length,
      data: records,
    });
  });

  parser.on("error", (error) => {
    next(error);
  });

  Readable.from([req.file.buffer]).pipe(parser);
};