# Emission factor inventory and provenance decision

## Purpose

This document records the current hard-coded coefficients, their code consumers, the evidence gaps, and a versioned design that can preserve historical calculations. It does not replace any coefficient. Numeric changes require a separate reviewed implementation after the accounting method and source selection are approved.

## Current factor inventory

Current definitions are in `src/types.ts`; the arithmetic is in `src/lib/emissions.ts`. Manual entry, CSV import, bill upload, dashboards, and reports consume calculated activity emissions.

| Subtype | Current factor | Unit | Scope | Current source label | Evidence status |
|---|---:|---|---:|---|---|
| Electricity | 0.235 | kg CO2e/kWh | 2 | “DGEG Residual Grid Emission Factor for Portugal” | **Unresolved.** The source label does not identify a publication, year, geography, or Scope 2 method. |
| Diesel | 2.68 | kg CO2e/litre | 1 | “IPCC Default Factor for Diesel fuel” | **Unresolved.** No IPCC edition/table, combustion boundary, fuel basis, density/calorific conversion, or GWP set is recorded. |
| Petrol | 2.31 | kg CO2e/litre | 1 | “IPCC Default Factor for Gasoline/Petrol fuel” | **Unresolved.** No IPCC edition/table, road-transport basis, density/calorific conversion, or GWP set is recorded. |
| Natural gas | 0.202 | kg CO2e/kWh | 1 | “IPCC Natural Gas combustion conversion factor” | **Unresolved.** The kWh basis (gross/net), gas composition, calorific conversion, gas coverage, and GWP set are not recorded. |

## Evidence review

### Portuguese electricity production is not automatically a Scope 2 consumption factor

The Portuguese Environment Agency (APA) 2025 publication reports 2023 electricity-production factors of 0.092 kg CO2e/kWh for mainland Portugal and 0.107 kg CO2e/kWh for Portugal overall; its 2019–2023 averages are 0.156 and 0.167 kg CO2e/kWh respectively. The report describes these as factors for electricity produced in Portugal, derived from national power-system GHG emissions divided by electricity produced. These production-mix figures must not be substituted blindly for a consumption-based location-based factor or a market-based residual mix.

Source: [APA — Electricity GHG emission factor for electricity produced in Portugal (2025)](https://apambiente.pt/clima/fator-de-emissao-de-gases-de-efeito-de-estufa-para-eletricidade-produzida-em-portugal).

### Residual mix is a distinct market-based data source

AIB's 2024 Residual Mix report gives Portugal's residual-mix direct CO2 content as 233 gCO2/kWh. This is direct CO2, not automatically interchangeable with kgCO2e/kWh. AIB explains that residual mix removes energy attributes tracked through cancelled Guarantees of Origin and is intended to prevent double counting. Its 2025 report was published on 28 May 2026; the exact Portugal factor and unit/boundary should be extracted from the report's underlying country table before a version is selected.

Sources:
- [AIB — European Residual Mixes 2024 results](https://www.aib-net.org/facts/european-residual-mix/2024)
- [AIB — European Residual Mixes 2025 results](https://www.aib-net.org/facts/european-residual-mix/2025)
- [AIB — Residual Mix FAQ and factor-use guidance](https://www.aib-net.org/faq/residual-mix)

### Scope 2 requires an explicit accounting method

The GHG Protocol Scope 2 Guidance distinguishes:
- **Location-based:** grid-average emissions for the grid where electricity is consumed.
- **Market-based:** emissions associated with electricity products/contracts and qualifying contractual instruments; where no qualifying contractual information exists, residual-mix/default factors are relevant.

Where applicable, the guidance requires reporting both methods and requires market-based instruments to meet its Scope 2 Quality Criteria. The application must therefore not label a single undocumented coefficient as both “grid” and “residual mix”.

Sources:
- [GHG Protocol — Scope 2 Guidance](https://ghgprotocol.org/scope-2-guidance)
- [GHG Protocol — Scope 2 Guidance document](https://ghgprotocol.org/sites/default/files/standards/Scope%202%20Guidance_Final_Sept26.pdf)

### Fuels

DGEG's 2025 Portuguese energy-system study publishes methodology and factors covering electricity, fossil and renewable fuels, and mixed energy vectors. It is a relevant national source for a Portuguese-specific inventory, but each factor still needs a precise row/table, year, fuel definition, unit conversion, gas coverage, and boundary before use.

Sources:
- [DGEG — Trajectories of Energy Conversion and GHG Emission Factors for Portugal](https://www.dgeg.gov.pt/pt/destaques/publicacao-estudos-sobre-o-sistema-energetico-portugues/)
- [DGEG — Study publication notice and scope](https://dgeg.gov.pt/pt/destaques/publicado-o-estudo-trajetorias-de-fatores-de-conversao-de-energia-e-de-emissao-de-gee-para-portugal/)

## Proposed versioned factor model

A factor record should include at least:

- stable `id` and `version`
- activity subtype, scope, and category
- numeric factor and numerator/denominator units
- gas coverage (CO2, CH4, N2O, and whether expressed as CO2e)
- geography and geography level
- accounting method (location-based, market-based, or direct-combustion)
- source organization, publication title, URL, table/page, publication date, and retrieval date
- valid-from/valid-to period and activity year
- conversion basis (e.g. gross/net calorific value, density, litre reference conditions)
- GWP assessment report/version and any conversion formula
- review status and reviewer

Every calculated activity should preserve the factor ID/version and formula version used at calculation time. Updating a factor must not silently recalculate historical records. A deliberate recalculation should create an auditable new result while retaining the original.

## Implementation decision — Option B approved

The repository owner selected **dual Scope 2 outputs: separate location-based and market-based calculations**. Each result must use a distinct, method-appropriate factor record with its own geography, reporting year, validity period, source, version, and calculation provenance. The two results must never be blended.

This decision approves the reporting architecture, **not any numeric coefficient**. The existing 0.235 kg CO2e/kWh electricity value remains unresolved and must not be relabelled as either method. The Scope 2 dual-method design and staged implementation are documented in `docs/SCOPE2_DUAL_REPORTING_DESIGN.md`.

APA's 2025 Portuguese publication reports electricity-production factors. Those figures are not automatically consumption-based location-based factors. AIB's residual mix is relevant to the market-based method, but the exact Portugal factor, unit, gas coverage, and activity-year applicability must be verified before activation. See the design document for the source assessment and remaining evidence checks.

## Acceptance checklist

- [x] Owner selects the Scope 2 method/model: Option B (dual reporting).
- [ ] Electricity source/year/region and exact factor row are approved.
- [ ] Fuel source rows and conversion bases are verified.
- [ ] Versioned factor registry and calculation provenance are reviewed.
- [ ] Historical values remain reproducible.
- [ ] Numeric factor changes have independent tests and a focused PR.
