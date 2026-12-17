# HydroAssist — Groundwater Intelligence for Maharashtra

HydroAssist is a groundwater information platform for farmers, local officers, students, and researchers. It visualizes official groundwater assessment data published by the Central Ground Water Board (CGWB) through the INGRES portal.

**Status:** Academic prototype, not an official government product.

## Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Recharts, react-simple-maps
- **Backend:** Node.js 22+ (built-in `node:sqlite`) + Express 5
- **Database:** SQLite (`server/data/hydroassist.db`, built by the Python pipeline)
- **Pipeline:** Python 3.10+ with pandas (validates and cleans the CGWB CSVs)

## Data Sources

- **District numeric data** (Recharge, Extraction, Stage in BCM): CGWB District-wise Reports.
  - Available for: 2020, 2022, 2023, 2024, 2025.
  - **Verification:** 3 of 5 years pass the CGWB state-total check (2020, 2022, 2024). 2023 fails due to 3 approximated districts. 2025 has no official total yet.
- **Taluka category data** (Safe, Semi-Critical, Critical, Over-Exploited, Saline): CGWB Block-wise Categorization Reports.
  - Available for: 2017, 2020, 2022, 2023, 2024, 2025.
  - **Verification:** 5 of 6 years verified; 2025 not source-checked.
  - 2,130 rows across 6 years.

## Scope & Limits

- **Taluka data is category only.** Stage, recharge, and extraction are not available at taluka level.
- **Borewell Advisor is guidance only.** It does not predict yield, drill depth, or borewell success.
- **No forecasts.** All data is historical.
- **Login is a demo.** Guest, User, and Admin roles are mock (see `src/context/AuthContext.jsx`). The backend is read-only and has no authentication.
- **Mumbai is absent** from the 2020 and 2022 district files (CGWB omission, not a bug).

## Getting Started

### 1. Build the database
```cmd
cd data-pipeline
python build_db.py
