#!/usr/bin/env node
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { ask } from "../assistant/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dirname, "..", "data", "hydroassist.db");

const args = process.argv.slice(2);
const question = args[0];
if (!question) {
  console.error(
    'Usage: node scripts/ask.js "question" [--lang en|hi|mr] [--context file.json]',
  );
  process.exit(1);
}

let language = "en";
let context = undefined;
for (let i = 1; i < args.length; i++) {
  if (args[i] === "--lang" && args[i + 1]) language = args[++i];
  if (args[i] === "--context" && args[i + 1]) {
    context = JSON.parse(readFileSync(args[++i], "utf-8"));
  }
}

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

const result = await ask(
  { question, language, context },
  { db, templates, glossary },
);
console.log(JSON.stringify(result, null, 2));
