import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "assistant",
  "templates",
);
const en = JSON.parse(readFileSync(join(dir, "en.json"), "utf-8"));
const hi = JSON.parse(readFileSync(join(dir, "hi.json"), "utf-8"));
const mr = JSON.parse(readFileSync(join(dir, "mr.json"), "utf-8"));

const flat = (o, p = "") =>
  Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === "object" ? flat(v, p + k + ".") : [[p + k, v]],
  );

const hiMap = new Map(flat(hi));
const mrMap = new Map(flat(mr));
const rows = flat(en).map(([k, ev]) => [
  k,
  String(ev).replace(/\|/g, "\\|"),
  String(hiMap.get(k) ?? "—").replace(/\|/g, "\\|"),
  String(mrMap.get(k) ?? "—").replace(/\|/g, "\\|"),
]);

const md = [
  "# Translation Review",
  "",
  `Total keys: **${rows.length}** — reviewed: en = true, hi = false, mr = false (machine-translated; needs native-speaker review).`,
  "",
  "| key | en | hi | mr |",
  "|---|---|---|---|",
  ...rows.map((r) => `| \`${r[0]}\` | ${r[1]} | ${r[2]} | ${r[3]} |`),
].join("\n");

const out = join(dir, "..", "translation_review.md");
writeFileSync(out, md, "utf-8");
console.log(`wrote ${out} (${rows.length} rows)`);
