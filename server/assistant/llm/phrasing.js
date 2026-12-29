// Stage 3: grounded rewording ("generation" step of RAG).
// The LLM ONLY rewords the `body` of a template answer. Mandatory sentences,
// warnings, sources, facts, table and follow-ups are always taken from code,
// unchanged. Every number/entity/style rule is enforced in code AFTER the
// model responds; a failed validator discards the model text and the code's
// own answer is used.
//
// Flags: runs only when ASSISTANT_LLM=on AND LLM_PHRASING=on.

import { LLM_CONFIG, CATEGORY_NAMES } from "../config.js";

export const INTENTS_FOR_PHRASING = [
  "district_status",
  "list_units",
  "unit_counts",
  "rank_districts",
  "compare_districts",
  "trend_state",
  "trend_district",
  "explain_status",
  "improvement_arithmetic",
  "explain_term",
];

export function isPhrasingEnabled(llm) {
  const c = llm?.cfg || LLM_CONFIG;
  return !!(c.enabled && c.phrasing);
}

// --- Mandatory sentence matchers (per intent) -----------------------------
// Each entry: { intent, find(answer) -> {body, mandatory} }.
// `find` returns the body (rewordable) and the mandatory sentences (appended
// verbatim by code). If a matcher does not apply, it returns the whole answer
// as body with empty mandatory.

const CAUSES_TAIL =
  "These figures describe the extraction pattern. The data cannot show the causes (for example crops, geology or rainfall variation).";

const ILLUSTRATION_TAIL =
  "This is an illustration of the arithmetic, not a plan or a forecast.";

function splitBySuffix(answer, suffix) {
  if (!suffix) return { body: answer, mandatory: "" };
  const idx = answer.lastIndexOf(suffix);
  if (idx === -1) return { body: answer, mandatory: "" };
  return {
    body: answer.slice(0, idx).trimEnd(),
    mandatory: answer.slice(idx),
  };
}

// Pull out any "premise note" prefix the explain_status handler prepends:
// "<Name> district is <cat> at <pct> stage; these talukas are <cat>: ..."
function extractPremiseNote(answer) {
  const m =
    /^(.+? district is .+? stage; (?:these talukas are .+?: .+?\. |no taluka in .+? is .+? in .+?\. ))\s*/s.exec(
      answer,
    );
  if (!m) return { premise: "", rest: answer };
  return { premise: m[1], rest: answer.slice(m[0].length) };
}

export function splitAnswer(intent, result, { pendingNote = null } = {}) {
  let answer = result?.answer || "";
  let mandatoryParts = [];

  if (pendingNote) {
    // pendingNote is appended by index.js step 13; treat as mandatory.
    mandatoryParts.push(pendingNote);
    const idx = answer.lastIndexOf(pendingNote);
    if (idx !== -1) answer = answer.slice(0, idx).trimEnd();
  }

  if (intent === "explain_status") {
    const { premise, rest } = extractPremiseNote(answer);
    if (premise) mandatoryParts.unshift(premise);
    // taluka_note: " The subject is the taluka X, inside Y district."
    const talukaNoteMatch =
      /(\sThe subject is the taluka .+?, inside .+? district\.)/.exec(rest);
    let body = rest;
    if (talukaNoteMatch) {
      mandatoryParts.push(talukaNoteMatch[1].trim());
      body = body.replace(talukaNoteMatch[1], " ");
    }
    const cut = splitBySuffix(body, CAUSES_TAIL);
    body = cut.body;
    if (cut.mandatory) mandatoryParts.push(cut.mandatory);
    return { body: body.trim(), mandatory: mandatoryParts.filter(Boolean) };
  }

  if (intent === "improvement_arithmetic") {
    const talukaNote =
      " Taluka-level stage, recharge, and extraction are not available, so the arithmetic cannot be computed for the taluka.";
    let body = answer;
    if (body.includes(talukaNote.trim())) {
      mandatoryParts.push(talukaNote.trim());
      body = body.replace(talukaNote, " ");
    }
    const cut = splitBySuffix(body, ILLUSTRATION_TAIL);
    body = cut.body;
    if (cut.mandatory) mandatoryParts.push(cut.mandatory);
    return { body: body.trim(), mandatory: mandatoryParts.filter(Boolean) };
  }

  if (intent === "compare_districts") {
    const noteMatch =
      /(\sNote: .+? had no district data in .+? and was not included\.)/.exec(
        answer,
      );
    let body = answer;
    if (noteMatch) {
      mandatoryParts.push(noteMatch[1].trim());
      body = body.replace(noteMatch[1], " ");
    }
    return { body: body.trim(), mandatory: mandatoryParts.filter(Boolean) };
  }

  if (intent === "trend_state" || intent === "trend_district") {
    // "(unverified)" suffixes are verification notes — mandatory.
    const parts = answer.split(/(\s?\(unverified\))/);
    let body = "";
    for (const p of parts) {
      if (p === " (unverified)" || p === "(unverified)") {
        mandatoryParts.push("(unverified)");
      } else {
        body += p;
      }
    }
    return { body: body.trim(), mandatory: mandatoryParts.filter(Boolean) };
  }

  // district_status, list_units, unit_counts, rank_districts, explain_term:
  // no mandatory sentence inside the answer (warnings live in the warnings
  // array, which is never touched).
  return { body: answer.trim(), mandatory: mandatoryParts.filter(Boolean) };
}

