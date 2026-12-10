import { describe, expect, it } from "vitest";
import { parseCsvRecords } from "../src/lib/csv";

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
