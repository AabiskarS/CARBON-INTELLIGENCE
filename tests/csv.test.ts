import { describe, expect, it } from "vitest";
import { parseCsvRecords, isValidIsoDate, isFiniteNonNegative, isCsvUnitCompatible, isDuplicateActivityRow } from "../src/lib/csv";

describe("parseCsvRecords", () => {
  it("parses ordinary comma-separated records", () => {
    expect(parseCsvRecords("date,facility,value\n2026-01-01,Plant,10")).toEqual([
      ["date", "facility", "value"],
      ["2026-01-01", "Plant", "10"],
    ]);
  });

  it("supports quoted commas and escaped quotes", () => {
    expect(parseCsvRecords('facility,description\nPlant,"Usage, north ""wing"""')).toEqual([
      ["facility", "description"],
      ["Plant", 'Usage, north "wing"'],
    ]);
  });

  it("supports CRLF and newlines inside quoted fields", () => {
    expect(parseCsvRecords('date,description\r\n2026-01-01,"first line\r\nsecond line"')).toEqual([
      ["date", "description"],
      ["2026-01-01", "first line\r\nsecond line"],
    ]);
  });

  it("strips a UTF-8 BOM and ignores blank trailing records", () => {
    expect(parseCsvRecords("\uFEFFa,b\n1,2\n\n")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("rejects unterminated quoted fields", () => {
    expect(() => parseCsvRecords('a,b\n1,"broken')).toThrow("unterminated quoted field");
  });

  it("rejects unexpected characters after a closing quote", () => {
    expect(() => parseCsvRecords('a,b\n1,"value"x')).toThrow("Unexpected character");
  });
});

describe("CSV activity validation helpers", () => {
  it("accepts real ISO dates and rejects impossible calendar dates", () => {
    expect(isValidIsoDate("2026-02-28")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("28/02/2026")).toBe(false);
  });

  it("accepts only finite non-negative measurements", () => {
    expect(isFiniteNonNegative(0)).toBe(true);
    expect(isFiniteNonNegative(12.5)).toBe(true);
    expect(isFiniteNonNegative(-1)).toBe(false);
    expect(isFiniteNonNegative(Number.NaN)).toBe(false);
    expect(isFiniteNonNegative(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it("checks units against fuel subtype", () => {
    expect(isCsvUnitCompatible("electricity", "kWh")).toBe(true);
    expect(isCsvUnitCompatible("natural_gas", "kWh")).toBe(true);
    expect(isCsvUnitCompatible("diesel", "litres")).toBe(true);
    expect(isCsvUnitCompatible("petrol", "kWh")).toBe(false);
    expect(isCsvUnitCompatible("electricity", "litres")).toBe(false);
  });

  it("detects duplicate activity keys deterministically", () => {
    const seen = new Set<string>();
    expect(isDuplicateActivityRow("row-1", seen)).toBe(false);
    expect(isDuplicateActivityRow("row-1", seen)).toBe(true);
  });
});
