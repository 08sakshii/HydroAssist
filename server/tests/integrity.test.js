import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { ask } from "../assistant/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dirname, "..", "data", "hydroassist.db");

const db = new DatabaseSync(DB_PATH, { readOnly: true });
const glossary = JSON.parse(
  readFileSync(join(__dirname, "..", "assistant", "glossary.json"), "utf-8"),
);
const templates = {
  en: JSON.parse(
    readFileSync(
      join(__dirname, "..", "assistant", "templates", "en.json"),
      "utf-8",
    ),
  ),
  hi: JSON.parse(
    readFileSync(
      join(__dirname, "..", "assistant", "templates", "hi.json"),
      "utf-8",
    ),
  ),
  mr: JSON.parse(
    readFileSync(
      join(__dirname, "..", "assistant", "templates", "mr.json"),
      "utf-8",
    ),
  ),
};

async function askQ(question, opts = {}) {
  return ask(
    { question, language: "en", ...opts },
    { db, templates, glossary },
  );
}

// Check that every number in the answer appears in facts (ignoring years).
function numbersInFacts(ans, facts) {
  const numbers = (ans.match(/\d+/g) || []).filter(
    (n) => !/^(19|20)\d{2}$/.test(n),
  );
  const factStr = facts
    .map((f) => `${f.display ?? ""} ${f.value ?? ""}`)
    .join(" ");
  return numbers.filter((n) => !factStr.includes(n));
}

// ---------- 1. Every district name: status question ----------
test("all districts: status question returns answer, no loop, numbers in facts", async () => {
  const rows = db
    .prepare(
      `SELECT unit_key, name FROM assessment_unit WHERE unit_level='district' ORDER BY name`,
    )
    .all();
  const failures = [];
  for (const { unit_key, name } of rows) {
    const r1 = await askQ(`What is the groundwater status of ${name}?`);
    // Resolved directly or at most one clarify
    if (r1.intent === "clarify") {
      // Simulate selecting first option
      const opt = r1.clarification?.options?.[0];
      if (!opt) {
        failures.push(`${name}: clarify with no options`);
        continue;
      }
      const r2 = await askQ(`${name}`, {
        context: r1.context,
        selection: opt.value,
      });
      if (r2.intent === "clarify") {
        failures.push(`${name}: loop (2 clarifications in a row)`);
      } else if (!r2.answer) {
        failures.push(`${name}: no answer after selection`);
      } else {
        const missing = numbersInFacts(r2.answer, r2.facts || []);
        if (missing.length > 0) {
          failures.push(`${name}: numbers not in facts: ${missing.join(",")}`);
        }
      }
    } else {
      if (!r1.answer) failures.push(`${name}: empty answer`);
      const missing = numbersInFacts(r1.answer, r1.facts || []);
      if (missing.length > 0) {
        failures.push(`${name}: numbers not in facts: ${missing.join(",")}`);
      }
    }
  }
  assert.deepEqual(failures, [], `\n  ${failures.join("\n  ")}`);
});

// ---------- 2. Districts that share a name with a taluka ----------
test("same-name districts: 'talukas in X' lists X's units without clarify", async () => {
  const sameName = db
    .prepare(
      `SELECT DISTINCT d.name AS name, d.unit_key AS district_key
       FROM assessment_unit d
       JOIN assessment_unit t ON t.name = d.name AND t.unit_level='taluka'
       WHERE d.unit_level='district'
       ORDER BY d.name`,
    )
    .all();
  const failures = [];
  for (const { name, district_key } of sameName) {
    const r = await askQ(`Which talukas in ${name} need attention?`);
    if (r.intent === "clarify") {
      failures.push(`${name}: clarify (should resolve to district)`);
      continue;
    }
    if (!r.answer) {
      failures.push(`${name}: empty answer`);
      continue;
    }
    // Should mention the district or list units
    const factStr = (r.facts || []).map((f) => `${f.value}`).join(" ");
    if (!/GWRA-/.test(r.answer) && !factStr) {
      failures.push(`${name}: no year/facts in answer`);
    }
  }
  assert.deepEqual(failures, [], `\n  ${failures.join("\n  ")}`);
});

// ---------- 3. Every taluka name: '<name> taluka' ----------
test("all talukas: '<name> taluka' resolves or clarifies at most once", async () => {
  const rows = db
    .prepare(
      `SELECT unit_key, name FROM assessment_unit WHERE unit_level='taluka' ORDER BY name`,
    )
    .all();
  const failures = [];
  const seen = new Set();
  for (const { unit_key, name } of rows) {
    // Deduplicate by name (many talukas repeat across districts)
    if (seen.has(name)) continue;
    seen.add(name);
    const r = await askQ(`${name} taluka`);
    if (r.intent === "clarify") {
      // Must have options, and options must be distinguishable
      const opts = r.clarification?.options || [];
      if (opts.length < 2) {
        failures.push(`${name}: clarify with <2 options`);
      }
      continue;
    }
    if (r.intent === "unknown" && !r.answer) {
      failures.push(`${name}: unknown with no answer`);
    }
  }
  assert.deepEqual(failures, [], `\n  ${failures.join("\n  ")}`);
});

// ---------- 4. District preference note ----------
test("district preference: Akola status returns district + note", async () => {
  const r = await askQ("What is the groundwater status of Akola?");
  assert.equal(r.intent, "district_status");
  assert.match(r.answer, /Showing Akola district/i);
});

// ---------- 5. Level hint override ----------
test("level hint: 'Akola taluka' does not resolve to district", async () => {
  const r = await askQ("Akola taluka");
  if (r.intent === "clarify") {
    // This is the expected path when two Akola talukas exist
    const labels = r.clarification.options.map((o) => o.label);
    assert.ok(labels.every((l) => l.includes("taluka")));
  } else {
    // If data cleaned, should be unit_lookup
    assert.equal(r.intent, "unit_lookup");
  }
});

// ---------- 6. Loop guard ----------
test("loop guard: second clarification in a row returns examples", async () => {
  const r1 = await askQ("Akola taluka");
  if (r1.intent !== "clarify") {
    // Data may have been cleaned — skip loop guard test gracefully
    return;
  }
  // Simulate the same ambiguous question with clarifyAttempts already at max
  const r2 = await askQ("Akola taluka", {
    context: { ...r1.context, clarifyAttempts: 2 },
  });
  assert.equal(r2.intent, "unknown");
  assert.ok(r2.followUps?.length >= 2, "loop guard should return examples");
});

// ---------- 7. Router intent set == handler table set ----------
test("router intent set matches handler table", async () => {
  const { HANDLERS } = await import("../assistant/index.js");
  const { INTENTS } = await import("../assistant/intents.js");
  const intents =
    typeof INTENTS === "object" ? Object.values(INTENTS) : INTENTS;
  const handlerKeys = new Set(Object.keys(HANDLERS));
  // Every handler intent that is a real route must be reachable
  // Allow "refuse", "unknown", "clarify" as special
  const special = new Set([
    "refuse",
    "unknown",
    "clarify",
    "invalid",
    "chat_full",
  ]);
  const missing = [];
  for (const i of intents) {
    if (!handlerKeys.has(i) && !special.has(i)) {
      missing.push(i);
    }
  }
  assert.deepEqual(
    missing,
    [],
    `intents without handlers: ${missing.join(", ")}`,
  );
});
