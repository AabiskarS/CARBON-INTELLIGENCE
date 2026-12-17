# Scope 2 dual-method reporting — implementation design

## Owner decision

**Approved direction: Option B — separate location-based and market-based Scope 2 results.**

The two methods must be calculated independently, labelled explicitly, and retain separate factor IDs, versions, sources, geographies, reporting years, validity periods, and calculation provenance. They must never be blended into one Scope 2 number.

## Accounting rules

- Location-based reporting uses an appropriate average grid emissions factor for the electricity-consuming facility's grid/geography and activity year.
- Market-based reporting follows the applicable data hierarchy: qualifying contractual instruments or supplier-specific data first, then an applicable residual mix where available; if no residual mix is available, a documented fallback may be required.
- Contractual instruments must be checked against the applicable GHG Protocol Scope 2 Quality Criteria before use.
- If the market-based method is not applicable in a market, the application must explain the basis and must not imply that a market-specific factor exists.
- Results are reported in kg CO2e and are separately traceable to factor records and source references.
- Historical calculations remain pinned to the factor version used at the time. A factor update must not silently rewrite prior results.

## Source assessment and restrictions

### Location-based candidate source: APA Portugal 2025

APA's 2025 publication reports 2023 electricity-production factors by Portuguese region. It describes a production-system calculation using national power-system GHG emissions divided by electricity produced. These values are useful evidence about the Portuguese generation mix, but they are **not automatically approved as consumption-based location-based Scope 2 factors**. The production/consumption boundary, imports/exports treatment, region, reporting-year alignment, and gas coverage must be reconciled before loading any value.

Source: https://apambiente.pt/en/node/1678

### Market-based candidate source: AIB residual mix

AIB published its 2025 residual-mix report on 28 May 2026. AIB describes residual mix as the electricity consumption whose attributes are not tracked through cancelled Guarantees of Origin or other reliable tracking mechanisms. The report's country table and data workbook must be inspected to verify Portugal's exact factor, units, gas coverage, and applicable reporting period before use.

Sources:
- https://www.aib-net.org/facts/european-residual-mix/2025
- https://www.aib-net.org/faq/residual-mix

The 2024 Portugal residual-mix figure previously identified in the research is direct CO2 content, not automatically a CO2e factor. It must not be copied into a kgCO2e/kWh field without a supported gas-coverage and conversion basis.

### Accounting guidance

The GHG Protocol Scope 2 Guidance defines location-based and market-based accounting separately and sets quality criteria for contractual instruments. The application must preserve evidence of those checks.

Sources:
- https://ghgprotocol.org/scope-2-guidance
- https://ghgprotocol.org/sites/default/files/standards/Scope%202%20Guidance_Final_Sept26.pdf

## Implemented foundation in this change

- Adds a method-specific factor record contract with factor ID/version, geography, activity year, validity dates, method, basis, approval status, and source metadata.
- Adds a calculation function that returns an explicit unavailable result unless a factor is approved and matches method, geography, reporting year, validity window, and basis.
- Adds tests proving location-based and market-based calculations remain separate and unresolved/provisional factors cannot produce reported results.
- Does not register production factors or change the existing 0.235 kgCO2e/kWh legacy coefficient.
- Does not yet change dashboard totals, activity persistence, or report exports. Those require a follow-on integration after factor-source approval and a backward-compatible historical-data migration plan.

## Required before activating production factors

1. Confirm the location-based Portuguese grid-average factor source, including mainland/Madeira/Azores coverage and year.
2. Extract and verify the Portugal AIB residual-mix factor for the selected activity year, including whether the published metric is CO2-only or CO2e.
3. Define supplier-specific and contractual-instrument evidence fields and enforce the Scope 2 Quality Criteria.
4. Approve the factor records and add source-backed fixtures; no example/test factor may enter the production registry.
5. Integrate both method outputs into activity persistence, dashboard, AI context, and report exports.
6. Add migration and regression tests to preserve legacy activity values and historical reproducibility.
7. Update user-facing methodology disclosures and clearly distinguish unavailable data from zero emissions.

## Safety and claims

This design does not certify GHG Protocol conformity, CSRD/ESRS compliance, or audit readiness. Factors remain inactive until the source review is complete. No production data or secrets are changed by this change.
