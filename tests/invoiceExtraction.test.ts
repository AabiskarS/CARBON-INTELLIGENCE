import { describe, expect, it } from "vitest";
import { normalizeInvoiceExtraction } from "../src/lib/invoiceExtraction";

describe("normalizeInvoiceExtraction", () => {
  it("preserves complete valid extraction data", () => {
    expect(normalizeInvoiceExtraction({
      billingPeriod: "01/01/2026 - 31/01/2026",
      consumptionKWh: 125.5,
      totalCostEur: 42.1,
      fuelType: "electricity",
      extractedSuccessfully: true,
      explanation: "Values were legible.",
    })).toMatchObject({
      consumptionKWh: 125.5,
      totalCostEur: 42.1,
      fuelType: "electricity",
      extractedSuccessfully: true,
      reviewRequired: false,
      warnings: [],
    });
  });

  it("keeps missing values null rather than converting them to zero", () => {
    const result = normalizeInvoiceExtraction({ extractedSuccessfully: true });
    expect(result.billingPeriod).toBeNull();
    expect(result.consumptionKWh).toBeNull();
    expect(result.totalCostEur).toBeNull();
    expect(result.fuelType).toBeNull();
    expect(result.reviewRequired).toBe(true);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("rejects negative and non-finite numeric values", () => {
    const result = normalizeInvoiceExtraction({
      billingPeriod: "January 2026",
      consumptionKWh: -1,
      totalCostEur: Number.POSITIVE_INFINITY,
      fuelType: "electricity",
      extractedSuccessfully: true,
    });
    expect(result.consumptionKWh).toBeNull();
    expect(result.totalCostEur).toBeNull();
    expect(result.reviewRequired).toBe(true);
  });

  it("rejects unknown fuel types and failed extraction status", () => {
    const result = normalizeInvoiceExtraction({
      billingPeriod: "January 2026",
      consumptionKWh: 10,
      totalCostEur: 5,
      fuelType: "other",
      extractedSuccessfully: false,
    });
    expect(result.fuelType).toBeNull();
    expect(result.reviewRequired).toBe(true);
  });

  it("preserves a genuine zero when the model explicitly returns zero", () => {
    const result = normalizeInvoiceExtraction({
      billingPeriod: "January 2026",
      consumptionKWh: 0,
      totalCostEur: 0,
      fuelType: "electricity",
      extractedSuccessfully: true,
    });
    expect(result.consumptionKWh).toBe(0);
    expect(result.totalCostEur).toBe(0);
    expect(result.reviewRequired).toBe(false);
  });
});
