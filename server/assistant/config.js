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

// Default N for rank_districts.
export const DEFAULT_TOP_N = 5;
