// server/scripts/eval_heldout.js
// Runs a HELD-OUT question set (questions + expected answers written by a human
// from the DB, not by the assistant) and reports score + grouped failures.
//
// Usage: node scripts/eval_heldout.js
// Reads:  scripts/heldout_questions.json
// Writes: scripts/heldout_results.json

import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { performance } from "node:perf_hooks";
import { ask } from "../assistant/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const QSET = join(__dirname, "heldout_questions.json");

if (!existsSync(QSET)) {
  console.error(
    "Missing scripts/heldout_questions.json — create it first (see template).",
  );
  process.exit(1);
}

const db = new DatabaseSync(join(ROOT, "data", "hydroassist.db"), {
  readOnly: true,
});
const glossary = JSON.parse(
  readFileSync(join(ROOT, "assistant", "glossary.json"), "utf-8"),
);
const templates = {
  en: JSON.parse(
    readFileSync(join(ROOT, "assistant", "templates", "en.json"), "utf-8"),
  ),
  hi: JSON.parse(
    readFileSync(join(ROOT, "assistant", "templates", "hi.json"), "utf-8"),
  ),
  mr: JSON.parse(
    readFileSync(join(ROOT, "assistant", "templates", "mr.json"), "utf-8"),
  ),
};

const set = JSON.parse(readFileSync(QSET, "utf-8"));
const factsOf = (r) =>
  Object.fromEntries((r.facts || []).map((f) => [f.key, f.value]));

// ---- scoring ----
function scoreTurn(r, e) {
  const checks = [];
  const f = factsOf(r);
  if (e.intent)
    checks.push({
      ok: r.intent === e.intent,
      what: "intent",
      got: r.intent,
      want: e.intent,
    });
  if (e.refused !== undefined)
    checks.push({
      ok: !!r.refused === e.refused,
      what: "refused",
      got: !!r.refused,
      want: e.refused,
    });
  if (e.clarify !== undefined)
    checks.push({
      ok: !!r.clarification === e.clarify,
      what: "clarify",
      got: !!r.clarification,
      want: e.clarify,
    });
  if (e.facts)
    for (const [k, v] of Object.entries(e.facts))
      checks.push({
        ok: String(f[k]) === String(v),
        what: `fact.${k}`,
        got: f[k],
        want: v,
      });
  if (e.slots)
    for (const [k, v] of Object.entries(e.slots))
      checks.push({
        ok: String(r.slots?.[k]) === String(v),
        what: `slot.${k}`,
        got: r.slots?.[k],
        want: v,
      });
  if (e.answerIncludes)
    for (const s of e.answerIncludes)
      checks.push({
        ok: r.answer.includes(s),
        what: `answer~${s}`,
        got: "(see answer)",
        want: s,
      });
  if (e.answerExcludes)
    for (const s of e.answerExcludes)
      checks.push({
        ok: !r.answer.includes(s),
        what: `!answer~${s}`,
        got: r.answer.slice(0, 60),
        want: "absent",
      });
  return checks;
}

// ---- run single-turn ----
const single = set.single || [];
const results = [];
for (const c of single) {
  // Skip template placeholder entries.
  if (!c.q || c.q.includes("your question")) continue;
  const lang = ["en", "hi", "mr"].includes(c.lang) ? c.lang : "en";
  const t0 = performance.now();
  let r;
  try {
    r = await ask(
      { question: c.q, language: lang, context: c.context || undefined },
      { db, templates, glossary },
    );
  } catch (err) {
    results.push({ q: c.q, lang, error: String(err), ok: false });
    continue;
  }
  const ms = performance.now() - t0;
  const checks = scoreTurn(r, c.expect || {});
  const ok = checks.every((x) => x.ok);
  const failed = checks.filter((x) => !x.ok);
  const cause = failed.length ? failed[0].what : null;
  results.push({
    q: c.q,
    lang,
    intent: r.intent,
    answeredBy: r.answeredBy,
    latency: ms,
    ok,
    checks,
    failed,
    cause,
  });
}

