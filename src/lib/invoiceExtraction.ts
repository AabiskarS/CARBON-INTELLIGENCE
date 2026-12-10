export type InvoiceFuelType = "electricity" | "natural_gas";

export interface InvoiceExtraction {
  billingPeriod: string | null;
  consumptionKWh: number | null;
  totalCostEur: number | null;
  fuelType: InvoiceFuelType | null;
  extractedSuccessfully: boolean;
  explanation: string;
  warnings: string[];
  reviewRequired: boolean;
}

/**
 * Normalize untrusted model output. Missing, malformed, negative, or ambiguous
 * values remain null so the review UI cannot mistake them for real zeroes.
 */
export function normalizeInvoiceExtraction(value: unknown): InvoiceExtraction {
  const data = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const warnings: string[] = [];

  const rawPeriod = typeof data.billingPeriod === "string" ? data.billingPeriod.trim() : "";
  const periodIsAmbiguous = /\b(?:or|ou)\b|[;,\n]/i.test(rawPeriod);
  const billingPeriod = rawPeriod && !periodIsAmbiguous ? rawPeriod : null;
  if (billingPeriod === null) {
    warnings.push(periodIsAmbiguous
      ? "Multiple or ambiguous billing periods were detected."
      : "Billing period is missing or unclear.");
  }

  const normalizeNumber = (field: "consumptionKWh" | "totalCostEur", label: string): number | null => {
    const raw = data[field];
    // Gemini's response schema requires numbers. Locale-formatted strings are
    // deliberately not guessed; the user must review and enter them explicitly.
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) {
      warnings.push(`${label} is missing, invalid, or negative.`);
      return null;
    }
    return raw;
  };

  const consumptionKWh = normalizeNumber("consumptionKWh", "Consumption");
  const totalCostEur = normalizeNumber("totalCostEur", "Total cost");

  const fuelType = data.fuelType === "electricity" || data.fuelType === "natural_gas"
    ? data.fuelType
    : null;
  if (fuelType === null) warnings.push("Fuel type is missing or ambiguous.");

  const extractedSuccessfully = data.extractedSuccessfully === true;
  const explanation = typeof data.explanation === "string" && data.explanation.trim()
    ? data.explanation.trim()
    : "Extraction requires manual verification.";
  if (!extractedSuccessfully) warnings.push("The document was not confidently identified as a complete utility-bill extraction.");

  return {
    billingPeriod,
    consumptionKWh,
    totalCostEur,
    fuelType,
    extractedSuccessfully,
    explanation,
    warnings,
    reviewRequired: warnings.length > 0,
  };
}
