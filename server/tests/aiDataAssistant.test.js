import { describe, expect, test } from "@jest/globals";
import { parseAssistantResponse } from "../src/services/aiDataAssistantService.js";

describe("AI assistant response sanitization", () => {
  test("keeps suggestions limited to fields with validation errors", () => {
    const response = parseAssistantResponse(
      JSON.stringify({
        summary: "The price needs review.",
        issues: [
          {
            field: "price",
            explanation: "The value is negative.",
            recommendedAction: "Check the supplier file.",
          },
          {
            field: "sku",
            explanation: "Unrelated field.",
            recommendedAction: "Ignore this.",
          },
          {
            field: "password",
            explanation: "Unknown field.",
            recommendedAction: "Ignore this.",
          },
        ],
        suggestions: [
          {
            field: "price",
            suggestedValue: 1250.5,
            reason: "The user should verify this against the original supplier record.",
          },
          {
            field: "sku",
            suggestedValue: "VB001",
            reason: "This field did not fail validation.",
          },
        ],
      }),
      new Set(["price"])
    );

    expect(response.issues).toHaveLength(1);
    expect(response.issues[0].field).toBe("price");
    expect(response.suggestions).toHaveLength(1);
    expect(response.suggestions[0].suggestedValue).toBe("1250.5");
  });

  test("does not turn missing or unsupported suggestions into editable values", () => {
    const response = parseAssistantResponse(
      JSON.stringify({
        summary: "The price cannot be inferred.",
        issues: [],
        suggestions: [
          {
            field: "price",
            suggestedValue: null,
            reason: "Verify the source supplier file.",
          },
          {
            field: "price",
            suggestedValue: { guessed: 100 },
            reason: "Invalid response type.",
          },
        ],
      }),
      new Set(["price"])
    );

    expect(response.suggestions).toHaveLength(2);
    expect(response.suggestions[0].suggestedValue).toBeNull();
    expect(response.suggestions[1].suggestedValue).toBeNull();
  });

  test("rejects malformed JSON responses", () => {
    expect(() => parseAssistantResponse("not-json", new Set(["price"]))).toThrow(
      "The AI provider returned an unreadable response."
    );
  });
});
