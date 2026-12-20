import mongoose from "mongoose";

const importBatchSchema = new mongoose.Schema(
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
    columns: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["review", "ready", "processing", "completed", "partially_failed", "failed"],
      default: "review",
      required: true,
    },
    totalRows: {
      type: Number,
      default: 0,
      min: 0,
    },
    validRows: {
      type: Number,
      default: 0,
      min: 0,
    },
    invalidRows: {
      type: Number,
      default: 0,
      min: 0,
    },
    skippedRows: {
      type: Number,
      default: 0,
      min: 0,
    },
    importedRows: {
      type: Number,
      default: 0,
      min: 0,
    },
    failedRows: {
      type: Number,
      default: 0,
      min: 0,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    processingToken: {
      type: String,
      default: null,
      select: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    failureMessage: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

importBatchSchema.index({ user: 1, createdAt: -1 });
importBatchSchema.index({ user: 1, status: 1 });

const ImportBatch = mongoose.model("ImportBatch", importBatchSchema);

export default ImportBatch;
