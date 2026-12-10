import { describe, expect, it } from "vitest";
import { isExplicitDemoRequest } from "../src/lib/demoMode";

describe("isExplicitDemoRequest", () => {
  it("accepts only explicit boolean demo flags", () => {
    expect(isExplicitDemoRequest({ isDemo: true })).toBe(true);
    expect(isExplicitDemoRequest({ isDemoMode: true })).toBe(true);
  });

  it("does not infer demo mode from filenames or company names", () => {
    expect(isExplicitDemoRequest({ fileName: "demo-invoice.pdf" })).toBe(false);
    expect(isExplicitDemoRequest({ company: { name: "Demo Enterprises, Lda." } })).toBe(false);
  });

  it("rejects truthy strings and malformed bodies", () => {
    expect(isExplicitDemoRequest({ isDemo: "true" })).toBe(false);
    expect(isExplicitDemoRequest(null)).toBe(false);
    expect(isExplicitDemoRequest("demo")).toBe(false);
  });
});
