import {
  normalizeName,
  normalizeAliasKey,
  normalizeYearToken,
} from "./normalize.js";
import { levenshtein, allowedDistance } from "./levenshtein.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const aliasesJson = JSON.parse(
  readFileSync(join(__dirname, "aliases.json"), "utf-8"),
);

// alias key -> Set of district names (needsReview drafts included).
const ALIAS_TO_DISTRICTS = new Map();
for (const d of aliasesJson.districts || []) {
  for (const a of [d.name, ...(d.aliases || [])]) {
    const key = normalizeAliasKey(a);
    if (!ALIAS_TO_DISTRICTS.has(key)) ALIAS_TO_DISTRICTS.set(key, new Set());
    ALIAS_TO_DISTRICTS.get(key).add(d.name);
  }
}
for (const d of aliasesJson.devanagari_drafts || []) {
  const key = normalizeAliasKey(d.devanagari);
  if (!ALIAS_TO_DISTRICTS.has(key)) ALIAS_TO_DISTRICTS.set(key, new Set());
  ALIAS_TO_DISTRICTS.get(key).add(d.name);
}

// Ambiguous aliases: key -> Set of district names that the alias could mean.
const AMBIGUOUS_ALIASES = new Map();
for (const a of aliasesJson.ambiguous_aliases || []) {
  const key = normalizeAliasKey(a.alias);
  if (!AMBIGUOUS_ALIASES.has(key)) AMBIGUOUS_ALIASES.set(key, new Set());
  for (const n of a.districts || []) AMBIGUOUS_ALIASES.get(key).add(n);
}

// Collision check at startup: two distinct districts collapsing to the same key.
for (const [key, names] of ALIAS_TO_DISTRICTS.entries()) {
  if (names.size > 1) {
    throw new Error(
      `Alias collision: normalised key "${key}" maps to multiple districts: ${[...names].join(", ")}`,
    );
  }
}

const CATEGORY_ALIASES = {
  safe: "Safe",
  "semi-critical": "Semi-Critical",
  "semi critical": "Semi-Critical",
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
  while ((m = rangeRe.exec(lower)) !== null) ambiguous.push(m[0]);
  const stripped = lower.replace(/\b20\d{2}\s*-\s*\d{2,4}\b/g, " ");
  const singleRe = /\b(?:gwra[- ]?)?(20\d{2})\b/g;
  while ((m = singleRe.exec(stripped)) !== null) {
    const tok = normalizeYearToken(m[1]);
    if (tok) resolved.push(tok);
  }
  return { resolved: [...new Set(resolved)], ambiguous };
}

// Build the candidate phrase list once per call (aliases + exact unit names).
function buildPhraseList(rows) {
  const list = [];
  // Aliases (phrase form: spaced lowercase).
  for (const [key, names] of ALIAS_TO_DISTRICTS.entries()) {
    if (key.length < 3) continue;
    for (const name of names)
      list.push({ phrase: key, districtNames: [name], source: "alias" });
  }
  // Ambiguous aliases.
  for (const [key, names] of AMBIGUOUS_ALIASES.entries()) {
    if (key.length < 3) continue;
    list.push({ phrase: key, districtNames: [...names], source: "ambiguous" });
  }
  // Exact unit names (districts + talukas) — added so district names like
  // "Mumbai City" can be matched literally even when the alias map lacks them.
  for (const r of rows) {
    if (r.unit_level !== "district") continue; // ← only districts here; talukas are handled by the token fallback below
    const k = normalizeAliasKey(r.name);
    if (k.length < 3) continue;
    list.push({ phrase: k, districtNames: null, exactRow: r, source: "unit" });
  }
  return list;
}

