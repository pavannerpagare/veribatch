import mongoose from "mongoose";

const validRecordSchema = new mongoose.Schema(
  {
    rowNumber: {
      type: Number,
      required: true,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  { _id: false }
);

const invalidRecordSchema = new mongoose.Schema(
  {
    rowNumber: {
      type: Number,
      required: true,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    errors: [
      {
        field: {
          type: String,
          required: true,
        },
        message: {
          type: String,
          required: true,
        },
        _id: false,
      },
    ],
  },
  { _id: false }
);

// Main import record schema
const importRecordSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    fileName: {
      type: String,
      required: true,
      trim: true,
    },

    totalRecords: {
      type: Number,
      required: true,
      min: 0,
    },

    totalColumns: {
      type: Number,
      required: true,
      min: 0,
    },

    totalValidRecords: {
      type: Number,
      required: true,
      min: 0,
    },

    totalInvalidRecords: {
      type: Number,
      required: true,
      min: 0,
    },

    columns: {
      type: [String],
      default: [],
    },

    validRecords: {
      type: [validRecordSchema],
      default: [],
    },

    invalidRecords: {
      type: [invalidRecordSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const ImportRecord = mongoose.model(
  "ImportRecord",
  importRecordSchema
);

export default ImportRecord;
