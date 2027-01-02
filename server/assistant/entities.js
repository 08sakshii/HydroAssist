import { normalizeAliasKey, normalizeYearToken } from "./normalize.js";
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
  // Exact unit names (districts) — added so district names like
  // "Mumbai City" can be matched literally even when the alias map lacks them.
  for (const r of rows) {
    if (r.unit_level !== "district") continue;
    const k = normalizeAliasKey(r.name);
    if (k.length < 3) continue;
    list.push({ phrase: k, districtNames: null, exactRow: r, source: "unit" });
  }
  return list;
}

// Tokens that must never be fuzzy-matched to a place name.
const FUZZY_STOPWORDS = new Set([
  "urban",
  "rural",
  "city",
  "north",
  "south",
  "east",
  "west",
  "central",
  "taluka",
  "taluk",
  "tehsil",
  "district",
  "area",
  "region",
]);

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

  const qRaw = lower
    .toLowerCase()
    .replace(/[-_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const qKey = normalizeAliasKey(qRaw);

  const phrases = buildPhraseList(rows);

  const rawHits = [];
  for (const p of phrases) {
    if (!p.phrase || p.phrase.length < 3) continue;
    let idx = qKey.indexOf(p.phrase);
    while (idx !== -1) {
      rawHits.push({ ...p, start: idx, end: idx + p.phrase.length });
      idx = qKey.indexOf(p.phrase, idx + 1);
    }
  }

  rawHits.sort((a, b) => b.end - b.start - (a.end - a.start));

  // Reject a phrase hit that sits strictly inside a longer word of the
  // space-preserving query (e.g. "wardha" inside "shriwardhan"). The
  // space-stripped qKey loses token boundaries, so check against `qRaw`.
  const rawWords = qRaw.split(/\s+/).filter(Boolean);
  const isMidWord = (h) => {
    const ph = h.phrase;
    for (const w of rawWords) {
      if (w.length > ph.length && w.includes(ph) && w !== ph) {
        // Only reject if the containing word is not itself an exact phrase
        const wholePhrase = phrases.some(
          (p) => p.phrase === normalizeAliasKey(w),
        );
        if (!wholePhrase) return true;
      }
    }
    return false;
  };

  const kept = [];
  for (const h of rawHits) {
    if (isMidWord(h)) continue;
    const contained = kept.some((k) => h.start >= k.start && h.end <= k.end);
    if (!contained) kept.push(h);
  }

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
        const dn = h.districtNames[0];
        const nk = normalizeAliasKey(dn);
        rowsForHit = byNorm.has(nk) ? [...byNorm.get(nk)] : [];
      }

      if (wantsDistrict && !wantsTaluka)
        rowsForHit = rowsForHit.filter((r) => r.unit_level === "district");
      else if (wantsTaluka && !wantsDistrict)
        rowsForHit = rowsForHit.filter((r) => r.unit_level === "taluka");
      if (rowsForHit.length === 0) continue;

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

  // Tokens already covered by a longer phrase-scan hit must NOT re-match in
  // the token fallback (e.g. "mumbai" inside "mumbaicity" → district
  // "Mumbai City" must not also pull in the "Mumbai" taluka row).
  const phraseTokens = kept.map((h) => h.phrase);

  // eslint-disable-next-line no-misleading-character-class -- negated split delimiter: whole Devanagari block is intentional; grapheme-partial matching does not apply
  const tokens = lower.split(/[^a-z0-9\u0900-\u097F]+/).filter(Boolean);
  const matches = out;
  const alreadyKeys = new Set(
    out.flatMap((o) => o.rows.map((r) => r.unit_key)),
  );
  for (const tok of tokens) {
    const key = normalizeAliasKey(tok);
    if (key.length < 3) continue;
    // Skip only if this token is a STRICT substring of a longer matched phrase
    // (e.g. "mumbai" inside "mumbaicity"). A token equal to the phrase itself
    // (e.g. "ahilyanagar") must still be allowed to match.
    if (phraseTokens.some((pt) => pt !== key && pt.includes(key))) continue;
    let rowsForTok = null;
    if (byNorm.has(key)) rowsForTok = byNorm.get(key);
    if (!rowsForTok) {
      // Fuzzy is a last resort for typos: skip common qualifier words and
      // require a single-edit difference on a reasonably long token.
      if (FUZZY_STOPWORDS.has(key) || key.length < 5) continue;
      const maxDist = Math.min(allowedDistance(key), 1);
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
    rowsForTok = rowsForTok.filter((r) => !alreadyKeys.has(r.unit_key));
    if (rowsForTok.length === 0) continue;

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
        continue;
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