export function resolveDistrictOrTaluka(lower, db) {
  const rows = db
    .prepare(
      "SELECT id, unit_key, unit_level, name, parent_id FROM assessment_unit",
    )
    .all();
  const byNorm = new Map();
  for (const r of rows) {
    const key = normalizeAliasKey(r.name);
    if (!byNorm.has(key)) byNorm.set(key, []);
    byNorm.get(key).push(r);
  }

  const wantsDistrict = /\bdistrict\b/.test(lower);
  const wantsTaluka = /\btaluka\b|\btehsil\b|\btaluk\b/.test(lower);

  // Build a "flattened" copy of the question where spaces are removed:
  // matches the normalizeAliasKey form ("mumbaicity"). We ALSO keep the spaced
  // version for word-boundary safety.
  const qRaw = lower
    .toLowerCase()
    .replace(/[-_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const qKey = normalizeAliasKey(qRaw); // spaces removed, matches alias keys

  const phrases = buildPhraseList(rows);

  // Find every phrase that is a substring of qKey, and remember its position
  // and length in qKey-space.
  const rawHits = [];
  for (const p of phrases) {
    if (!p.phrase || p.phrase.length < 3) continue;
    let idx = qKey.indexOf(p.phrase);
    while (idx !== -1) {
      rawHits.push({ ...p, start: idx, end: idx + p.phrase.length });
      idx = qKey.indexOf(p.phrase, idx + 1);
    }
  }

  // Keep longest match at each position; drop any match contained in a longer one.
  rawHits.sort((a, b) => b.end - b.start - (a.end - a.start));
  const kept = [];
  for (const h of rawHits) {
    const contained = kept.some((k) => h.start >= k.start && h.end <= k.end);
    if (!contained) kept.push(h);
  }

  // If any kept hits, resolve them.
  const out = [];
  if (kept.length > 0) {
    for (const h of kept) {
      let rowsForHit;
      if (h.source === "unit" && h.exactRow) {
        rowsForHit = byNorm.get(normalizeAliasKey(h.exactRow.name)) || [
          h.exactRow,
        ];
      } else if (h.source === "ambiguous") {
        rowsForHit = [];
        for (const dn of h.districtNames) {
          const nk = normalizeAliasKey(dn);
          if (byNorm.has(nk)) rowsForHit.push(...byNorm.get(nk));
        }
      } else {
        // alias
        const dn = h.districtNames[0];
        const nk = normalizeAliasKey(dn);
        rowsForHit = byNorm.has(nk) ? [...byNorm.get(nk)] : [];
      }

      if (wantsDistrict && !wantsTaluka)
        rowsForHit = rowsForHit.filter((r) => r.unit_level === "district");
      else if (wantsTaluka && !wantsDistrict)
        rowsForHit = rowsForHit.filter((r) => r.unit_level === "taluka");
      if (rowsForHit.length === 0) continue;

      // Dedup by unit_key
      const seen = new Set();
      rowsForHit = rowsForHit.filter((r) => {
        if (seen.has(r.unit_key)) return false;
        seen.add(r.unit_key);
        return true;
      });

      out.push({
        token: h.phrase,
        rows: rowsForHit,
        exact: true,
        ambiguous: rowsForHit.length > 1 || h.source === "ambiguous",
      });
    }
  }

  // Fallback: token-by-token exact + fuzzy (for typos, Devanagari not in aliases, etc.)
  // Fallback: token-by-token exact + fuzzy (for typos, Devanagari not in aliases, etc.)
  const tokens = lower.split(/[^a-z0-9\u0900-\u097F]+/).filter(Boolean);
  // Seed `matches` with phrase-scan hits so token fallback appends to them.
  const matches = out;
  // Track which unit_keys are already present so we do not double-count.
  const alreadyKeys = new Set(
    out.flatMap((o) => o.rows.map((r) => r.unit_key)),
  );
  for (const tok of tokens) {
    const key = normalizeAliasKey(tok);
    if (key.length < 3) continue;
    let rowsForTok = null;
    if (byNorm.has(key)) rowsForTok = byNorm.get(key);
    if (!rowsForTok) {
      const maxDist = allowedDistance(key);
      if (maxDist > 0) {
        const candidates = [];
        for (const [k, r] of byNorm.entries()) {
          if (Math.abs(k.length - key.length) > maxDist) continue;
          const d = levenshtein(key, k);
          if (d <= maxDist) candidates.push({ d, rows: r });
        }
        if (candidates.length > 0) {
          const min = Math.min(...candidates.map((c) => c.d));
          const tied = candidates.filter((c) => c.d === min);
          rowsForTok =
            tied.length === 1 ? tied[0].rows : tied.flatMap((c) => c.rows);
        }
      }
    }
    if (!rowsForTok) continue;
    if (wantsDistrict && !wantsTaluka)
      rowsForTok = rowsForTok.filter((r) => r.unit_level === "district");
    else if (wantsTaluka && !wantsDistrict)
      rowsForTok = rowsForTok.filter((r) => r.unit_level === "taluka");
    // Avoid duplicates already captured by the phrase scan.
    rowsForTok = rowsForTok.filter((r) => !alreadyKeys.has(r.unit_key));
    if (rowsForTok.length === 0) continue;

    // If the fuzzy candidate is ambiguous (multiple unit_keys at equal distance),
    // prefer district-level rows unless the user explicitly asked for a taluka.
    // This keeps "Nasik"/"Aurangabad" resolving to their district while leaving
    // exact taluka matches (e.g. "shirur" via phrase scan) unaffected.
    const distinctKeys = new Set(rowsForTok.map((r) => r.unit_key));
    if (distinctKeys.size > 1) {
      const districtRows = rowsForTok.filter(
        (r) => r.unit_level === "district",
      );
      if (districtRows.length === 1 && !wantsTaluka) {
        rowsForTok = districtRows;
      } else if (wantsTaluka) {
        const talukaRows = rowsForTok.filter((r) => r.unit_level === "taluka");
        if (talukaRows.length > 0) rowsForTok = talukaRows;
      } else {
        continue; // genuinely ambiguous; let step 6 / step 11 handle it
      }
    }

    rowsForTok.forEach((r) => alreadyKeys.add(r.unit_key));
    matches.push({
      token: tok,
      rows: rowsForTok,
      exact: true,
      ambiguous: rowsForTok.length > 1,
    });
  }
  return matches;
}
