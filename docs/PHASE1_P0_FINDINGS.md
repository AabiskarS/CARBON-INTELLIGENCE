# Phase 1 — P0 audit findings

**Date:** 2026-12-10  
**Scope:** Read-only inspection of `main` at `da1abfa211aabb202fccf70ead5d3ac4358a9c8c`.  
**Status:** Findings documented; remediation is not yet implemented. No tests were executed in a local runtime.

## Executive summary

Three P0 controls need attention before this application is treated as production-ready:

1. **API authorization is missing from the Express AI proxy.** The three POST routes accept requests without verifying a Firebase ID token. The frontend calls them without an Authorization header. Firestore rules do not protect these separate Express endpoints.
2. **The electricity factor is not adequately defined or sourced.** The code hard-codes 0.235 kg CO2e/kWh as a Portuguese residual-grid estimate, but does not identify a reporting year, geographic boundary, location-based vs market-based method, or the exact source document. The current APA 2025 publication reports 2023 production factors of 0.092 tCO2eq/MWh for mainland Portugal and 0.107 tCO2eq/MWh for Portugal overall, and five-year averages of 0.156 and 0.167 respectively. These are generation factors, not automatically interchangeable with supplier-specific residual-mix or market-based factors.
3. **The test baseline is not yet evidenced.** The repository has `npm test` (Vitest) and two test files, but no test execution was performed during this audit. GitHub Actions currently reports zero workflow runs for the repository.

## 1. SECURITY — API proxy authorization

### Evidence

- `server.ts` registers `POST /api/upload-bill`, `POST /api/insights`, and `POST /api/chat` without authentication middleware.
- `src/components/BillUploadForm.tsx`, `AIInsightsReport.tsx`, and `AICarbonCoach.tsx` call those routes with only `Content-Type: application/json`; no Firebase ID token is sent.
- `src/lib/firebase.ts` initializes Firebase client authentication, but the inspected server code does not verify Firebase ID tokens.
- `express.json({ limit: "25mb" })` permits large JSON bodies. The UI's file limit is smaller, but the server does not enforce that client-side restriction.
- `firestore.rules` owner checks protect Firestore access, not these Express routes.

### Risk

Unauthenticated callers can invoke Gemini-backed operations and potentially consume the configured API quota, submit arbitrary company/activity data, and upload large request bodies. This is a P0 exposure for a publicly reachable deployment.

### Required remediation

1. Add a server-side Firebase Admin token verifier (or an equivalent trusted identity verifier); never trust a UID supplied in JSON.
2. Send `await currentUser.getIdToken()` from all three frontend API calls as `Authorization: Bearer <token>`.
3. Verify token signature, issuer, audience/project, expiry, and revocation policy on the server; reject missing/invalid tokens with 401.
4. Enforce request-specific schema validation, payload/file size limits, allowed MIME types, and bounded array/string sizes before calling Gemini.
5. Add rate limiting and request timeouts; avoid logging tokens or uploaded document contents.
6. Keep demo responses separate from privileged production endpoints. A client-supplied `isDemo` flag must never bypass authentication for a live operation.
7. Add integration tests for missing, malformed, expired, wrong-project, and valid tokens, plus oversized and malformed payloads.

### Deployment prerequisite / blocker

The repository does not show a server-side Firebase Admin credential or workload identity setup. Do not ship a verifier that silently accepts requests when credentials are absent. Decide and configure the trusted deployment identity first (prefer workload identity / application default credentials over a long-lived service-account JSON key).

## 2. CARBON — emission-factor inventory and provenance

### Current implementation

`src/types.ts` hard-codes the following factors without machine-readable year, geography, methodology, source URL, or version metadata:

| Fuel | Current value | Current unit |
|---|---:|---|
| Electricity | 0.235 | kg CO2e/kWh |
| Diesel | 2.68 | kg CO2e/litre |
| Petrol | 2.31 | kg CO2e/litre |
| Natural gas | 0.202 | kg CO2e/kWh |

### Official-source check

The Portuguese Environment Agency (APA) publication **Fator de Emissão da Eletricidade – 2025** reports electricity-production factors for 2023:
- Mainland Portugal: **0.092 tCO2eq/MWh** (= 0.092 kg CO2eq/kWh).
- Portugal overall: **0.107 tCO2eq/MWh** (= 0.107 kg CO2eq/kWh).
- Five-year average 2019–2023: mainland **0.156**, Portugal **0.167** kg CO2eq/kWh.

