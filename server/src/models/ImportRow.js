import mongoose from "mongoose";

const rowErrorSchema = new mongoose.Schema(
  {
    field: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    _id: false,
  }
);

const importRowSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ImportBatch",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    rowNumber: {
      type: Number,
      required: true,
      min: 2,
    },
    originalData: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      enum: ["valid", "invalid", "skipped", "processing", "imported", "import_failed"],
      default: "invalid",
      required: true,
    },
    validationErrors: {
      type: [rowErrorSchema],
      default: [],
    },
    importError: {
      type: String,
      default: "",
      trim: true,
    },
    processingToken: {
      type: String,
      default: null,
      select: false,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    correctedAt: {
      type: Date,
      default: null,
    },
    validatedAt: {
      type: Date,
      default: null,
    },
    importedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

importRowSchema.index({ batch: 1, rowNumber: 1 }, { unique: true });
importRowSchema.index({ user: 1, batch: 1 });
importRowSchema.index({ batch: 1, status: 1 });
importRowSchema.index({ user: 1, status: 1 });

const ImportRow = mongoose.model("ImportRow", importRowSchema);

export default ImportRow;
