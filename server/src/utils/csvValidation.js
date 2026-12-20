const REQUIRED_COLUMNS = ["name", "email", "age"];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateCSVRecords = (records, headers) => {
  const normalizedHeaders = headers.map((header) =>
    String(header).trim().toLowerCase()
  );

  const missingColumns = REQUIRED_COLUMNS.filter(
    (column) => !normalizedHeaders.includes(column)
  );

  const duplicateColumns = normalizedHeaders.filter(
    (column, index) => normalizedHeaders.indexOf(column) !== index
  );

  if (missingColumns.length > 0 || duplicateColumns.length > 0) {
    return {
      missingColumns,
      duplicateColumns,
      validRecords: [],
      invalidRecords: [],
      totalValidRecords: 0,
      totalInvalidRecords: records.length,
    };
  }

  const validRecords = [];
  const invalidRecords = [];
  const seenEmails = new Set();

  records.forEach((record, index) => {
    const errors = [];

    const getValue = (field) => {
      const key = Object.keys(record).find(
        (header) => header.trim().toLowerCase() === field
      );

      return String(record[key] ?? "").trim();
    };

    const name = getValue("name");
    const email = getValue("email").toLowerCase();
    const age = getValue("age");

    // Validate name
    if (!name) {
      errors.push({
        field: "name",
        message: "Name is required.",
      });
    }

    // Validate email
    if (!email) {
      errors.push({
        field: "email",
        message: "Email is required.",
      });
    } else if (!EMAIL_REGEX.test(email)) {
      errors.push({
        field: "email",
        message: "Invalid email format.",
      });
    } else if (seenEmails.has(email)) {
      errors.push({
        field: "email",
        message: "Duplicate email address.",
      });
    } else {
      seenEmails.add(email);
    }

    // Validate age
    if (!age) {
      errors.push({
        field: "age",
        message: "Age is required.",
      });
    } else if (!/^\d+$/.test(age) || Number(age) <= 0) {
      errors.push({
        field: "age",
        message: "Age must be a positive integer.",
      });
    }

    const result = {
      rowNumber: index + 2,
      data: record,
    };

    if (errors.length > 0) {
      invalidRecords.push({
        ...result,
        errors,
      });
    } else {
      validRecords.push(result);
    }
  });

  return {
    missingColumns: [],
    duplicateColumns: [],
    totalValidRecords: validRecords.length,
    totalInvalidRecords: invalidRecords.length,
    validRecords,
    invalidRecords,
  };
};