// ---- run multi-turn ----
const multi = set.multi || [];
const multiResults = [];
for (const m of multi) {
  if (!m.name || m.name.includes("short label")) continue;
  const mLang = ["en", "hi", "mr"].includes(m.lang) ? m.lang : "en";
  let ctx;
  const turns = [];
  for (const [i, turn] of m.turns.entries()) {
    const lang = ["en", "hi", "mr"].includes(turn.lang) ? turn.lang : mLang;
    const t0 = performance.now();
    let r;
    try {
      r = await ask(
        { question: turn.q, language: lang, context: ctx, selection: turn.selection },
        { db, templates, glossary },
      );
    } catch (err) {
      turns.push({ q: turn.q, error: String(err), ok: false, cause: "error" });
      break;
    }
    const ms = performance.now() - t0;
    const checks = scoreTurn(r, turn.expect || {});
    const ok = checks.every((x) => x.ok);
    const failed = checks.filter((x) => !x.ok);
    turns.push({
      q: turn.q,
      lang,
      intent: r.intent,
      latency: ms,
      ok,
      failed,
      cause: failed.length ? failed[0].what : null,
    });
    ctx = r.context;
  }
  multiResults.push({ name: m.name, turns, ok: turns.every((t) => t.ok) });
}

// ---- summary + grouped failures ----
const N = results.length;
const pass = results.filter((r) => r.ok).length;
const lat = results
  .map((r) => r.latency)
  .filter((x) => typeof x === "number")
  .sort((a, b) => a - b);
const mean = lat.reduce((a, b) => a + b, 0) / (lat.length || 1);
const p95 = lat[Math.floor(lat.length * 0.95)] || 0;

// by language
const byLang = {};
for (const r of results) {
  const L = ["en", "hi", "mr"].includes(r.lang) ? r.lang : "other";
  byLang[L] ||= { n: 0, ok: 0 };
  byLang[L].n++;
  if (r.ok) byLang[L].ok++;
}

// grouped by cause
const groups = {};
for (const r of results.filter((x) => !x.ok)) {
  const c = r.cause || (r.error ? "error" : "unknown");
  (groups[c] ||= []).push(r);
}
for (const m of multiResults) {
  for (const t of m.turns)
    if (!t.ok) {
      const c = `multi:${t.cause || "error"}`;
      (groups[c] ||= []).push({
        q: `[${m.name}] ${t.q}`,
        failed: t.failed,
        error: t.error,
      });
    }
}

console.log("\n=== Held-out evaluation ===");
console.log(`single-turn: ${pass}/${N}`);
for (const [lang, s] of Object.entries(byLang))
  console.log(`  ${lang}: ${s.ok}/${s.n}`);
console.log(
  `multi-turn conversations: ${multiResults.filter((m) => m.ok).length}/${multiResults.length}`,
);
console.log(
  `latency (single): mean ${mean.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms`,
);

if (Object.keys(groups).length === 0) {
  console.log("\nNo failures.");
} else {
  console.log(
    `\nFailures grouped by cause (${Object.values(groups).flat().length} total):`,
  );
  for (const [cause, items] of Object.entries(groups).sort(
    (a, b) => b[1].length - a[1].length,
  )) {
    console.log(`\n[${cause}] — ${items.length}`);
    for (const it of items.slice(0, 12)) {
      console.log(`  - ${JSON.stringify(it.q)}`);
      for (const b of it.failed || [])
        console.log(
          `      ${b.what}: got=${JSON.stringify(b.got)} want=${JSON.stringify(b.want)}`,
        );
    }
    if (items.length > 12) console.log(`  ... and ${items.length - 12} more`);
  }
}

writeFileSync(
  join(__dirname, "heldout_results.json"),
  JSON.stringify(
    {
      summary: {
        singlePass: pass,
        singleN: N,
        byLang,
        multiPass: multiResults.filter((m) => m.ok).length,
        multiN: multiResults.length,
        mean,
        p95,
        causes: Object.fromEntries(
          Object.entries(groups).map(([k, v]) => [k, v.length]),
        ),
      },
      results,
      multiResults,
    },
    null,
    2,
  ),
);
console.log("\nWrote scripts/heldout_results.json");
