# Firebase API authentication deployment setup

## What the server enforces

- All `/api/*` requests pass through Firebase ID-token verification.
- Clients send `Authorization: Bearer <Firebase ID token>` using the signed-in Firebase user.
- Missing, invalid, expired, or revoked tokens are rejected with HTTP 401.
- Only a literal boolean `isDemo: true` or `isDemoMode: true` can bypass authentication. Those routes return static canned responses only and never call Gemini or read/write Firestore.
- If the server-side Firebase Admin service account is missing, malformed, from a different project, or lacks required permissions, non-demo requests fail closed with HTTP 503.

## Configure Render

1. Open the Render service for CarbonLedger.
2. Open **Environment**.
3. Add a secret environment variable named `FIREBASE_SERVICE_ACCOUNT_JSON`.
4. Set its value to the complete JSON key for a Firebase service account from the same Firebase project used by the web client.
5. The service account needs the Firebase Authentication permission required to look up user status for revoked-token checking. Do not grant Firestore read/write access for this API-authentication task.
6. Save the secret. A new deployment is not performed by this repository change; deploy only after reviewing the PR and confirming the service account is configured.

## Generate and handle the key safely

- Use the Firebase Console **Project settings → Service accounts** page to create a key only if the deployment environment cannot use an attached Google identity.
- Store the JSON directly as a Render secret. Do not add it to Git, issues, pull requests, screenshots, or chat.
- If a key has ever been committed or exposed, revoke it and create a replacement.
- Use a dedicated service account for this service, not a personal account.

## Local development

Put the service-account JSON into an untracked `.env.local` file or export `FIREBASE_SERVICE_ACCOUNT_JSON` in the shell before starting the server. Keep `.env.local` out of Git. The app can start without the secret, but protected AI API requests will return HTTP 503 until it is present.

## Validation

Automated tests mock the token verifier and cover missing bearer tokens, valid tokens, invalid tokens, explicit demo bypass, and missing server credentials. CI does not use a real service-account key or production Firebase data.
