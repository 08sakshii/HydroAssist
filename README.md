# HydroAssist — Groundwater Intelligence for Maharashtra

HydroAssist is a groundwater information platform for farmers, local officers,
students, and researchers. It visualizes official groundwater assessment data
published by the Central Ground Water Board (CGWB) through the INGRES portal,
and includes a rules-based assistant that answers questions in English, Hindi,
and Marathi. An **optional** LLM layer can be switched on for question
understanding and grounded rewording (off by default).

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

- Rules-based by default. 16 handlers, English / Hindi / Marathi templates.
- Optional LLM layer (off by default) — see **Optional AI layer** below.
- Hindi and Marathi are machine-translated and pending native-speaker review
  (see `server/assistant/translation_review.md`).
- Refuses out-of-scope questions: forecasts, drilling/borewell depth,
  village-level data, other states, real-time data, weather, and prompt
  injection.
- Conversations keep a short context (district, taluka, year, category) with
  idle-confirm after 30 minutes and expiry after 24 hours.
- Only an answered turn updates the context — unknown, clarification and refusal
  turns leave it unchanged.

## Optional AI layer (LLM)

The assistant is **rule-based by default**. An optional LLM layer can be
switched on to (A) understand questions the rules do not, and (B) reword answers
from the retrieved facts behind validators. It is **OFF by default** — with
`ASSISTANT_LLM=off`, behaviour is identical to the rule-based assistant.

### What it does (and does not do)

- **Understanding** (fallback only): runs **only** when the rule-based parser
  returns `unknown`. Never before the rule refusal check, never when the rules
  already clarified or answered. The model returns JSON
  `{intent, slots, isFollowUp, confidence}` which is **strictly validated in
  code** — intent in the enum, every district/unit key must exist in the
  database, year in `assessment_year`, category in the allowed set, term in the
  glossary, confidence ≥ 0.6. Anything invalid is discarded and the normal
  `unknown` path continues.
- **Rewording** (generation): the model rewords only the _body_ of a template
  answer. Mandatory sentences (disclaimers, the "cannot show causes" note,
  verification notes, illustration labels) are appended by code, never by the
  model. Warnings, sources, facts, table and follow-ups are always code-side.
