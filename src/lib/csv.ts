/**
 * Parse RFC 4180-style comma-separated records.
 * Supports quoted commas, escaped quotes, CRLF, and quoted newlines.
 * Empty trailing records are ignored; malformed quoting is rejected.
 */
export function parseCsvRecords(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
        afterQuote = true;
      } else {
        field += char;
      }
      continue;
    }

    if (afterQuote && char !== "," && char !== "\r" && char !== "\n" && char !== " " && char !== "\t") {
      throw new Error(`Unexpected character after closing quote at position ${i}.`);
    }

    if (char === '"' && field.length === 0 && !afterQuote) {
      inQuotes = true;
    } else if (char === ",") {
      record.push(field);
      field = "";
      afterQuote = false;
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && next === "\n") i += 1;
      record.push(field);
      if (record.some((value) => value.length > 0)) records.push(record);
      record = [];
      field = "";
      afterQuote = false;
    } else if (!afterQuote || (char !== " " && char !== "\t")) {
      field += char;
    }
  }

  if (inQuotes) throw new Error("CSV contains an unterminated quoted field.");

  if (field.length > 0 || record.length > 0 || afterQuote) {
    record.push(field);
    if (record.some((value) => value.length > 0)) records.push(record);
  }

  return records;
}

import { Activity, EMISSION_FACTORS } from "../types";

export function isValidIsoDate(value: string): boolean {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isFiniteNonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

export function isCsvUnitCompatible(subType: Activity["subType"], rawUnit: string): boolean {
  if (!rawUnit) return true;
  const unit = rawUnit.toLowerCase();
  const expected = EMISSION_FACTORS[subType].unit;
  if (expected === "kWh") return unit === "kwh";
  return ["litres", "liters", "litros"].includes(unit);
}

export function isDuplicateActivityRow(key: string, seen: Set<string>): boolean {
  if (seen.has(key)) return true;
  seen.add(key);
  return false;
}
