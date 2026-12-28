# HydroAssist — Groundwater Intelligence for Maharashtra

HydroAssist is a groundwater information platform for farmers, local officers,
students, and researchers. It visualizes official groundwater assessment data
published by the Central Ground Water Board (CGWB) through the INGRES portal,
and includes a rules-based assistant that answers questions in English, Hindi,
and Marathi.

**Status:** Academic prototype (SIH 2025 PS 25066), not an official government
product.

## Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Recharts, react-simple-maps,
  react-i18next, react-router-dom, lucide-react
- **Backend:** Node.js 24 ESM, Express 5, built-in `node:sqlite`, zod, cors — no
  new npm packages
- **Database:** SQLite (`server/data/hydroassist.db`, read-only, built by the
  Python pipeline) and `server/data/app.db` (writable, `query_log` only)
- **Pipeline:** Python 3.13 with pandas (validates and cleans the CGWB CSVs)

## Data Sources

- **District numeric data** (Recharge, Extraction, Stage in BCM): CGWB
  District-wise Reports.
  - Available for: 2020, 2022, 2023, 2024, 2025.
  - **Verification:** 2020, 2022, 2024 pass the CGWB state-total check
    (`district_verified = 1`). 2023 is flagged unverified
    (`district_verified = 0`). 2025 is not source-checked.
- **Taluka category data** (Safe, Semi-Critical, Critical, Over-Exploited,
  Saline): CGWB Block-wise Categorization Reports.
  - Available for: 2017, 2020, 2022, 2023, 2024, 2025.
  - **Verification:** `taluka_verified = 1` for 2017–2024; 2025 not
    source-checked.
  - 2,130 rows across 6 years.
- **Default year policy:** `latest_verified` → **GWRA-2024**. An explicitly
  requested year is always honoured, with a warning if the year is unverified or
  not source-checked.

## Assistant

- Rules-based (no LLM). 16 handlers, English / Hindi / Marathi templates.
- Hindi and Marathi are machine-translated and pending native-speaker review
  (see `server/assistant/translation_review.md`).
- Refuses out-of-scope questions: forecasts, drilling/borewell depth,
  village-level data, other states, real-time data, weather, and prompt
  injection.
- Conversations keep a short context (district, taluka, year, category) with
  idle-confirm after 30 minutes and expiry after 24 hours.
- Only an answered turn updates the context — unknown, clarification and refusal
  turns leave it unchanged.

## Scope & Limits

- **Taluka data is category only.** Stage, recharge, and extraction are not
  available at taluka level.
- **Borewell Advisor is guidance only.** It does not predict yield, drill depth,
  or borewell success.
- **No forecasts.** All data is historical.
- **Login is a demo.** Guest, User, and Admin roles are mock (see
  `src/context/AuthContext.jsx`). The backend is read-only and has no
  authentication.
- **Mumbai is absent** from the 2020 and 2022 district files (CGWB omission, not
  a bug).
- **Same-name units:** 23 districts share a name with a taluka; the assistant
  prefers the district unless a level word (`district` / `taluka`) is given, and
  clarifies only for same-level duplicates.

## Getting Started

### 1. Build the database

```cmd
cd data-pipeline
python build_db.py
```
