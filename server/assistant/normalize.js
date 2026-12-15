import { CONFIG } from "./config.js";

const DEVANAGARI = /[\u0900-\u097F]/;

export function normalizeQuestion(raw) {
  if (typeof raw !== "string") return { error: "Question must be a string" };
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  if (cleaned.length === 0) return { error: "Question is empty" };
  if (cleaned.length > CONFIG.MAX_QUESTION_CHARS) {
    return {
      error: `Question is too long (max ${CONFIG.MAX_QUESTION_CHARS} characters)`,
    };
  }
  return {
    question: cleaned,
    lower: cleaned.toLowerCase(),
    hasDevanagari: DEVANAGARI.test(cleaned),
  };
}

export function normalizeName(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F]/g, "");
}

export function normalizeYearToken(s) {
  const t = String(s || "")
    .trim()
    .toUpperCase();
  if (/^GWRA-\d{4}$/.test(t)) return t;
  if (/^\d{4}$/.test(t)) return `GWRA-${t}`;
  return null;
}
