import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  isUsableNote,
  filterReviewedNotes,
} from "../assistant/knowledge/notes.js";
import { handleGeneralOptions } from "../assistant/handlers.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ASSISTANT_DIR = join(__dirname, "..", "assistant");
const templates = {
  en: JSON.parse(
    readFileSync(join(ASSISTANT_DIR, "templates", "en.json"), "utf-8"),
  ),
  hi: JSON.parse(
    readFileSync(join(ASSISTANT_DIR, "templates", "hi.json"), "utf-8"),
  ),
  mr: JSON.parse(
    readFileSync(join(ASSISTANT_DIR, "templates", "mr.json"), "utf-8"),
  ),
};

function goodNote(overrides = {}) {
  return {
    id: "n1",
    topic: "topic",
    text: "Some guidance text.",
    source_title: "CGWB report",
    source_url: "https://example.gov.in/doc.pdf",
    source_date: "2024-01-01",
    reviewed: true,
    ...overrides,
  };
}

function makeT() {
  return (lang, key, params = {}) => {
    let s = templates[lang]?.[key] ?? templates.en[key] ?? key;
    for (const [k, v] of Object.entries(params))
      s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}

test("notes: unreviewed entry never appears in general_options", () => {
  const notes = [goodNote({ id: "u1", reviewed: false })];
  const t = makeT();
  const r = handleGeneralOptions({ language: "en", notes, t });
  assert.equal(r.answer, t("en", "general_options.none"));
  assert.equal(r.sources.length, 0);
});

test("notes: reviewed entry with missing field is rejected", () => {
  const notes = [goodNote({ id: "m1", source_url: "" })];
  assert.equal(isUsableNote(notes[0]), false);
  const t = makeT();
  const r = handleGeneralOptions({ language: "en", notes, t });
  assert.equal(r.answer, t("en", "general_options.none"));
});

test("notes: placeholder title is rejected", () => {
  const notes = [
    goodNote({
      id: "p1",
      source_title: "PIB release - replace with exact page title",
    }),
  ];
  assert.equal(isUsableNote(notes[0]), false);
  const t = makeT();
  const r = handleGeneralOptions({ language: "en", notes, t });
  assert.equal(r.answer, t("en", "general_options.none"));
});

test("notes: TO_VERIFY in date is rejected", () => {
  const notes = [goodNote({ id: "v1", source_date: "TO_VERIFY" })];
  assert.equal(isUsableNote(notes[0]), false);
});

test('notes: string "false" reviewed is rejected (strict boolean)', () => {
  const notes = [goodNote({ id: "s1", reviewed: "false" })];
  assert.equal(isUsableNote(notes[0]), false);
  const t = makeT();
  const r = handleGeneralOptions({ language: "en", notes, t });
  assert.equal(r.answer, t("en", "general_options.none"));
});

test("notes: reviewed + valid appears in general_options", () => {
  const notes = [goodNote({ id: "ok1" })];
  const t = makeT();
  const r = handleGeneralOptions({ language: "en", notes, t });
  assert.notEqual(r.answer, t("en", "general_options.none"));
  assert.ok(r.answer.includes("Some guidance text."));
  assert.equal(r.sources.length, 1);
});

test("notes: filterReviewedNotes splits usable/skipped and never throws", () => {
  const notes = [
    goodNote({ id: "a" }),
    goodNote({ id: "b", reviewed: false }),
    goodNote({ id: "c", source_url: "" }),
    null,
    { id: "d" },
  ];
  const { usable, skipped } = filterReviewedNotes(notes, { log: false });
  assert.equal(usable.length, 1);
  assert.equal(usable[0].id, "a");
  assert.equal(skipped.length, 4);
  assert.ok(skipped.includes("b"));
  assert.ok(skipped.includes("c"));
  assert.ok(skipped.includes("(no id)"));
  // bad input does not throw
  assert.deepEqual(filterReviewedNotes("not an array", { log: false }), {
    usable: [],
    skipped: [],
  });
});
