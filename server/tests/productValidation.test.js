import request from "supertest";
import { describe, expect, test } from "@jest/globals";
import app from "../src/app.js";
import { validateProductRecords } from "../src/utils/productValidation.js";

const headers = ["sku", "name", "price", "quantity", "supplierName"];

describe("Product CSV validation", () => {
  test("accepts zero price and zero quantity", () => {
    const result = validateProductRecords(
      [
        {
          sku: "SKU001",
          name: "Laptop",
          price: "0",
          quantity: "0",
          supplierName: "ABC",
        },
      ],
      headers
    );

    expect(result.totalValidRecords).toBe(1);
    expect(result.totalInvalidRecords).toBe(0);
    expect(result.validRecords[0].data.price).toBe(0);
    expect(result.validRecords[0].data.quantity).toBe(0);
  });

  test("accepts decimal prices and integer quantities", () => {
    const result = validateProductRecords(
      [
        {
          sku: "SKU002",
          name: "Keyboard",
          price: "1200.50",
          quantity: "25",
        },
      ],
      headers
    );

    expect(result.totalValidRecords).toBe(1);
    expect(result.validRecords[0].data.price).toBe(1200.5);
    expect(result.validRecords[0].data.quantity).toBe(25);
  });

  test("marks every row with a duplicate SKU as invalid", () => {
    const result = validateProductRecords(
      [
        { sku: "sku001", name: "Mouse", price: "10.50", quantity: "2" },
        { sku: "SKU001", name: "Keyboard", price: "20", quantity: "3" },
      ],
      headers
    );

    expect(result.totalValidRecords).toBe(0);
    expect(result.totalInvalidRecords).toBe(2);
    expect(
      result.invalidRecords.every((row) =>
        row.errors.some((error) => error.message.includes("Duplicate SKU"))
      )
    ).toBe(true);
  });

  test("detects an SKU already in the user's product catalog", () => {
    const result = validateProductRecords(
      [
        { sku: "sku003", name: "Monitor", price: "125.75", quantity: "4" },
      ],
      headers,
      ["SKU003"]
    );

    expect(result.totalInvalidRecords).toBe(1);
    expect(result.invalidRecords[0].errors[0].field).toBe("sku");
  });

  test("rejects negative prices and decimal quantities", () => {
    const result = validateProductRecords(
      [
        { sku: "SKU004", name: "Desk", price: "-5", quantity: "1" },
        { sku: "SKU005", name: "Chair", price: "5", quantity: "1.5" },
      ],
      headers
    );

    expect(result.totalInvalidRecords).toBe(2);
    expect(result.invalidRecords[0].errors.some((error) => error.field === "price")).toBe(true);
    expect(result.invalidRecords[1].errors.some((error) => error.field === "quantity")).toBe(true);
  });

  test("rejects missing and unsupported CSV columns", () => {
    const missing = validateProductRecords([], ["sku", "name", "price"]);
    const unexpected = validateProductRecords(
      [],
      ["sku", "name", "price", "quantity", "city"]
    );

    expect(missing.missingColumns).toContain("quantity");
    expect(unexpected.unexpectedColumns).toContain("city");
  });
});

describe("Protected API routes", () => {
  test("rejects product catalog access without a JWT", async () => {
    const response = await request(app).get("/api/products");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test("rejects product CSV upload without a JWT", async () => {
    const response = await request(app).post("/api/imports/upload");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  test("rejects AI row assistance without a JWT", async () => {
    const response = await request(app).post(
      "/api/imports/507f1f77bcf86cd799439011/rows/507f1f77bcf86cd799439012/ai-assist"
    );

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  test("rejects registration with missing fields", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("All fields are required");
  });

  test("rejects login with missing credentials", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Email and password are required");
  });
});
