import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isFinite,
        message: "Price must be a finite number.",
      },
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Quantity must be a non-negative safe integer.",
      },
    },
    supplierName: {
      type: String,
      trim: true,
      default: "",
    },
    sourceBatch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ImportBatch",
      default: null,
    },
    sourceRow: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ImportRow",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index(
  { user: 1, sku: 1 },
  { unique: true, name: "unique_sku_per_user" }
);

productSchema.index(
  { user: 1, sourceRow: 1 },
  {
    unique: true,
    partialFilterExpression: { sourceRow: { $type: "objectId" } },
    name: "unique_imported_row_per_user",
  }
);

productSchema.index({ user: 1, createdAt: -1 });

const Product = mongoose.model("Product", productSchema);

export default Product;
