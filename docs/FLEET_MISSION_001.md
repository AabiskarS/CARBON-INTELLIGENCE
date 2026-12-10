# Fleet Mission 001 — Phase 1: Trust, correctness, and baseline

## Goal
Establish a defensible security and accounting foundation before adding product features.

## Workstream A — SECURITY (P0)
Audit all Express endpoints and establish a secure API boundary.
- Inventory public and authenticated routes.
- Verify Firebase ID tokens server-side for protected endpoints.
- Enforce user/company ownership rather than trusting client-supplied identity or company payloads.
- Add request schema validation, bounded payloads/uploads, rate limits, and safe error responses.
- Add tests proving anonymous access is rejected and cross-user access is denied.
- Preserve demo functionality only through an explicitly designed, constrained demo path.

## Workstream B — CARBON (P0)
Inventory calculation methodology and emission-factor provenance.
- Trace every factor and formula used by manual entry, CSV import, bill upload, charts, and reports.
- Record source, geography, activity category, unit, gas coverage, publication/version, valid dates, and retrieval date for each factor.
- Document Scope 1 and Scope 2 boundaries and electricity accounting approach.
- Make calculation results reproducible by retaining factor/version and input/unit-conversion metadata.
- Do not replace factors until authoritative sources are identified and reviewed.

## Workstream C — QA (P0)
Establish a reliable test baseline.
- Record current test, lint/typecheck, and build results.
- Add deterministic tests for negative, non-finite, missing, and mismatched-unit inputs.
- Add tests for rounding, conversion, dates, duplicates, and unsupported activity types.
- Create mocked API auth and request-validation test coverage.
- Keep CI tests independent of live Gemini calls and production Firebase.

## Workstream D — AI (P1; after test harness)
Make invoice extraction safe and reviewable.
- Use a typed extraction result where absent values are null, not zero.
- Validate date, unit, subtype, numeric ranges, and billing-period consistency.
- Return field-level warnings/uncertainty; require user confirmation before ledger posting.
- Treat invoice text as untrusted content and test prompt-injection attempts.
- Test decimal separators, multiple billing periods, gas/electricity ambiguity, poor scans, and non-invoice files.

## Workstream E — BACKEND (P1)
- Document current data model and API contracts.
- Add runtime validation at every API boundary.
- Preserve provenance linking each activity to its source document and calculation metadata.
- Document any required migration and backward-compatibility behavior.

## Workstream F — FRONTEND (P2)
- Present original document and extracted fields together.
- Show uncertainty, units, warnings, and user corrections.
- Require explicit confirmation before posting extracted activity.
- Distinguish AI-generated narrative drafts from verified accounting data.

## Integration gates
1. Security and carbon methodology findings are reviewed before implementation changes.
2. QA baseline and regression cases are agreed before refactoring.
3. AI extraction cannot write directly to the verified ledger without human confirmation.
4. Every workstream uses a focused pull request.
5. Human approval is required before merge to `main`.

## Agent report template
- Findings:
- Files inspected/changed:
- Tests run and exact results:
- Risks/limitations:
- Follow-up issue or pull request:
