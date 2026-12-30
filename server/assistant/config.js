import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Load server/.env if present (Node 24 built-in; no dotenv package).
// Runs before LLM_CONFIG is computed below, so `.env` works for every entry
// point (server, probe, eval).
try {
  process.loadEnvFile(
    join(dirname(fileURLToPath(import.meta.url)), "..", ".env"),
  );
} catch {
  // no .env file — fall back to the shell environment
}
export const CONFIG = {
  CONTEXT_IDLE_CONFIRM_MS: 30 * 60 * 1000,
  CONVERSATION_EXPIRE_MS: 24 * 60 * 60 * 1000,
  MAX_TURNS_KEPT: 5,
  MAX_MESSAGES_PER_CHAT: 50,
  MAX_QUESTION_CHARS: 500,
  LOG_RETENTION_DAYS: 90,
  TALUKA_CATEGORY_ONLY: true,
  SHOWN_UNITS_CAP: 50,
  LIST_UNITS_LIMIT: 25,
  MAX_CLARIFY_ATTEMPTS: 2,
  DEFAULT_YEAR_POLICY: "latest_verified", // "latest_verified" | "latest_available"
};

export const LIST_UNITS_LIMIT = CONFIG.LIST_UNITS_LIMIT;
export const SHOWN_UNITS_CAP = CONFIG.SHOWN_UNITS_CAP;
export const MAX_QUESTION_CHARS = CONFIG.MAX_QUESTION_CHARS;
export const MAX_CLARIFY_ATTEMPTS = CONFIG.MAX_CLARIFY_ATTEMPTS;

export const SUPPORTED_LANGUAGES = ["en", "hi", "mr"];

export const CATEGORY_NAMES = [
  "Safe",
  "Semi-Critical",
  "Critical",
  "Over-Exploited",
  "Saline",
];

export const SEVERITY_ORDER = {
  "Over-Exploited": 1,
  Critical: 2,
  "Semi-Critical": 3,
  Saline: 4,
  Safe: 5,
};

// Per-intent slot rules. required = must be present (after inheritance rules);
// optional = may be present; fill from default policy when absent.
export const SLOT_RULES = {
  district_status: { required: ["district"], optional: ["year"] },
  list_units: { required: [], optional: ["district", "category", "year"] },
  unit_lookup: { required: ["unit"], optional: ["year"] },
  unit_timeline: { required: ["unit"], optional: [] },
  unit_counts: { required: [], optional: ["district", "category", "year"] },
  compare_districts: { required: ["districts"], optional: ["year"] },
  trend_state: { required: [], optional: [] },
  trend_district: { required: ["district"], optional: [] },
  rank_districts: { required: [], optional: ["year", "topN"] },
  data_sources: { required: [], optional: [] },
  help: { required: [], optional: [] },
  general_options: { required: [], optional: [] },
  explain_term: { required: ["term"], optional: [] },
  explain_status: { required: ["subject"], optional: ["year"] },
  improvement_arithmetic: {
    required: [],
    optional: ["district", "unit", "subject", "year"],
  },
  unknown: { required: [], optional: [] },
  refuse: { required: [], optional: [] },
};
// --- LLM layer config (all OFF by default; see server/.env.example) ---
function envStr(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}
function envNum(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) &&
    process.env[name] !== undefined &&
    process.env[name] !== ""
    ? n
    : fallback;
}
function envBool(name, fallback) {
  const v = process.env[name];
  if (v === undefined || v === "") return fallback;
  return ["1", "true", "on", "yes"].includes(String(v).toLowerCase());
}

export const LLM_CONFIG = {
  enabled: envBool("ASSISTANT_LLM", false),
  understanding: envBool("LLM_UNDERSTANDING", true),
  phrasing: envBool("LLM_PHRASING", true),
  providers: envStr("LLM_PROVIDERS", "gemini,groq")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  gemini: {
    apiKey: envStr("GEMINI_API_KEY", ""),
    model: envStr("GEMINI_MODEL", ""),
  },
  groq: {
    apiKey: envStr("GROQ_API_KEY", ""),
    model: envStr("GROQ_MODEL", ""),
  },
  timeoutMs: envNum("LLM_TIMEOUT_MS", 8000),
  dailyCap: envNum("LLM_DAILY_CAP", 200),
  rpmCap: envNum("LLM_RPM_CAP", 10),
  cacheTtlMs: envNum("LLM_CACHE_TTL_MS", 3600000),
  cacheMaxEntries: 200,
  allowModeOverride: envBool("ASSISTANT_ALLOW_MODE_OVERRIDE", false),
  minConfidence: envNum("LLM_MIN_CONFIDENCE", 0.6),
  maxWords: envNum("LLM_MAX_WORDS", 0),
  // breaker: 3 consecutive failures -> skip provider for 5 minutes
  breakerFailures: 3,
  breakerCooldownMs: 5 * 60 * 1000,
  // Gemini REST endpoint (key goes in x-goog-api-key header)
  geminiBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
  // Groq OpenAI-compatible endpoint (Bearer key)
  groqBaseUrl: "https://api.groq.com/openai/v1",
};
// Default N for rank_districts.
export const DEFAULT_TOP_N = 5;
