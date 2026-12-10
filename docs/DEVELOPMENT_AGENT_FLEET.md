# CARBON-INTELLIGENCE Development Fleet

**Operating mode:** Supervised  
**Merge policy:** Repository-owner review required  
**Default branch:** `main`

This file defines a coordinated specialist workflow. It is not evidence that persistent autonomous agents are running. Agents may be run through an external coding-agent runner or manually, with GitHub issues and pull requests used for coordination.

## Roles

- **JARVIS / Orchestrator:** maintains the backlog, dependencies, integration notes, and release checklist. Does not merge to `main`.
- **SECURITY:** Express API authentication, authorization, input limits, rate limiting, Firestore access boundaries, secrets, and abuse cases.
- **CARBON:** GHG accounting boundaries, emission-factor provenance, units, factor versions, and reproducible calculations. Never invent factors.
- **BACKEND:** API contracts, runtime validation, data models, persistence, and compatibility.
- **AI:** invoice extraction schema, uncertainty, prompt-injection resistance, and human verification.
- **QA:** deterministic unit/integration/regression tests and CI evidence.
- **FRONTEND:** accessible review workflows and clear distinction between extracted, verified, and AI-generated data.

## Repository observations at fleet bootstrap

- Application is React/TypeScript with an Express server and Firebase Authentication/Firestore.
- Express routes currently visible in `server.ts`: `/api/upload-bill`, `/api/insights`, and `/api/chat`.
- The inspected server file does not show Firebase ID-token verification middleware or route-level authentication/authorization.
- `/api/upload-bill` accepts a JSON body up to 25 MB; the UI limits files to 10 MB. The Gemini response schema describes missing numeric values as defaulting to zero.
- Emission factors are hard-coded in `src/types.ts`; the comments themselves warn that values require verification against current official sources.
- `src/lib/emissions.ts` falls back to factor zero for unknown subtypes.
- Existing tests cover basic emission arithmetic and demo data; no API security tests or invoice extraction tests were found in the repository tree.
- CSV parsing in `src/components/CSVImporter.tsx` uses comma splitting rather than a quoted-field-aware CSV parser, and the reviewed code path defaults invalid numeric values to zero in its row model.

These are initial inspection findings, not a complete security or scientific audit. Verify all findings against the full code and runtime configuration before changing production behavior.

## Supervised operating rules

1. Work on focused branches and submit pull requests; never push directly to `main`.
2. The repository owner reviews and approves every merge.
3. No agent may deploy to production, alter production Firebase data, rotate secrets, or change billing settings.
4. Use synthetic fixtures only. Never commit customer invoices, personal data, API keys, service-account credentials, or production exports.
5. Every code change must include tests or a documented reason tests cannot be added.
6. Report exact commands and results. Never claim tests passed if they were not run.
7. Carbon-factor changes require source, geography, category, unit, publication/version, validity period, and review notes.
8. Keep AI output separate from verified accounting records. Missing or uncertain values must not silently become zero.
9. Coordinate file ownership in the related issue before parallel edits.
10. No auto-merge. All pull requests require human approval.

## Definition of done

- Acceptance criteria in the issue are met.
- Relevant tests and typecheck/build are run and results recorded.
- Security, data migration, and accounting implications are documented.
- No secrets or real customer data are present.
- Pull request is ready for human review with scope, files changed, risks, and rollback notes.