The report explicitly describes factors based on electricity produced in the year and separately provides five-year averages. It is not safe to substitute any of these values for a supplier-specific residual-mix factor without deciding the accounting method and boundary first.

Official sources:
- APA publication page: https://apambiente.pt/en/node/1678
- APA 2025 report (PDF): https://apambiente.pt/sites/default/files/_Clima/Inventarios/20250808/fe_gee_eletricidade_2025_final_apc.pdf
- DGEG study publication: https://www.dgeg.gov.pt/pt/destaques/publicacao-estudos-sobre-o-sistema-energetico-portugues/
- IPCC 2006 Guidelines, Volume 2, Chapter 3 (mobile combustion): https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_3_Ch3_Mobile_Combustion.pdf
- EU Commission default stationary combustion factors (IPCC 2006 source table): https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=pi_com%3AC%282025%294674

### Decision: do not silently change the coefficients

The current 0.235 electricity value cannot be validated as the correct factor for all Portuguese users or years from the code comment alone. Before changing it, decide:
- location-based vs market-based Scope 2;
- mainland vs Madeira vs Azores;
- reporting-year factor vs five-year average;
- production mix vs residual mix vs supplier-specific factor;
- whether the factor is CO2-only or CO2e and whether upstream/lifecycle emissions are included.

For Scope 1, the diesel/petrol per-litre and natural-gas per-kWh values need source-specific net calorific values, density/volume assumptions where applicable, gas coverage (CO2, CH4, N2O), GWP basis, and combustion boundary. IPCC default values expressed per TJ cannot be compared directly to per-litre or per-kWh values without those conversion assumptions.

### Required data model

Replace bare constants with versioned factor records containing at least:
- `id`, `fuel`, `scope`, `value`, `unit`;
- `geography`, `method`, `reportingYear`, `validFrom`, `validTo`;
- `gasCoverage`, `boundary`, `sourceName`, `sourceUrl`, `sourceVersion`, `retrievedAt`;
- `calorificValueBasis` and conversion notes when relevant.

Every ledger activity should retain the factor ID/version used at calculation time so historical totals do not silently change when a new factor is published. Unknown factors must produce an explicit unavailable/error state, not zero emissions.

## 3. QA — baseline and regression plan

### Repository evidence

- `package.json` defines `npm test` as `vitest run` and `npm run lint` as `tsc --noEmit`.
- Existing tests: `tests/emission.test.ts` and `tests/demoMode.test.ts`.
- Existing coverage is focused on emission arithmetic and demo fixtures. No API authorization or bill-extraction tests are present in the inspected tree.
- GitHub Actions returned zero workflow runs at audit time. This does not prove that no workflow files exist; CI configuration still needs explicit verification.

### Baseline status

**Not run.** This audit was performed through repository APIs and did not have a checked-out project runtime, installed dependencies, or secrets. Do not report the test suite as passing.

### Minimum baseline gate

Run in a clean checkout with the committed lockfile:
1. `npm ci`
2. `npm run lint`
3. `npm test`
4. `npm run build`

Record Node/npm versions, command exit codes, test count, and build result. Add CI to run these checks on every pull request.

### Regression coverage to add

- Emission factors: selected factor metadata, units, conversion, historical factor pinning, unknown factor handling, negative/NaN/infinite input rejection, rounding.
- API: authentication matrix, payload validation, rate limiting, Gemini failure mapping, demo/live isolation.
- Bill extraction: unreadable/non-utility documents, missing consumption/cost, zero vs missing values, invalid fuel type, negative values, malformed model JSON.
- CSV import: quoted commas, escaped quotes, line endings, decimal separators, invalid dates, unknown units, non-finite numbers, duplicate IDs, and partial-row failures.

## Phase 1 execution order

1. **SECURITY:** implement server token verification only after deployment identity configuration is confirmed; add frontend token propagation and API integration tests.
2. **CARBON:** agree on factor methodology and geography; then implement a versioned registry and preserve factor provenance per activity.
3. **QA:** establish the clean-install baseline and CI gate before merging behavioral changes.

## Review and safety

This document records an audit, not a remediation. No production endpoint, Firebase rule, emission coefficient, or ledger data was changed. All implementation must remain in focused pull requests for human review; no automatic merge or deployment.
