import mongoose from "mongoose";
import Product from "../models/Product.js";
import { normalizeSku } from "../utils/productValidation.js";

const createProductError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const escapeRegex = (value) =>
  value.replace(/[.*+?^\${}()|[\]\\]/g, "\\$&");

const PRICE_PATTERN = /^(?:\d+(?:\.\d+)?|\.\d+)$/;
const QUANTITY_PATTERN = /^\d+$/;

const getProductId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createProductError("Invalid product ID.", 400);
  }
};

export const getProducts = async (req, res, next) => {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 10, 1),
      100
    );
    const search = String(req.query.search || "").trim();
    const filter = { user: req.userId };

    if (search) {
      const expression = new RegExp(escapeRegex(search), "i");
      filter.$or = [
        { sku: expression },
        { name: expression },
        { supplierName: expression },
      ];
    }

    const [products, totalProducts] = await Promise.all([
      Product.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: products,
      pagination: {
        page,
        limit,
        totalProducts,
        totalPages: Math.ceil(totalProducts / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getProductById = async (req, res, next) => {
  try {
    getProductId(req.params.id);

    const product = await Product.findOne({
      _id: req.params.id,
      user: req.userId,
    }).lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProduct = async (req, res, next) => {
  try {
    getProductId(req.params.id);

    const allowedFields = new Set([
      "sku",
      "name",
      "price",
      "quantity",
      "supplierName",
    ]);
    const data = req.body || {};
    const fields = Object.keys(data);
    const unsupportedFields = fields.filter(
      (field) => !allowedFields.has(field)
    );

    if (fields.length === 0 || unsupportedFields.length > 0) {
      return res.status(400).json({
        success: false,
        message:
          unsupportedFields.length > 0
            ? "Unsupported product fields: " + unsupportedFields.join(", ") + "."
            : "Provide at least one product field to update.",
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      user: req.userId,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    if (Object.hasOwn(data, "sku")) {
      if (typeof data.sku !== "string" || !normalizeSku(data.sku)) {
        return res.status(400).json({
          success: false,
          message: "SKU must be a non-empty string.",
        });
      }
      product.sku = normalizeSku(data.sku);
    }

    if (Object.hasOwn(data, "name")) {
      if (typeof data.name !== "string" || !data.name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Product name is required.",
        });
      }
      product.name = data.name.trim();
    }

    if (Object.hasOwn(data, "price")) {
      if (
        (typeof data.price !== "number" && typeof data.price !== "string") ||
        String(data.price).trim() === "" ||
        !PRICE_PATTERN.test(String(data.price)) ||
        !Number.isFinite(Number(data.price)) ||
        Number(data.price) < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Price must be a valid non-negative number.",
        });
      }
      product.price = Number(data.price);
    }

    if (Object.hasOwn(data, "quantity")) {
      if (
        (typeof data.quantity !== "number" && typeof data.quantity !== "string") ||
        !QUANTITY_PATTERN.test(String(data.quantity)) ||
        !Number.isSafeInteger(Number(data.quantity))
      ) {
        return res.status(400).json({
          success: false,
          message: "Quantity must be a non-negative integer.",
        });
      }
      product.quantity = Number(data.quantity);
    }

    if (Object.hasOwn(data, "supplierName")) {
      if (typeof data.supplierName !== "string") {
        return res.status(400).json({
          success: false,
          message: "Supplier name must be a string.",
        });
      }
      product.supplierName = data.supplierName.trim();
    }

    await product.save();

    return res.status(200).json({
      success: true,
      message: "Product updated successfully.",
      data: product,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This SKU already exists in your product catalog.",
      });
    }
    next(error);
  }
};

export const deleteProduct = async (req, res, next) => {
  try {
    getProductId(req.params.id);

    const product = await Product.findOneAndDelete({
      _id: req.params.id,
      user: req.userId,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};
