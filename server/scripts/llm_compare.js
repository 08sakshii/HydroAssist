// Held-out LLM comparison: run the same 12 probe questions twice —
// once with the rules only (llm: null) and once with the real LLM client
// (understanding + phrasing) — and print a side-by-side table.
//
// Usage (from server/):
//   node scripts/llm_compare.js
//
// Requires ASSISTANT_LLM=on and a provider key (e.g. GROQ_API_KEY + GROQ_MODEL).
// If the LLM is off or no key is present, prints a message and exits 0.
// Does NOT write to query_log (this is a measurement, not traffic).

import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { performance } from "node:perf_hooks";
import { LLM_CONFIG } from "../assistant/config.js";
import { createLlm } from "../assistant/llm/client.js";
import { ask } from "../assistant/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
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

// Same 12 questions as scripts/llm_probe.js.
const QUESTIONS = [
  "which areas are in the red zone",
  "tell me about the district that starts with pun",
  "how bad is the water situation in solapur",
  "show me the worst performing districts",
  "what's going on with groundwater in akola",
  "list places that are in trouble",
  "compare the situation in pune and solapur",
  "give me the history for nashik",
  "what does stage of extraction mean",
  "where does this data come from",
  "how many units are there",
  "what can be done in solapur",
];

if (!LLM_CONFIG.enabled) {
  console.log(
    "LLM is OFF (ASSISTANT_LLM=off). Set ASSISTANT_LLM=on and a key to compare.",
  );
  process.exit(0);
}
const hasKey =
  (LLM_CONFIG.gemini.apiKey && LLM_CONFIG.gemini.model) ||
  (LLM_CONFIG.groq.apiKey && LLM_CONFIG.groq.model);
if (!hasKey) {
  console.log("No provider key present. Nothing to compare.");
  process.exit(0);
}

const llm = createLlm();

function rowFor(question, result) {
  const factsCount = Array.isArray(result.facts) ? result.facts.length : 0;
  return {
    intent: result.intent,
    answeredBy: result.answeredBy,
    refused: !!result.refused,
    facts: factsCount,
    llmOutcome: result.llm?.outcome ?? null,
    llmProvider: result.llm?.provider ?? null,
  };
}

const rows = [];
for (const q of QUESTIONS) {
  // 1) rules only (no llm in deps)
  const t0 = performance.now();
  const rulesRes = await ask(
    { question: q, language: "en" },
    { db, templates, glossary },
  );
  const rulesMs = performance.now() - t0;

  // 2) rules + LLM
  const t1 = performance.now();
  const llmRes = await ask(
    { question: q, language: "en" },
    { db, templates, glossary, llm },
  );
  const llmMs = performance.now() - t1;

  const r = rowFor(q, rulesRes);
  const l = rowFor(q, llmRes);

  let verdict;
  if (r.intent === "unknown" && l.intent !== "unknown") verdict = "improved";
  else if (r.intent === "unknown" && l.intent === "unknown")
    verdict = "no-help";
  else if (r.intent === l.intent && r.answeredBy === l.answeredBy)
    verdict = "same";
  else verdict = "changed";

  rows.push({
    q,
    rules: { ...r, ms: Math.round(rulesMs) },
    llm: { ...l, ms: Math.round(llmMs) },
    verdict,
  });
}

// --- Table ----------------------------------------------------------------
console.log(
  "\n=== LLM comparison (same 12 questions, rules-only vs rules+LLM) ===\n",
);
const pad = (s, n) => String(s).padEnd(n);
for (const r of rows) {
  const rulePart = `${r.rules.intent}/${r.rules.answeredBy}`;
  const llmPart = `${r.llm.intent}/${r.llm.answeredBy}${
    r.llm.llmOutcome ? ` [${r.llm.llmOutcome}]` : ""
  }`;
  console.log(
    `- ${pad(r.q, 52)} | rules: ${pad(rulePart, 24)} | llm: ${pad(llmPart, 34)} | ${r.verdict}`,
  );
}

const improved = rows.filter((r) => r.verdict === "improved").length;
const noHelp = rows.filter((r) => r.verdict === "no-help").length;
const same = rows.filter((r) => r.verdict === "same").length;
const changed = rows.filter((r) => r.verdict === "changed").length;
const rulesAnswered = rows.filter((r) => r.rules.intent !== "unknown").length;
const llmAnswered = rows.filter((r) => r.llm.intent !== "unknown").length;

console.log("\n=== Summary ===");
console.log(`questions:      ${rows.length}`);
console.log(`rules answered: ${rulesAnswered}/${rows.length}`);
console.log(`with-LLM answered: ${llmAnswered}/${rows.length}`);
console.log(
  `verdicts:       improved=${improved}, same=${same}, no-help=${noHelp}, changed=${changed}`,
);
console.log(
  `improvement:    ${improved} question(s) went from rules-unknown to LLM-answered`,
);

writeFileSync(
  join(__dirname, "llm_compare_results.json"),
  JSON.stringify(
    {
      rows,
      summary: { improved, same, noHelp, changed, rulesAnswered, llmAnswered },
    },
    null,
    2,
  ),
);
console.log("\nWrote scripts/llm_compare_results.json");
