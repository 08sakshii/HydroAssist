import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeT } from "../assistant/i18n.js";

const load = (l) =>
  JSON.parse(
    readFileSync(
      new URL(`../assistant/templates/${l}.json`, import.meta.url),
      "utf8",
    ),
  );

const en = load("en");
const hi = load("hi");
const mr = load("mr");
const { keysOf, placeholders } = makeT({ en, hi, mr });

const META = new Set(["reviewed"]);

test("hi and mr have every key en has", () => {
  for (const k of keysOf("en")) {
    if (META.has(k)) continue;
    assert.ok(keysOf("hi").includes(k), `hi missing key: ${k}`);
    assert.ok(keysOf("mr").includes(k), `mr missing key: ${k}`);
  }
});

test("hi and mr have no keys en lacks", () => {
  for (const k of keysOf("hi")) {
    if (META.has(k)) continue;
    assert.ok(keysOf("en").includes(k), `hi extra key: ${k}`);
  }
  for (const k of keysOf("mr")) {
    if (META.has(k)) continue;
    assert.ok(keysOf("en").includes(k), `mr extra key: ${k}`);
  }
});

test("placeholder parity across en/hi/mr", () => {
  for (const k of keysOf("en")) {
    if (META.has(k)) continue;
    const pe = placeholders(en[k]);
    assert.deepEqual(placeholders(hi[k]), pe, `hi placeholders differ: ${k}`);
    assert.deepEqual(placeholders(mr[k]), pe, `mr placeholders differ: ${k}`);
  }
});

test("all en/hi/mr values are non-empty strings", () => {
  for (const lang of ["en", "hi", "mr"]) {
    const table = { en, hi, mr }[lang];
    for (const k of Object.keys(table)) {
      if (META.has(k)) continue;
      assert.equal(typeof table[k], "string", `${lang}.${k} not a string`);
      assert.ok(table[k].length > 0, `${lang}.${k} is empty`);
    }
  }
});

test("hi and mr are marked unreviewed; en is reviewed", () => {
  assert.equal(en.reviewed, true);
  assert.equal(hi.reviewed, false);
  assert.equal(mr.reviewed, false);
});