// --- Prompt ---------------------------------------------------------------

function maxWordsFor(templateBodyWordCount) {
  const configured = Number(LLM_CONFIG.maxWords) || 0;
  if (configured > 0) return configured;
  return Math.max(12, Math.round(templateBodyWordCount * 1.6));
}

export function buildPhrasingPrompt({ language, question, facts, body }) {
  const wordCount = body.split(/\s+/).filter(Boolean).length;
  const maxWords = maxWordsFor(wordCount);
  const system = `Reword the answer for a farmer or student in the given language. Use ONLY the facts provided. Do not add, change or compute any number. Do not add reasons, advice or predictions. Keep category names in English and keep GWRA-YYYY labels exactly. Use digits, not number words. No markdown. At most ${maxWords} words. Output JSON {"answer": "..."}.`;
  const factsList = (facts || []).map((f) => ({
    label: f.label,
    display: f.display,
  }));
  const user = `LANGUAGE: ${language}\nQUESTION: ${String(question || "").slice(0, 500)}\nFACTS:\n${JSON.stringify(factsList)}\nTEMPLATE BODY:\n${body}\n\nOutput JSON {"answer": "..."} only.`;
  return { system, user };
}

// --- Validators -----------------------------------------------------------

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
function devanagariToAscii(s) {
  return s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

// Extract numeric values from text. Handles Indian grouping (12,34,567),
// plain thousands (1,234,567), percentages, trailing zeros, decimals, and
// negative sign. Returns an array of numbers (as JS numbers).
function extractNumbers(text) {
  const s = devanagariToAscii(text).replace(/[٠-٩]/g, (d) =>
    String("٠١٢٣٤٥٦٧٨٩".indexOf(d)),
  );
  const out = [];
  // Indian grouping: 1,23,456 or 12,34,567(.89) ; also plain 1,234,567.
  const re = /(?<![\w.])-?\d[\d,]*(?:\.\d+)?%?/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    let tok = m[0];
    const isPct = tok.endsWith("%");
    tok = tok.replace(/%$/, "").replace(/,/g, "");
    const n = Number(tok);
    if (Number.isFinite(n)) out.push({ value: n, raw: m[0], isPct });
  }
  return out;
}

// Allow years inside GWRA-YYYY (and bare YYYY) as always-valid numbers.
function isYearToken(raw) {
  return /^gwra-\d{4}$/i.test(raw) || /^(19|20)\d{2}$/.test(raw);
}

function collectAllowedNumbers({ facts, body, question }) {
  const allowed = new Set();
  const addAll = (text) => {
    for (const n of extractNumbers(text || "")) {
      allowed.add(Math.round(n.value * 1e6) / 1e6);
    }
  };
  for (const f of facts || []) {
    addAll(String(f.display ?? ""));
    addAll(String(f.value ?? ""));
  }
  addAll(body || "");
  addAll(question || "");
  return allowed;
}

function numericCheck(modelText, { facts, body, question }) {
  const allowed = collectAllowedNumbers({ facts, body, question });
  const modelNums = extractNumbers(modelText);
  for (const n of modelNums) {
    const v = Math.round(n.value * 1e6) / 1e6;
    if (isYearToken(n.raw.replace(/%$/, ""))) continue;
    if (!allowed.has(v)) {
      return { ok: false, outcome: "numeric_check_failed" };
    }
  }
  return { ok: true };
}

const NUMBER_WORDS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
  "hundred",
  "thousand",
  "lakh",
  "lakhs",
  "crore",
  "crores",
  "million",
  "billion",
];

