const REQUIRED_COLUMNS = ["sku", "name", "price", "quantity"];

const ALLOWED_COLUMNS = new Set([
  "sku",
  "name",
  "price",
  "quantity",
  "suppliername",
]);

const PRICE_PATTERN = /^(?:\d+(?:\.\d+)?|\.\d+)$/;
const QUANTITY_PATTERN = /^\d+$/;

export const normalizeSku = (value) =>
  String(value ?? "").trim().toUpperCase();

const getExistingSkuSet = (existingSkus) => {
  const values =
    existingSkus instanceof Set ? [...existingSkus] : existingSkus || [];

  return new Set(values.map(normalizeSku));
};

const getRecordValue = (record, field) => {
  const key = Object.keys(record).find(
    (header) => String(header).trim().toLowerCase() === field
  );

  return record[key];
};

const normalizeProductRecord = (record) => ({
  sku: normalizeSku(getRecordValue(record, "sku")),
  name: String(getRecordValue(record, "name") ?? "").trim(),
  price: String(getRecordValue(record, "price") ?? "").trim(),
  quantity: String(getRecordValue(record, "quantity") ?? "").trim(),
  supplierName: String(
    getRecordValue(record, "suppliername") ?? ""
  ).trim(),
});

export const validateProductRecords = (
  records,
  headers,
  existingSkus = [],
  options = {}
) => {
  const normalizedHeaders = headers.map((header) =>
    String(header).trim().toLowerCase()
  );

  const missingColumns = REQUIRED_COLUMNS.filter(
    (column) => !normalizedHeaders.includes(column)
  );

  const duplicateColumns = normalizedHeaders.filter(
    (column, index) => normalizedHeaders.indexOf(column) !== index
  );

  const unexpectedColumns = headers.filter(
    (header) => !ALLOWED_COLUMNS.has(String(header).trim().toLowerCase())
  );

  if (
    missingColumns.length > 0 ||
    duplicateColumns.length > 0 ||
    unexpectedColumns.length > 0
  ) {
    return {
      missingColumns,
      duplicateColumns: [...new Set(duplicateColumns)],
      unexpectedColumns,
      validRecords: [],
      invalidRecords: [],
      totalValidRecords: 0,
      totalInvalidRecords: records.length,
    };
  }

  const existingSkuSet = getExistingSkuSet(existingSkus);
  const validRecords = [];
  const invalidRecords = [];
  const normalizedRecords = records.map(normalizeProductRecord);
  const skuCounts = new Map();

  normalizedRecords.forEach(({ sku }) => {
    if (sku) {
      skuCounts.set(sku, (skuCounts.get(sku) || 0) + 1);
    }
  });

  records.forEach((record, index) => {
    const data = normalizedRecords[index];
    const errors = [];

    if (!data.sku) {
      errors.push({
        field: "sku",
        message: "SKU is required.",
      });
    } else {
      if (skuCounts.get(data.sku) > 1) {
        errors.push({
          field: "sku",
          message: "Duplicate SKU in this CSV file.",
        });
      }

      if (existingSkuSet.has(data.sku)) {
        errors.push({
          field: "sku",
          message: "SKU already exists in your products.",
        });
      }
    }

    if (!data.name) {
      errors.push({
        field: "name",
        message: "Product name is required.",
      });
    }

    if (!data.price) {
      errors.push({
        field: "price",
        message: "Price is required.",
      });
    } else if (
      !PRICE_PATTERN.test(data.price) ||
      !Number.isFinite(Number(data.price)) ||
      Number(data.price) < 0
    ) {
      errors.push({
        field: "price",
        message: "Price must be a valid non-negative number.",
      });
    }

    if (!data.quantity) {
      errors.push({
        field: "quantity",
        message: "Quantity is required.",
      });
    } else if (
      !QUANTITY_PATTERN.test(data.quantity) ||
      !Number.isSafeInteger(Number(data.quantity)) ||
      Number(data.quantity) < 0
    ) {
      errors.push({
        field: "quantity",
        message: "Quantity must be a non-negative integer.",
      });
    }

    const result = {
      rowNumber:
        Array.isArray(options.rowNumbers) &&
        Number.isInteger(options.rowNumbers[index])
          ? options.rowNumbers[index]
          : index + 2,
      originalData: record,
      data: {
        ...data,
        price:
          data.price === ""
            ? null
            : PRICE_PATTERN.test(data.price) &&
                Number.isFinite(Number(data.price))
              ? Number(data.price)
              : data.price,
        quantity:
          data.quantity === ""
            ? null
            : QUANTITY_PATTERN.test(data.quantity) &&
                Number.isSafeInteger(Number(data.quantity))
              ? Number(data.quantity)
              : data.quantity,
      },
      errors,
    };

    if (errors.length > 0) {
      invalidRecords.push(result);
    } else {
      validRecords.push(result);
    }
  });

  return {
    missingColumns: [],
    duplicateColumns: [],
    unexpectedColumns: [],
    totalValidRecords: validRecords.length,
    totalInvalidRecords: invalidRecords.length,
    validRecords,
    invalidRecords,
  };
};
