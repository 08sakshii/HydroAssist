/* global process */
// LLM probe — sends 12 fixed paraphrased questions through the UNDERSTANDING
// step only (no phrasing) with real keys, prints per-question:
//   provider, latency, valid JSON yes/no, validated intent, accepted/rejected,
// then a summary. Stops after 12 calls.
//
// Usage (needs real keys in server/.env or the environment):
//   node scripts/llm_probe.js
//
// Requires ASSISTANT_LLM=on. If the LLM is off or no key is present, prints a
// clear message and exits 0 (no calls).

import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { performance } from "node:perf_hooks";
import { LLM_CONFIG } from "../assistant/config.js";
import { createLlm } from "../assistant/llm/client.js";
import {
  buildUnderstandingPrompt,
  validateUnderstandingJson,
} from "../assistant/llm/understanding.js";
import { normalizeQuestion } from "../assistant/normalize.js";
import {
  extractCategories,
  extractYearTokens,
  resolveDistrictOrTaluka,
} from "../assistant/entities.js";
import { routeIntent } from "../assistant/intents.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const db = new DatabaseSync(join(ROOT, "data", "hydroassist.db"), {
  readOnly: true,
});
const glossary = JSON.parse(
  readFileSync(join(ROOT, "assistant", "glossary.json"), "utf-8"),
);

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

const MAX_CALLS = 12;

function line(s) {
  console.log(s);
}

if (!LLM_CONFIG.enabled) {
  line(
    "LLM is OFF (ASSISTANT_LLM=off). Set ASSISTANT_LLM=on and a key to probe.",
  );
  process.exit(0);
}
const hasKey =
  (LLM_CONFIG.gemini.apiKey && LLM_CONFIG.gemini.model) ||
  (LLM_CONFIG.groq.apiKey && LLM_CONFIG.groq.model);
if (!hasKey) {
  line(
    "No provider key present (GEMINI_API_KEY/GROQ_API_KEY + model). Nothing to probe.",
  );
  process.exit(0);
}

const llm = createLlm();

let calls = 0;
const rows = [];
for (const q of QUESTIONS) {
  if (calls >= MAX_CALLS) break;
  const norm = normalizeQuestion(q);
  if (norm.error) {
    rows.push({ q, skipped: "normalize error" });
    continue;
  }
  const { lower, question } = norm;
  const ents = {
    categories: extractCategories(lower),
    years: extractYearTokens(lower),
    names: resolveDistrictOrTaluka(lower, db),
  };
  const routed = routeIntent(lower, ents, null);
  if (routed.intent !== "unknown") {
    rows.push({
      q,
      skipped: `rules answered (${routed.intent})`,
      rulesIntent: routed.intent,
    });
    continue;
  }
  const prompt = buildUnderstandingPrompt({
    question,
    language: "en",
    ctx: null,
    ents,
    db,
    glossary,
  });
  const t0 = performance.now();
  const res = await llm.generateJson("understanding", {
    system: prompt.system,
    user: prompt.user,
    maxTokens: 512,
    language: "en",
    cacheInput: prompt.user,
  });
  const ms = performance.now() - t0;
  calls++;
  if (!res.ok) {
    rows.push({
      q,
      provider: res.provider ?? "-",
      ms: Math.round(ms),
      validJson: "no",
      intent: "-",
      result: `rejected (${res.outcome})`,
    });
    continue;
  }
  const v = validateUnderstandingJson(res.json, { db, ents, glossary });
  rows.push({
    q,
    provider: res.provider ?? "-",
    ms: Math.round(ms),
    validJson: "yes",
    intent: res.json?.intent ?? "-",
    result: v.ok ? "accepted" : `rejected (${v.outcome})`,
  });
}

line("\n=== LLM probe (understanding only) ===");
for (const r of rows) {
  if (r.skipped) {
    line(`- "${r.q}"  SKIPPED: ${r.skipped}`);
  } else {
    line(
      `- "${r.q}"  provider=${r.provider}  ${r.ms}ms  validJson=${r.validJson}  intent=${r.intent}  ${r.result}`,
    );
  }
}

const probed = rows.filter((r) => !r.skipped);
const accepted = probed.filter((r) => r.result === "accepted").length;
const rejected = probed.filter((r) =>
  String(r.result).startsWith("rejected"),
).length;
const lat = probed
  .map((r) => r.ms)
  .filter((x) => typeof x === "number")
  .sort((a, b) => a - b);
const mean = lat.length ? lat.reduce((a, b) => a + b, 0) / lat.length : 0;
const p95 = lat.length ? lat[Math.floor(lat.length * 0.95)] : 0;

line(
  `\nSummary: calls=${calls}/${MAX_CALLS}, accepted=${accepted}, rejected=${rejected}, mean=${mean.toFixed(1)}ms, p95=${p95}ms`,
);
