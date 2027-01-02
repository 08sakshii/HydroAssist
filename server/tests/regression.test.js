import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { ask } from "../assistant/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(join(__dirname, "..", "data", "hydroassist.db"), {
  readOnly: true,
});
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
const askQ = (question, opts = {}) =>
  ask({ question, language: "en", ...opts }, { db, templates, glossary });

test("reg: Akola status selects district without loop", async () => {
  const r = await askQ("what is the groundwater status of Akola?");
  assert.equal(r.intent, "district_status");
  assert.equal(r.slots.district, "akola");
  assert.match(r.answer, /Showing Akola district/i);
});

test("reg: Which talukas in Akola need attention lists Akola units", async () => {
  const r = await askQ("Which talukas in Akola need attention?");
  assert.equal(r.intent, "list_units");
  assert.equal(r.slots.district, "akola");
  assert.match(r.answer, /unit\(s\) match in GWRA-2024/);
});

test("reg: selecting a taluka yields that taluka (not district)", async () => {
  const r1 = await askQ("Akola taluka");
  assert.equal(r1.intent, "clarify");
  const opt = r1.clarification.options.find((o) =>
    o.label.includes("Akola district"),
  );
  const r2 = await askQ("Akola taluka", {
    context: r1.context,
    selection: opt.value,
  });
  assert.equal(r2.intent, "unit_lookup");
  assert.equal(r2.slots.unit, "akola-akola");
});

test("reg: Pune 2024 then 'and in 2022' repeats district_status for 2022", async () => {
  const r1 = await askQ("Pune 2024");
  assert.equal(r1.intent, "district_status");
  const r2 = await askQ("and in 2022", { context: r1.context });
  assert.equal(r2.intent, "district_status");
  assert.equal(r2.slots.year, "GWRA-2022");
});

test("reg: unknown turn does not change context", async () => {
  const r1 = await askQ("Pune 2024");
 // const beforeCtx = JSON.stringify(r1.context);
  const r2 = await askQ("and in 2022", { context: r1.context });
  // intentionally fail with unknown by asking garbage but keeping context
  const r3 = await askQ("xyzzy quux", { context: r2.context });
  // last unknown must not have updated year/district/intent
  assert.equal(r3.intent, "unknown");
  assert.equal(JSON.stringify(r3.context), JSON.stringify(r2.context));
});

test("reg: why is Pune critical after Pune-2022 context uses default year", async () => {
  const r1 = await askQ("Pune 2024");
  const r2 = await askQ("and in 2022", { context: r1.context });
  const r3 = await askQ("why is Pune critical", { context: r2.context });
  // changed intent (explain_status) → default year, not 2022
  assert.equal(r3.intent, "explain_status");
  assert.equal(r3.slots.year, "GWRA-2024");
  assert.ok(r3.warnings.includes("default_year_used"));
  assert.match(r3.answer, /Pune district is Safe/i); // false-premise correction
});
