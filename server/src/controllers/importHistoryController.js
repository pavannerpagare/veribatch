import mongoose from "mongoose";
import ImportRecord from "../models/importRecord.js";

export const getImportHistory = async (req, res, next) => {
  try {
    const imports = await ImportRecord.find({
      user: req.userId,
    })
      .select("-validRecords -invalidRecords")
      .sort({ createdAt: -1 });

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

    const importRecord = await ImportRecord.findOne({
      _id: id,
      user: req.userId,
    });

    if (!importRecord) {
      return res.status(404).json({
        success: false,
        message: "Import record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: importRecord,
    });
  } catch (error) {
    next(error);
  }
};
