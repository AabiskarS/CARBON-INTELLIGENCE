# Firebase API authentication deployment setup

## Server behavior

- All `/api/*` requests pass through Firebase ID-token verification.
- Browser clients send `Authorization: Bearer <Firebase ID token>` for the currently signed-in Firebase user.
- Missing, invalid, expired, or revoked tokens are rejected with HTTP 401.
- Only a literal boolean `isDemo: true` or `isDemoMode: true` bypasses authentication. Those paths return static canned responses only and never call Gemini or access user data.
- If the service-account secret is missing, malformed, from a different project, or lacks the required Auth permissions, protected requests fail closed with HTTP 503.
- Authenticated AI endpoints are limited to 30 requests per user per minute in the current single-process server. A shared rate-limit store is required before scaling to multiple instances.

## Data ownership boundary

The current Express AI routes do not read or write Firestore. They process only the authenticated caller's request payload to generate a response. Company and activity objects are untrusted client input; shape validation does not prove ownership or accuracy. The server attaches the verified UID to the request context for rate limiting. If server-side Firestore access is introduced later, every document read/write must be scoped to that verified UID, never to a client-supplied user ID.

## Configure Render

1. Open the Render service for CarbonLedger.
2. Open **Environment**.
3. Add a secret environment variable named `FIREBASE_SERVICE_ACCOUNT_JSON`.
4. Set its value to the complete JSON key for a Firebase service account from the same Firebase project used by the web client.
5. The service account needs the Firebase Authentication permission required to check token revocation. Do not grant Firestore read/write access for this API-authentication task.
6. Save the secret. This repository change does not trigger a deployment; deploy only after reviewing the PR and confirming the service account is configured.

## Key handling

- Use the Firebase Console **Project settings → Service accounts** page to create a key only if the deployment environment cannot use an attached Google identity.
- Store the JSON directly as a Render secret. Never add it to Git, issues, pull requests, screenshots, or chat.
- If a key has ever been committed or exposed, revoke it and create a replacement.
- Use a dedicated service account for this service, not a personal account.

## Local development

Put the service-account JSON into an untracked `.env` file or export `FIREBASE_SERVICE_ACCOUNT_JSON` in the shell before starting the server. Keep `.env` out of Git. The app can start without the secret, but protected AI API requests return HTTP 503 until it is present.

## Validation

Automated tests mock the token verifier and cover missing bearer tokens, valid tokens, invalid tokens, explicit demo bypass, and missing server credentials. CI does not use a real service-account key or production Firebase data.