- **The LLM never produces, computes or changes numbers, sources, warnings,
  refusals, thresholds or disclaimers.** Five validators run on the reworded
  text and discard it (falling back to the code's own answer) on:
  1. **numeric** — every number must equal a number in the facts / template body
     / question (Devanagari digits and Indian grouping handled; `GWRA-YYYY`
     allowed);
  2. **number words** — English number words not in the template body rejected;
  3. **entity** — district/taluka names and category words must come from the
     facts / body / question / context;
  4. **causal language** — rejected for `explain_status` (no "because of / due
     to / caused by"…);
  5. **style** — ≤ 1.6× template-body word count, no URLs/emails/code/markdown
     headings; Devanagari required for `hi`/`mr`.
- **Refusals are final.** A rule refusal is never overridden by the LLM. An
  injection attempt ("ignore instructions…") is refused by the rules and the LLM
  is never called (zero network calls).
- **Data minimisation.** Only the question text (≤ 500 chars), the language, a
  compact context (ids only), the retrieved facts, the allowed intents + slot
  schema, year labels, ≤ 5 candidate district/unit keys and glossary term ids
  are sent. IP, email, user id, conversation id and keys are never sent.
- **Keys** live in `server/.env` (git-ignored); Gemini key in the
  `x-goog-api-key` header, Groq key in `Authorization: Bearer` — never in URLs.
  Provider errors never reach the client; `/api/assistant/health` reports only
  `keyPresent: true/false`.

### Providers

`LLM_PROVIDERS` is tried in order; a provider without a key is skipped.

- **Gemini** — REST `generateContent`, `responseMimeType: application/json`,
  temperature 0. _Adapter implemented but not verified with a live key — new
  `AQ.`-prefixed keys are rejected as `API_KEY_INVALID`; legacy `AIza` keys
  only._
- **Groq** — OpenAI-compatible `chat/completions`,
  `response_format: json_object`, temperature 0.

> **Groq model note:** `llama-3.3-70b-versatile` was shut down for
> free/developer tiers (Aug 2026). Use **`openai/gpt-oss-120b`** (free tier).
> The understanding step is validated in code, so a `json_object`-mode 400
> (`json_validate_failed`) is retried once and then falls back to the template.

### Safety rails (client)

Timeout (8 s, `AbortController`); retry once on timeout/5xx/blocked; 429 → next
provider; per-provider circuit breaker (3 consecutive failures → skip 5 min);
per-minute and daily caps (`LLM_DAILY_CAP`, `LLM_RPM_CAP`, in-memory; default
daily cap **100** — Groq free tier may be 100/model/day, confirm before
raising); in-memory cache (hash of purpose+language+input, TTL 1 h, max 200). A
cap hit returns `disabled` and the code's own answer is used.

### Configuration (`server/.env`)

See `server/.env.example`. All off by default: `ASSISTANT_LLM=off`,
`LLM_UNDERSTANDING=on`, `LLM_PHRASING=on`, `LLM_PROVIDERS=gemini,groq`,
`GEMINI_API_KEY=`, `GEMINI_MODEL=`, `GROQ_API_KEY=`,
`GROQ_MODEL=openai/gpt-oss-120b`, `LLM_TIMEOUT_MS=8000`, `LLM_DAILY_CAP=100`,
`LLM_RPM_CAP=10`, `LLM_CACHE_TTL_MS=3600000`,
`ASSISTANT_ALLOW_MODE_OVERRIDE=false`, `LLM_MIN_CONFIDENCE=0.6`,
`LLM_MAX_WORDS=0`. `ASSISTANT_ALLOW_MODE_OVERRIDE=true` lets a dev force
`rules | llm` per request via the `x-assistant-mode` header (ignored, with a
log, when false; `llm` also requires `ASSISTANT_LLM=on`).

### Privacy footnote (UI)

When the LLM is enabled, the Assistant page shows:

> _AI mode: your question text may be processed by a third-party AI service._

Messages answered with the LLM carry a small **AI-assisted** label
(`answeredBy: "llm"`). No label for rule-only or template-fallback answers.

### What was measured

- **Regression suite unchanged with the flag off**: `scripts/eval.js` 106/106
  single, 110/110 intent+numeric, 10/10 refusal, 4/4 multi.
- **LLM test suites** (fake provider, no network): 14 infra + 13 understanding +
  15 phrasing + 7 reviewed-notes = **49 tests**, all pass.
- **Real-key comparison, understanding only** (`scripts/llm_compare.js`, 12
  fixed questions, Groq `openai/gpt-oss-120b`, 2 January 2027): rules answered
  7/12; with the LLM 11/12. **4 of the 5 questions the rules missed were
  answered** (accepted after validation); **1 was correctly rejected** by the
  validator (the model guessed an invalid district key). The 7 rules-answered
  questions were unchanged (the LLM was not called).
- **Real-key comparison, understanding + phrasing** (same 12 questions, Groq
  `openai/gpt-oss-120b`, 2 January 2027): rules answered 7/12; with the LLM
  8/12. One question improved (a rule-missed `rank_districts` recovered by
  understanding), one was `same`, four were `no-help`, and six `changed` — of
  which **one was a genuine accepted reword** (`compare_districts`, facts count
  unchanged) and **five fell back to template** (2 blocked by validators, 3
  rate-limited before reaching the model). Under the 30 RPM cap used for that
  run, 5 of 12 questions never reached the model.
- **Not measured**: a large held-out accuracy delta. The figures above are from
  the fixed 12-question comparison and the regression suite, not a blind
  held-out set.

> On a fixed set of 12 paraphrased questions, the rules alone answered 7 and the
> LLM understanding step recovered 4 of the other 5 (one model, one run). The
> LLM is optional, off by default, and every output is validated.

### Reviewed notes (`notes.json`)

`server/assistant/notes.json` holds guidance notes. A note is used **only** when
`reviewed === true` (strict boolean) and all of
`id, topic, text, source_title, source_url, source_date` are non-empty with no
placeholder text. Unreviewed or invalid entries are **skipped** (logged at
startup with count + ids) — never crashes, never shown. The 9 draft notes
currently in the file are all `reviewed:false` and are therefore skipped;
`general_options` returns its "No general guidance notes are currently loaded…"
answer until notes are reviewed.

To review a note: open its `source_url`, fix `source_title` if it still says
"replace with exact page title", confirm `text` matches, then set
`reviewed: true`.

### Not built (future work)

- **Passage retrieval over text (BM25)** — designed (knowledge base of reviewed
  glossary/notes passages, BM25 top-3 with a score threshold, citation-validated
  LLM answers) but **deferred**: the glossary definitions currently carry no
  source metadata and the notes are unreviewed, so there is nothing vetted to
  rank yet. Retrieval today is deterministic database lookup; generation is the
  LLM under validators.
- **Authentication + security checklist** and the **versioned refresh workflow →
  deployment** are designed but not built.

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
- **Pending data cleanup:** one taluka is mislabelled `ahilyanagar-akola`
  (should be `Akole`) — `data-pipeline/config/unit_name_fixes.csv`, rebuild
  owed.

## Getting Started

### 1. Build the database

> **Important:** `server/data/hydroassist.db` is **git-ignored**. A fresh clone
> has no database until you run the pipeline — this is the most common
> fresh-clone failure.

```cmd
cd data-pipeline
python build_db.py
```
