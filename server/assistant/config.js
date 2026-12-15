export const CONFIG = {
  CONTEXT_IDLE_CONFIRM_MS: 30 * 60 * 1000, // 30 min
  CONVERSATION_EXPIRE_MS: 24 * 60 * 60 * 1000, // 24 h
  MAX_TURNS_KEPT: 5,
  MAX_MESSAGES_PER_CHAT: 50,
  MAX_QUESTION_CHARS: 500,
  LOG_RETENTION_DAYS: 90,
  DEFAULT_YEAR_POLICY: "latest_verified",
  TALUKA_CATEGORY_ONLY: true,
  SHOWN_UNITS_CAP: 50,
  LIST_UNITS_LIMIT: 25,
};

export const LIST_UNITS_LIMIT = CONFIG.LIST_UNITS_LIMIT;
export const SHOWN_UNITS_CAP = CONFIG.SHOWN_UNITS_CAP;
export const MAX_QUESTION_CHARS = CONFIG.MAX_QUESTION_CHARS;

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
