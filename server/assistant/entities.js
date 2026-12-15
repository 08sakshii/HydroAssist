import { normalizeName, normalizeYearToken } from "./normalize.js";
import { levenshtein, allowedDistance } from "./levenshtein.js";
import { CATEGORY_NAMES, SEVERITY_ORDER } from "./config.js";

const CATEGORY_ALIASES = {
  safe: "Safe",
  "semi-critical": "Semi-Critical",
  "semi critical": "Semi-Critical",
  semicritical: "Semi-Critical",
  semicritical: "Semi-Critical",
  critical: "Critical",
  "over-exploited": "Over-Exploited",
  "over exploited": "Over-Exploited",
  overexploited: "Over-Exploited",
  saline: "Saline",
  salinity: "Saline",
};

export function extractCategories(lower) {
  const found = new Set();
  for (const [token, cat] of Object.entries(CATEGORY_ALIASES)) {
    if (lower.includes(token)) found.add(cat);
  }
  return [...found];
}

export function extractYearTokens(lower) {
  const ambiguous = [];
  const resolved = [];
  const rangeRe = /\b(20\d{2})\s*-\s*(\d{2,4})\b/g;
  let m;
  while ((m = rangeRe.exec(lower)) !== null) {
    ambiguous.push(m[0]);
  }
  // Remove the ranges from the string before looking for single years
  const stripped = lower.replace(/\b20\d{2}\s*-\s*\d{2,4}\b/g, " ");
  const singleRe = /\b(?:gwra[- ]?)?(20\d{2})\b/g;
  while ((m = singleRe.exec(stripped)) !== null) {
    const tok = normalizeYearToken(m[1]);
    if (tok) resolved.push(tok);
  }
  return { resolved: [...new Set(resolved)], ambiguous };
}

export function resolveDistrictOrTaluka(lower, db) {
  // Match against the database's assessment_unit names, normalised.
  const rows = db
    .prepare(
      "SELECT id, unit_key, unit_level, name, parent_id FROM assessment_unit",
    )
    .all();
  const byNorm = new Map();
  for (const r of rows) {
    const key = normalizeName(r.name);
    if (!byNorm.has(key)) byNorm.set(key, []);
    byNorm.get(key).push(r);
  }

  const tokens = lower.split(/[^a-z0-9\u0900-\u097F]+/).filter(Boolean);
  const matches = [];
  for (const tok of tokens) {
    const key = normalizeName(tok);
    if (key.length < 3) continue;
    if (byNorm.has(key)) {
      matches.push({ token: tok, rows: byNorm.get(key), exact: true });
      continue;
    }
    // Fuzzy
    const maxDist = allowedDistance(key);
    if (maxDist === 0) continue;
    const candidates = [];
    for (const [k, r] of byNorm.entries()) {
      if (Math.abs(k.length - key.length) > maxDist) continue;
      const d = levenshtein(key, k);
      if (d <= maxDist) candidates.push({ d, rows: r });
    }
    if (candidates.length === 1) {
      matches.push({ token: tok, rows: candidates[0].rows, exact: false });
    } else if (candidates.length > 1) {
      const min = Math.min(...candidates.map((c) => c.d));
      const tied = candidates.filter((c) => c.d === min);
      if (tied.length === 1) {
        matches.push({ token: tok, rows: tied[0].rows, exact: false });
      } else {
        matches.push({
          token: tok,
          rows: tied.flatMap((c) => c.rows),
          exact: false,
          ambiguous: true,
        });
      }
    }
  }
  return matches;
}
