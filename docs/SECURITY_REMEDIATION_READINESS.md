# API security remediation readiness

## Current finding

The Express API exposes three Gemini-backed POST routes:

- `/api/upload-bill`
- `/api/insights`
- `/api/chat`

The reviewed `server.ts` does not verify Firebase ID tokens or enforce a server-side authenticated-user context before invoking Gemini. The corresponding browser requests currently send only `Content-Type: application/json`; they do not attach a Firebase ID token.

Firestore rules protect Firestore documents, not these Express routes. They do not authenticate a request to the Express process.

The routes also contain public demo shortcuts. Those shortcuts return fixed demo content and should remain deliberately separate from authenticated, bill/data-bearing AI operations.

## Required remediation contract

1. Keep demo responses public only when the request selects the explicit demo path. Demo requests must never call Gemini, read Firestore, or mutate user data.
2. Require `Authorization: Bearer <Firebase ID token>` for all non-demo AI requests.
3. Verify the token on the server with Firebase Admin SDK. Reject missing, malformed, expired, revoked, or invalid tokens with HTTP 401. Never fall back to trusting client-supplied `userId`, company names, or demo-like strings.
4. Derive the authenticated UID only from the verified token.
5. Keep the current AI routes read-only: do not add server-side Firestore reads or writes without an explicit ownership design. If future server-side data access is added, scope every document path to the verified UID and test cross-user access.
6. Add request schema validation, bounded upload/body sizes, per-user rate limiting, safe error responses, and structured security logging without logging tokens, invoice contents, or secrets.
7. Test missing/invalid/expired tokens, public demo behavior, authenticated success, malformed payloads, and quota/rate-limit behavior with mocked Firebase/Gemini dependencies.

## Deployment prerequisite — owner action

The repository contains no documented Firebase Admin SDK dependency or server-side identity configuration. The checked-in `.env.example` documents `GEMINI_API_KEY` and `APP_URL`, but does not define a Firebase Admin runtime identity. The README identifies a Render-hosted live URL, while the environment example contains AI Studio runtime comments; the actual production runtime identity therefore needs to be confirmed.

Before enabling Firebase Admin verification, the deployment owner must configure a trusted server identity using the deployment platform's supported service-account mechanism (prefer attached Application Default Credentials where supported; otherwise use a securely stored service-account credential). Do not commit credentials or paste private keys into issues/PRs. The runtime must have only the Firebase Auth verification permissions it needs.

Until that identity is available and verified, keep the production API behavior unchanged and treat authenticated Gemini routes as a P0 security blocker. Do not implement fail-open authentication.

## Acceptance checklist

- [ ] Deployment platform and runtime identity confirmed by repository owner.
- [ ] Firebase Admin verifier configured and fails closed.
- [ ] Browser AI requests attach current Firebase ID tokens.
- [ ] Anonymous non-demo requests return 401.
- [ ] Invalid, expired, and revoked tokens return 401.
- [ ] Demo path returns only static canned content and never invokes Gemini.
- [ ] Rate limits and request validation are tested.
- [ ] No cross-user Firestore access is possible from server routes.
- [ ] CI passes; owner reviews the focused implementation PR.

## Scope of this document

This is a remediation contract and deployment readiness note, not a claim that the routes are already secured. No production settings, secrets, Firebase data, or deployed services were changed.