function numberWordsCheck(modelText, { body }) {
  const modelLower = modelText.toLowerCase();
  const bodyLower = (body || "").toLowerCase();
  for (const w of NUMBER_WORDS) {
    const re = new RegExp(`\\b${w}\\b`, "i");
    if (re.test(modelLower) && !re.test(bodyLower)) {
      return { ok: false, outcome: "number_words_failed" };
    }
  }
  return { ok: true };
}

function entityCheck(modelText, { db, facts, body, question, context }) {
  const haystack = `${body || ""} ${question || ""} ${(facts || [])
    .map((f) => `${f.label ?? ""} ${f.display ?? ""}`)
    .join(" ")} ${context || ""}`.toLowerCase();
  // Check district/taluka names present in model text are allowed.
  const names = db
    .prepare("SELECT name FROM assessment_unit")
    .all()
    .map((r) => r.name);
  for (const name of names) {
    const re = new RegExp(
      `\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      "i",
    );
    if (re.test(modelText) && !haystack.includes(name.toLowerCase())) {
      return { ok: false, outcome: "entity_check_failed" };
    }
  }
  // Category words in model text must occur in facts or body.
  for (const cat of CATEGORY_NAMES) {
    const re = new RegExp(
      `\\b${cat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      "i",
    );
    if (re.test(modelText) && !haystack.includes(cat.toLowerCase())) {
      return { ok: false, outcome: "entity_check_failed" };
    }
  }
  return { ok: true };
}

const CAUSAL_RE =
  /\b(because of|due to|caused by|as a result of|owing to|reason for|reason is|thanks to)\b/i;

function causalCheck(modelText, { intent }) {
  if (intent !== "explain_status") return { ok: true };
  if (CAUSAL_RE.test(modelText)) {
    return { ok: false, outcome: "causal_check_failed" };
  }
  return { ok: true };
}

function styleCheck(modelText, { body, language }) {
  const wordCount = modelText.split(/\s+/).filter(Boolean).length;
  const bodyWords = (body || "").split(/\s+/).filter(Boolean).length;
  if (wordCount > Math.max(12, Math.round(bodyWords * 1.6))) {
    return { ok: false, outcome: "style_check_failed" };
  }
  if (
    /https?:\/\//i.test(modelText) ||
    /\b[\w.+-]+@[\w-]+\.[\w.]+\b/.test(modelText)
  ) {
    return { ok: false, outcome: "style_check_failed" };
  }
  if (/```/.test(modelText) || /^#{1,6}\s/m.test(modelText)) {
    return { ok: false, outcome: "style_check_failed" };
  }
  if (
    (language === "hi" || language === "mr") &&
    !/[\u0900-\u097F]/.test(modelText)
  ) {
    return { ok: false, outcome: "style_check_failed" };
  }
  return { ok: true };
}

export function validatePhrasing(modelText, ctx) {
  if (typeof modelText !== "string" || modelText.trim() === "") {
    return { ok: false, outcome: "invalid_json" };
  }
  for (const check of [
    numericCheck,
    numberWordsCheck,
    entityCheck,
    causalCheck,
    styleCheck,
  ]) {
    const r = check(modelText, ctx);
    if (!r.ok) return r;
  }
  return { ok: true };
}

// --- Main entry -----------------------------------------------------------

export async function reword(
  { intent, language, question, facts, body, mandatory, db, context },
  llm,
) {
  if (!llm) return { ok: false, outcome: "disabled" };
  const prompt = buildPhrasingPrompt({ language, question, facts, body });
  const res = await llm.generateJson("phrasing", {
    system: prompt.system,
    user: prompt.user,
    maxTokens: 512,
    language,
    cacheInput: prompt.user,
  });
  if (!res.ok) {
    return {
      ok: false,
      outcome: res.outcome,
      provider: res.provider,
      ms: res.ms,
    };
  }
  const modelText = res.json?.answer;
  const v = validatePhrasing(modelText, {
    intent,
    language,
    facts,
    body,
    question,
    db,
    context,
  });
  if (!v.ok) {
    return {
      ok: false,
      outcome: v.outcome,
      provider: res.provider,
      ms: res.ms,
    };
  }
  const finalAnswer = mandatory.length
    ? `${modelText.trim()} ${mandatory.join(" ")}`
    : modelText.trim();
  return {
    ok: true,
    answer: finalAnswer,
    provider: res.provider,
    outcome: "accepted",
    ms: res.ms,
  };
}
