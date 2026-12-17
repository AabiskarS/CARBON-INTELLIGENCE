import { describe, expect, it } from "vitest";
import {
  calculateScope2Emissions,
  type Scope2FactorRecord,
} from "../src/lib/scope2";

const locationFactor: Scope2FactorRecord = {
  id: "test-pt-location-2025",
  version: "1.0.0",
  method: "location_based",
  basis: "grid_average",
  geographyCode: "PT-CONT",
  activityYear: 2025,
  factorKgCO2ePerKWh: 0.1,
  validFrom: "2025-01-01",
  validTo: "2025-12-31",
  status: "approved",
  source: {
    organization: "Test source",
    title: "Test location factor",
    url: "https://example.test/location-factor",
    publicationDate: "2026-01-01",
    retrievedAt: "2026-01-02",
    reference: "Table 1",
  },
};

const marketFactor: Scope2FactorRecord = {
  ...locationFactor,
  id: "test-pt-market-2025",
  method: "market_based",
  basis: "residual_mix",
  factorKgCO2ePerKWh: 0.4,
};

const context = {
  geographyCode: "PT-CONT",
  activityDate: "2025-06-30",
};

describe("calculateScope2Emissions", () => {
  it("calculates a location-based result with its own approved grid factor", () => {
    expect(calculateScope2Emissions(1000, "location_based", locationFactor, context)).toEqual({
      status: "calculated",
      method: "location_based",
      emissionsKgCO2e: 100,
      factorId: "test-pt-location-2025",
      factorVersion: "1.0.0",
    });
  });

  it("calculates a market-based result independently from a residual-mix factor", () => {
    expect(calculateScope2Emissions(1000, "market_based", marketFactor, context)).toEqual({
      status: "calculated",
      method: "market_based",
      emissionsKgCO2e: 400,
      factorId: "test-pt-market-2025",
      factorVersion: "1.0.0",
    });
  });

  it("does not silently reuse a location-based factor for market-based reporting", () => {
    expect(calculateScope2Emissions(1000, "market_based", locationFactor, context)).toMatchObject({
      status: "unavailable",
      reason: "method_mismatch",
    });
  });

  it("keeps unresolved and provisional factors unavailable", () => {
    for (const status of ["unresolved", "provisional"] as const) {
      expect(calculateScope2Emissions(1000, "location_based", {
        ...locationFactor,
        status,
      }, context)).toMatchObject({ status: "unavailable", reason: "factor_not_approved" });
    }
  });

  it("requires a factor for the same geography and reporting year", () => {
    expect(calculateScope2Emissions(1000, "location_based", locationFactor, {
      ...context,
      geographyCode: "PT-MAD",
    })).toMatchObject({ status: "unavailable", reason: "geography_mismatch" });

    expect(calculateScope2Emissions(1000, "location_based", locationFactor, {
      ...context,
      activityDate: "2024-06-30",
    })).toMatchObject({ status: "unavailable", reason: "reporting_year_mismatch" });
  });

  it("rejects activity dates outside a factor's validity window", () => {
    expect(calculateScope2Emissions(1000, "location_based", locationFactor, {
      ...context,
      activityDate: "2025-12-31",
    })).toMatchObject({ status: "unavailable", reason: "reporting_year_mismatch" });
  });

  it("rejects negative and non-finite consumption", () => {
    expect(calculateScope2Emissions(-1, "location_based", locationFactor, context))
      .toMatchObject({ status: "unavailable", reason: "invalid_consumption" });
    expect(calculateScope2Emissions(Number.NaN, "location_based", locationFactor, context))
      .toMatchObject({ status: "unavailable", reason: "invalid_consumption" });
  });

  it("requires Scope 2 Quality Criteria evidence for supplier and contractual factors", () => {
    for (const basis of ["supplier_specific", "contractual_instrument"] as const) {
      expect(calculateScope2Emissions(1000, "market_based", {
        ...marketFactor,
        basis,
      }, context)).toMatchObject({ status: "unavailable", reason: "factor_not_approved" });
    }
    expect(calculateScope2Emissions(1000, "market_based", {
      ...marketFactor,
      basis: "supplier_specific",
      qualityCriteriaVerified: true,
    }, context)).toMatchObject({ status: "calculated" });
  });

  it("rejects impossible calendar dates", () => {
    expect(calculateScope2Emissions(1000, "location_based", locationFactor, {
      ...context,
      activityDate: "2025-02-31",
    })).toMatchObject({ status: "unavailable", reason: "reporting_year_mismatch" });
  });

  it("does not calculate when the factor basis is inconsistent with its method", () => {
    expect(calculateScope2Emissions(1000, "location_based", {
      ...locationFactor,
      basis: "residual_mix",
    }, context)).toMatchObject({ status: "unavailable", reason: "basis_mismatch" });
  });
});
