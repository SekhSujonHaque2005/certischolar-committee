# CertiScholar Committee Portal (`certischolar-committee`)

[![Portal Role](https://img.shields.io/badge/Role-Committee_Member-7c3aed?style=for-the-badge)](https://committee.certischolar.company)
[![React 19](https://img.shields.io/badge/React-19-087ea4?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Governance](https://img.shields.io/badge/Spec-CS--SRS--002_v3.2-2563eb?style=for-the-badge)](https://github.com/SekhSujonHaque2005/certischolar-core/blob/main/BACKEND_ACCEPTANCE.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

`certischolar-committee` is the governance and quorum voting console for **Deans and Scholarship Committee Members**. Assigned panelists review verified `COMMITTEE_REVIEW` case dossiers, inspect evaluation engine replays and evidence history, declare conflict-of-interest standing, and cast ETag-guarded quorum votes that issue verifiable `ScholarPassport` awards (`CS-PASS-...`).

---

## Table of Contents

- [Why This Portal Exists](#why-this-portal-exists)
- [Deliberation Workflow](#deliberation-workflow)
- [Key Capabilities](#key-capabilities)
- [Technology Stack](#technology-stack)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [End-User Manual](#end-user-manual)
- [Project Structure](#project-structure)
- [Verification and Contract Sync](#verification-and-contract-sync)
- [Contributing](#contributing)
- [License](#license)

---

## Why This Portal Exists

Scholarship allocations require independent multi-member consensus rather than single-operator overrides. Isolating committee deliberation in `certischolar-committee` keeps voting panels independent from intake reviewers and student interfaces, enforces database-locked quota and quorum rules in `certischolar-core`, and preserves complete evaluation history for institutional audits.

---

## Deliberation Workflow

```mermaid
flowchart LR
    VerifySelf["Staff Onboarding Verified"] --> Dossiers["Assigned COMMITTEE_REVIEW Cases"]
    Dossiers --> Context["Inspect Decision Context + Evaluation Replay"]
    Context --> Vote["Cast Individual Vote (APPROVE / REJECT / DEFER + ETag + COI)"]
    Vote --> Quorum{"Policy Quorum Reached?"}
    Quorum -->|Pending Votes| Dossiers
    Quorum -->|Approved & Seat Available| Passport["FINAL_AWARDED + Issue ScholarPassport (CS-PASS-...)"]
```

---

## Key Capabilities

- **Deliberation Board (`DeliberationBoard`)**: Lists assigned `COMMITTEE_REVIEW` cases, verification confidence signals, risk levels, evaluation replays, and supporting document evidence.
- **ETag-Guarded Quorum Voting**: Requires current application revision (`If-Match`) and idempotency keys when recording individual votes, preventing double-counting under concurrent panel approvals.
- **Issued Passports Directory (`passports`)**: Displays finalized `ScholarPassport` awards, merit rankings, and anonymized outcome trails.
- **Case Messaging & Notifications (`inbox`)**: Direct communication channel with authorized participants and committee docket alerts.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| Framework | React 19, Vite, Bun |
| UI Components & Charts | Radix UI (`dialog`, `dropdown-menu`, `progress`, `switch`, `tabs`, `tooltip`), Recharts, Lucide React |
| Document Preview & Motion | `pdfjs-dist`, Framer Motion, Tailwind CSS v4 |
| Contract Validation | Oxlint (`oxlint`), role-scoped `src/workspace/config.json` |

---

## Quick Start

### Prerequisites
- [Bun](https://bun.sh/) (`>= 1.1`)
- Running `certischolar-core` (`http://127.0.0.1:8000`) and `certischolar-auth` (`http://127.0.0.1:8080`)

### Run Locally
```bash
cp .env.example .env
bun install
bun run dev
```
Open `http://localhost:3003`. Vite proxies `/api/v1/` requests to `http://127.0.0.1:8000` (set `CERTISCHOLAR_CORE_DEV_ORIGIN` to override).

---

## Environment Variables

| Variable | Description |
| :--- | :--- |
| `VITE_AUTH_PORTAL_URL` | HTTPS Auth gateway origin (`https://auth.certischolar.company`) |
| `VITE_CORE_API_URL` | HTTPS Core REST API origin (`https://...`) in connected deployments |
| `CERTISCHOLAR_CORE_DEV_ORIGIN` | Optional local Core API override for Vite dev proxy |

Committee sessions require institutional staff activation and the configured assurance claim (`OIDC_REQUIRED_ACR`).

---

## End-User Manual

1. Activate your committee account from your invitation email (`auth.certischolar.company/accept-invitation` with your 8-character code) and complete staff **Verification**.
2. Open **Deliberations** to inspect assigned applications forwarded by document reviewers.
3. Review rule-engine evaluation history, verified evidence values, and supporting documents.
4. Confirm no conflict of interest, choose your vote (`APPROVE`, `REJECT`, or `DEFER`) with clear remarks, and submit. Once required quorum votes match under a database lock, Core finalizes the award and notifies the student.

---

## Project Structure

```text
certischolar-committee/
├── public/                 # Favicon and static assets
├── src/
│   ├── workspace/
│   │   ├── DeliberationBoard.jsx   # Case dossier inspection and quorum voting UI
│   │   ├── Overview.jsx            # Panel workload and deliberation metrics
│   │   ├── Resources.jsx           # Issued passports, evaluation replay & vote actions
│   │   ├── config.json             # Committee-scoped OpenAPI definitions
│   │   └── ui/                     # VerificationGateCard, ApplicationChat, RadixUI
├── .env.example            # Runtime origin config template
├── package.json            # dev (--port 3003), build, lint, preview
└── vite.config.js          # Vite + /api/v1 proxy config
```

---

## Verification and Contract Sync

```bash
bun run lint
bun run build
```

To regenerate contracts from [certischolar-api.yaml](https://github.com/SekhSujonHaque2005/certischolar-core/blob/main/contracts/openapi/v1/certischolar-api.yaml), run from the workspace root:

```bash
python scripts/portals/sync.py
bun test scripts/portals/tests
```

---

## Contributing

1. Verify all `call('<operationId>', ...)` calls against `src/workspace/config.json`.
2. Preserve `If-Match` / `Idempotency-Key` handling on every vote mutation so concurrent quorum checks remain atomic.
3. Run `bun run lint` and `bun run build` before submitting Pull Requests.

---

## License

Released under the [MIT License](LICENSE). See the root [CertiScholar Workspace README](https://github.com/SekhSujonHaque2005/workspace-CertiScholar-) for sibling services.
