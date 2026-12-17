/**
 * Scope 2 dual-method calculation foundation.
 *
 * No production factors are registered here until their source, geography,
 * reporting year, units, and accounting basis have been independently reviewed.
 */

export type Scope2Method = "location_based" | "market_based";

export type Scope2FactorBasis =
  | "grid_average"
  | "supplier_specific"
  | "contractual_instrument"
  | "residual_mix"
  | "location_based_fallback";

export type Scope2FactorStatus = "approved" | "provisional" | "unresolved";

export interface Scope2FactorRecord {
  id: string;
  version: string;
  method: Scope2Method;
  basis: Scope2FactorBasis;
  geographyCode: string;
  activityYear: number;
  factorKgCO2ePerKWh: number;
  validFrom: string;
  validTo: string;
  status: Scope2FactorStatus;
  /** Required when market-based supplier/contractual data relies on instruments. */
  qualityCriteriaVerified?: boolean;
  source: {
    organization: string;
    title: string;
    url: string;
    publicationDate: string;
    retrievedAt: string;
    reference: string;
  };
}

export interface Scope2CalculationContext {
  geographyCode: string;
  activityDate: string;
}

export type Scope2CalculationResult =
  | {
      status: "calculated";
      method: Scope2Method;
      emissionsKgCO2e: number;
      factorId: string;
      factorVersion: string;
    }
  | {
      status: "unavailable";
      method: Scope2Method;
      reason:
        | "invalid_consumption"
        | "missing_factor"
        | "factor_not_approved"
        | "method_mismatch"
        | "basis_mismatch"
        | "geography_mismatch"
        | "reporting_year_mismatch"
        | "outside_factor_validity"
        | "invalid_factor";
    };

const MARKET_BASED_BASES: readonly Scope2FactorBasis[] = [
  "supplier_specific",
  "contractual_instrument",
  "residual_mix",
  "location_based_fallback",
];

/**
 * Calculate one Scope 2 method only when an approved, applicable factor exists.
 * The caller must invoke this separately for location-based and market-based
 * results. An unresolved legacy factor is never accepted implicitly.
 */
export function calculateScope2Emissions(
  consumptionKWh: number,
  method: Scope2Method,
  factor: Scope2FactorRecord | null | undefined,
  context: Scope2CalculationContext,
): Scope2CalculationResult {
  const unavailable = (
    reason: Extract<Scope2CalculationResult, { status: "unavailable" }>["reason"],
  ): Scope2CalculationResult => ({ status: "unavailable", method, reason });

  if (!Number.isFinite(consumptionKWh) || consumptionKWh < 0) {
    return unavailable("invalid_consumption");
  }

  if (!factor) return unavailable("missing_factor");
  if (factor.status !== "approved") return unavailable("factor_not_approved");
  if (factor.method !== method) return unavailable("method_mismatch");

  const expectedBasis =
    method === "location_based"
      ? factor.basis === "grid_average"
      : MARKET_BASED_BASES.includes(factor.basis);

  if (!expectedBasis) return unavailable("basis_mismatch");
  if (
    method === "market_based" &&
    (factor.basis === "supplier_specific" || factor.basis === "contractual_instrument") &&
    factor.qualityCriteriaVerified !== true
  ) {
    return unavailable("factor_not_approved");
  }
  if (factor.geographyCode !== context.geographyCode) {
    return unavailable("geography_mismatch");
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(context.activityDate) ||
    !Number.isFinite(Date.parse(`${context.activityDate}T00:00:00.000Z`)) ||
    new Date(`${context.activityDate}T00:00:00.000Z`).toISOString().slice(0, 10) !== context.activityDate ||
    !Number.isInteger(factor.activityYear) ||
    new Date(context.activityDate).getUTCFullYear() !== factor.activityYear
  ) {
    return unavailable("reporting_year_mismatch");
  }

  if (
    context.activityDate < factor.validFrom ||
    context.activityDate > factor.validTo
  ) {
    return unavailable("outside_factor_validity");
  }

  if (
    !Number.isFinite(factor.factorKgCO2ePerKWh) ||
    factor.factorKgCO2ePerKWh < 0 ||
    !factor.id.trim() ||
    !factor.version.trim() ||
    !factor.source.organization.trim() ||
    !factor.source.title.trim() ||
    !factor.source.url.trim() ||
    !factor.source.reference.trim()
  ) {
    return unavailable("invalid_factor");
  }

  return {
    status: "calculated",
    method,
    emissionsKgCO2e:
      Math.round(consumptionKWh * factor.factorKgCO2ePerKWh * 100) / 100,
    factorId: factor.id,
    factorVersion: factor.version,
  };
}
