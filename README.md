# CarbonLedger

A full-stack carbon accounting platform for Portuguese SMEs. Track
Scope 1 and Scope 2 activity, review utility-bill data extracted with AI,
and prepare draft CSRD/ESRS-aligned disclosures with AI-assisted
decarbonization recommendations.

**Live:** [carbon-intelligence-u12u.onrender.com](https://carbon-intelligence-u12u.onrender.com/)

---

## Screenshots

### Login
![Login screen with Google Sign-In and Try Demo options](screenshots/01-login.png)

### Dashboard — GHG Scope 1 & 2 Ledger
![Dashboard with Scope 1 and 2 breakdowns, facility splits, and activity table](screenshots/02-dashboard.png)

### AI Insights — CSRD/ESRS E1 Report
![AI-generated CSRD/ESRS E1 draft disclosure with abatement levers and disclaimer](screenshots/03-ai-insights.png)

---

## Features

- **Company Profile** — Register an SME with facilities, sector, and reporting year.
- **Activity Ledger** — Record Scope 1 fuel and fleet activity and Scope 2 electricity consumption.
- **Emissions calculations** — Calculate activity emissions using the application's configured factors and retain calculation provenance for newly recorded activities.
- **Invoice Scanner** — Upload utility invoices (such as EDP, Endesa, or Galp) for AI-assisted extraction of consumption, cost, and billing-period information.
- **Invoice review and validation** — Review and edit extracted values before saving. Missing, malformed, or ambiguous values are flagged rather than silently guessed; uncertain fields require user attention.
- **CSV Import** — Import activity records in bulk with parsing and validation safeguards.
- **AI Insights** — Generate draft CSRD/ESRS E1-aligned disclosures and operational decarbonization suggestions.
- **Carbon Coach** — Ask questions about company activity data with responses grounded in the application's available company context.
- **Real-time Sync** — Persist signed-in users' data in Cloud Firestore and sync it across devices.
- **Demo Mode** — Explore a static sample experience without using the authenticated AI endpoints.

---

## Architecture

| Layer | Technology |
|-------|------------|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js 24, Express (server-side API and AI proxy) |
| Authentication | Firebase Authentication (Google Sign-In) and Firebase Admin ID-token verification |
| Database | Cloud Firestore (per-user data isolation) |
| AI | Google Gemini via `@google/genai` |

Node.js 24.22.1 is pinned in `.node-version`. The Firebase JavaScript SDK is used by the client; Firebase Admin verifies ID tokens on the server.

---

## Security and Configuration

- **Firestore isolation** — security rules restrict each signed-in user to their own data (`request.auth.uid == userId`).
- **Protected AI API** — non-demo AI endpoints require a Firebase ID token in the bearer Authorization header. The Express server verifies the token with Firebase Admin.
- **Fail-closed authentication** — protected requests return an error when server authentication credentials are unavailable; there is no anonymous fallback.
- **Demo isolation** — explicit demo requests use canned responses and do not invoke Gemini or access signed-in user data.
- **Server-side AI credentials** — the Gemini API key is kept on the server and is not exposed to the browser.
- **Request throttling** — authenticated AI requests are rate-limited per user.

### Required environment variables

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | Server-side Google Gemini API access |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Firebase service-account JSON used by Firebase Admin to verify ID tokens and check revocation |

Set these as secrets in the Render service environment, or in an untracked local `.env` file for development. The service account must belong to the same Firebase project as the client application and have the permissions required for token verification and revocation checks. Never commit or share the service-account JSON or API keys.

Protected AI requests return HTTP 503 until `FIREBASE_SERVICE_ACCOUNT_JSON` is configured. See [API authentication and configuration](docs/API_AUTH_CONFIGURATION.md) for deployment and troubleshooting details.

---

## Emissions Accounting and Methodology

The application records activity data and calculates emissions using configured emission factors. Calculation outputs for newly recorded activities include provenance fields identifying the formula version, factor value and unit, factor description, calculation timestamp, and the current factor/methodology status.

### Important Scope 2 limitation

The project has a dual-method Scope 2 calculation foundation for keeping **location-based** and **market-based** results separate. The foundation supports method-specific factor metadata and validation, but it does not mean that approved production factors are already populated or that both methods are fully integrated into activity persistence, dashboard totals, AI context, or report exports.

The existing electricity coefficient of **0.235 kg CO2e/kWh** is retained as a legacy coefficient. Its source and accounting methodology remain unresolved. It must not be interpreted as an approved location-based or market-based factor. Supplier-displayed invoice emissions are also kept conceptually distinct from the application's own calculated CO2e result; a supplier's CO2 figure is not assumed to be equivalent to CO2e.

No unverified electricity factor is activated by the dual-method foundation. Factor selection requires documented source, gas coverage, geography, reporting-year applicability, validity period, and method-specific suitability.

### Methodology references in this repository

- [Emission-factor provenance and approval notes](docs/EMISSION_FACTOR_PROVENANCE.md)
- [Dual Scope 2 reporting design and implementation boundaries](docs/SCOPE2_DUAL_REPORTING_DESIGN.md)

The project is informed by the GHG Protocol Corporate Standard and Scope 2 concepts, and by the EU CSRD/ESRS E1 reporting context. Generated disclosures are **drafts** to support preparation; they are not certified submissions or assurance opinions.

---

## Try It

**Option 1 — Live Demo (no login):** Select **Try Demo** on the login page. This loads a sample Portuguese SME with pre-generated responses. Demo mode does not consume Gemini quota.

**Option 2 — Full Experience:** Select **Sign in with Google**. Company and activity data are stored in Firestore under the signed-in user's account.

**Option 3 — Run Locally:**

```bash
git clone https://github.com/AabiskarS/CARBON-INTELLIGENCE.git
cd CARBON-INTELLIGENCE
npm install
```

Create an untracked `.env` file containing the required server configuration:

```dotenv
GEMINI_API_KEY=your_google_ai_studio_key
FIREBASE_SERVICE_ACCOUNT_JSON=your_firebase_service_account_json
```

Configure the Firebase client environment values required by the application as described in the repository's Firebase configuration. Then start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Quality and Tests

The repository includes automated tests for CSV parsing and validation, emission calculations, invoice extraction normalization and uncertainty handling, API request validation, Firebase authentication helpers, demo-mode safeguards, and the dual Scope 2 calculation foundation.

Run the project's CI checks locally with the repository's configured scripts. The main validation workflow runs type checking, tests, and a production build.

---

## Known Limitations

- **Emission-factor approval** — the legacy electricity coefficient remains unresolved. The dual Scope 2 calculation foundation does not itself supply approved location-based or market-based factor datasets.
- **Scope 2 integration** — separate calculation foundations exist, but full integration into stored activity records, dashboard aggregation, AI context, and report exports remains future work.
- **Invoice figures** — AI extraction is reviewable and uncertainty-aware. Supplier-displayed emissions may use a different boundary or gas basis from the application's calculated kg CO2e and are not treated as interchangeable.
- **AI availability and quotas** — Gemini availability and request limits depend on the configured Google AI plan and model. Demo mode uses canned responses.
- **Firestore capacity** — the Firebase project's quotas and service tier may limit production-scale workloads; capacity should be assessed before broader deployment.
- **Authentication** — Google Sign-In is the supported sign-in method.
- **Reporting status** — generated reports are drafts. Verify calculations, factors, and disclosures with an appropriately qualified accountant or ESG professional before external submission.

---

## Further Documentation

- [API authentication and environment configuration](docs/API_AUTH_CONFIGURATION.md)
- [Emission-factor provenance](docs/EMISSION_FACTOR_PROVENANCE.md)
- [Dual Scope 2 reporting design](docs/SCOPE2_DUAL_REPORTING_DESIGN.md)
- [Phase 1 security and remediation findings](docs/PHASE1_P0_FINDINGS.md)
- [Security remediation readiness](docs/SECURITY_REMEDIATION_READINESS.md)

---

## About

Built as a portfolio project for a **Bachelor's in Engenharia Informática** at **Universidade Politécnico de Bragança**. The project explores applied AI, cloud-native data architecture, carbon accounting, and regulatory domain modelling (CSRD / ESRS / GHG Protocol).

---

## License

This project is licensed under the **MIT License**. The full license text, including the copyright notice and permission terms, is available in the [`LICENSE`](LICENSE) file.

The MIT license applies to this project's original code and accompanying materials. Third-party dependencies, trademarks, external services, and assets retain their respective owners' rights and licenses; consult their individual license terms where applicable.

---

**Author:** Aabiskar Sharma  
**Email:** aabiskarsharma.official@gmail.com  
**GitHub:** [github.com/AabiskarS](https://github.com/AabiskarS)
