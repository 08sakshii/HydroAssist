import { CONFIG } from "./config.js";

const DEVANAGARI = /[\u0900-\u097F]/;

export function normalizeQuestion(raw) {
  if (typeof raw !== "string") return { error: "Question must be a string" };
  const cleaned = raw
    // eslint-disable-next-line no-control-regex -- intentionally strips ASCII control characters from user input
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
  return (
    String(s || "")
      .toLowerCase()
      // eslint-disable-next-line no-misleading-character-class -- negated strip of non-ASCII/non-Devanagari; whole block intentional, partial-grapheme concern does not apply
      .replace(/[^a-z0-9\u0900-\u097F]/g, "")
  );
}

// Normalise Devanagari for matching:
// - NFC, strip zero-width joiners
// - decompose and drop nukta
// - chandrabindu -> anusvara
// - unify vowel length (ि ी, ु ू, इ ई, उ ऊ, ऋ ॠ)
// - श ष -> स, ण -> न, ळ -> ल
// - strip spaces and hyphens
export function normalizeDevanagari(s) {
  let t = String(s || "").normalize("NFC");
  t = t.replace(/\u200B|\u200C|\u200D|\uFEFF/g, "");
  t = t
    .normalize("NFD")
    .replace(/\u093C/g, "")
    .normalize("NFC");
  t = t.replace(/\u0901/g, "\u0902");
  t = t.replace(/\u093F|\u0940/g, "\u093F");
  t = t.replace(/\u0941|\u0942/g, "\u0941");
  t = t.replace(/\u0907|\u0908/g, "\u0907");
  t = t.replace(/\u0909|\u090A/g, "\u0909");
  t = t.replace(/\u090B|\u0960/g, "\u090B");
  t = t.replace(/\u0936|\u0937/g, "\u0938");
  t = t.replace(/\u0923/g, "\u0928");
  t = t.replace(/\u0933/g, "\u0932");
  t = t.replace(/[\s-]/g, "");
  return t;
}

// Normalise a name for the alias map: lowercase Latin as before, Devanagari via
// the normaliser.
export function normalizeAliasKey(s) {
  const raw = String(s || "").trim();
  if (DEVANAGARI.test(raw)) return normalizeDevanagari(raw);
  return raw.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function normalizeYearToken(s) {
  const t = String(s || "")
    .trim()
    .toUpperCase();
  if (/^GWRA-\d{4}$/.test(t)) return t;
  if (/^\d{4}$/.test(t)) return `GWRA-${t}`;
  return null;
}
