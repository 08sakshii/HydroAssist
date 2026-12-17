import {
  CONFIG,
  SUPPORTED_LANGUAGES,
  SLOT_RULES,
  MAX_CLARIFY_ATTEMPTS,
} from "./config.js";
import { normalizeQuestion, normalizeYearToken } from "./normalize.js";
import {
  extractCategories,
  extractYearTokens,
  resolveDistrictOrTaluka,
} from "./entities.js";
import { detectRefusal } from "./refusals.js";
import { emptyContext, validateContext, idleState } from "./context.js";
import {
  routeIntent,
  extractSlots,
  applySelection,
  validateSlots,
  INTENTS,
} from "./intents.js";
import { readFileSync } from "node:fs";
import { makeT } from "./i18n.js";
import {
  handleDistrictStatus,
  handleListUnits,
  handleUnitLookup,
  handleUnitTimeline,
  handleUnitCounts,
  handleExplainTerm,
  handleImprovementArithmetic,
  handleExplainStatus,
} from "./handlers.js";

const NOTES = JSON.parse(
  readFileSync(new URL("./notes.json", import.meta.url), "utf-8"),
);

// Handler table. Every intent in INTENTS must have an entry (see integrity test).
export const HANDLERS = {
  district_status: (ctx) =>
    import("./handlers.js").then((m) => m.handleDistrictStatus(ctx)),
  list_units: (ctx) =>
    import("./handlers.js").then((m) => m.handleListUnits(ctx)),
  unit_lookup: (ctx) =>
    import("./handlers.js").then((m) => m.handleUnitLookup(ctx)),
  unit_timeline: (ctx) =>
    import("./handlers.js").then((m) => m.handleUnitTimeline(ctx)),
  unit_counts: (ctx) =>
    import("./handlers.js").then((m) => m.handleUnitCounts(ctx)),
  compare_districts: (ctx) =>
    import("./handlers.js").then((m) => m.handleCompareDistricts(ctx)),
  trend_state: (ctx) =>
    import("./handlers.js").then((m) => m.handleTrendState(ctx)),
  trend_district: (ctx) =>
    import("./handlers.js").then((m) => m.handleTrendDistrict(ctx)),
  rank_districts: (ctx) =>
    import("./handlers.js").then((m) => m.handleRankDistricts(ctx)),
  data_sources: (ctx) =>
    import("./handlers.js").then((m) => m.handleDataSources(ctx)),
  help: (ctx) => import("./handlers.js").then((m) => m.handleHelp(ctx)),
  general_options: (ctx) =>
    import("./handlers.js").then((m) => m.handleGeneralOptions(ctx)),
  explain_term: (ctx) =>
    import("./handlers.js").then((m) => m.handleExplainTerm(ctx)),
  explain_status: (ctx) =>
    import("./handlers.js").then((m) => m.handleExplainStatus(ctx)),
  improvement_arithmetic: (ctx) =>
    import("./handlers.js").then((m) => m.handleImprovementArithmetic(ctx)),
  unknown: (ctx) => import("./handlers.js").then((m) => m.handleUnknown(ctx)),
  refuse: (ctx) => Promise.resolve(ctx.refusal),
};

export async function ask(input, deps) {
  const { db, now = () => Date.now(), templates, glossary } = deps;
  const language = SUPPORTED_LANGUAGES.includes(input.language)
    ? input.language
    : "en";
  const nowMs = now();
  const { t } = makeT(templates);

  const norm = normalizeQuestion(input.question);
  if (norm.error) {
    return buildResponse({
      intent: "invalid",
      slots: {},
      language,
      answer: norm.error,
      facts: [],
      sources: [],
      warnings: [],
      refused: false,
      clarification: null,
      followUps: [],
      context: emptyContext(),
    });
  }
  const { lower, question } = norm;

  // 1. Refusals first
  const refusal = detectRefusal(lower);
  if (refusal) {
    return buildResponse({
      intent: "refuse",
      slots: {},
      language,
      answer: t(language, `refusal.${refusal.id}`),
      facts: [],
      sources: [],
      warnings: [],
      refused: true,
      clarification: null,
      followUps: [],
      context: emptyContext(),
    });
  }

  // 2. Context
  let ctx = validateContext(input.context, db);
  const idle = idleState(ctx, nowMs);
  if (idle === "expired") ctx = emptyContext();

  // 3. Entities
  const categories = extractCategories(lower);
  const years = extractYearTokens(lower);
  const names = resolveDistrictOrTaluka(lower, db);
  const ents = { categories, years, names };

  // 4. Idle-confirm
  if (
    idle === "idle_confirm" &&
    names.length === 0 &&
    categories.length === 0
  ) {
    const { isFollowUp } = await import("./intents.js");
    if (isFollowUp(lower, ents)) {
      const subject = ctx.district || ctx.unit || "a topic";
      const confirmText = t(language, "clarify.context_confirm", { subject });
      return buildResponse({
        intent: "clarify",
        slots: {},
        language,
        answer: confirmText,
        facts: [],
        sources: [],
        warnings: [],
        refused: false,
        clarification: {
          type: "confirm_context",
          question: confirmText,
          options: [
            {
              label: t(language, "clarify.context_continue"),
              value: { kind: "context", decision: "continue" },
            },
            {
              label: t(language, "clarify.context_reset"),
              value: { kind: "context", decision: "reset" },
            },
          ],
        },
        followUps: [],
        context: ctx,
        pendingQuestion: question,
      });
    }
  }

  // 5. Ambiguous year (2024-25 etc.)
  if (years.ambiguous.length > 0 && years.resolved.length === 0) {
    const y0 = years.ambiguous[0].split("-")[0].trim();
    const a = `GWRA-${y0}`;
    const b = `GWRA-${Number(y0) + 1}`;
    const text = t(language, "clarify.year_ambiguous", {
      token: years.ambiguous[0],
      a,
      b,
    });
    return buildResponse({
      intent: "clarify",
      slots: {},
      language,
      answer: text,
      facts: [],
      sources: [],
      warnings: [],
      refused: false,
      clarification: {
        type: "choose",
        question: text,
        options: [
          { label: a, value: { kind: "year", year: a } },
          { label: b, value: { kind: "year", year: b } },
        ],
      },
      followUps: [],
      context: ctx,
    });
  }

  // 6. Ambiguous name (Akola, etc.)
  if (names.some((n) => n.ambiguous || n.rows.length > 1)) {
    const all = names.flatMap((n) => n.rows);
    const options = all.map((r) => ({
      label: `${r.name} (${r.unit_level})`,
      value:
        r.unit_level === "district"
          ? { kind: "district", id: r.unit_key }
          : { kind: "unit", unitKey: r.unit_key },
    }));
    if (ctx.clarifyAttempts >= MAX_CLARIFY_ATTEMPTS) {
      return buildResponse({
        intent: "unknown",
        slots: {},
        language,
        answer: t(language, "clarify.akola_loop"),
        facts: [],
        sources: [],
        warnings: [],
        refused: false,
        clarification: null,
        followUps: [
          "Akola district status",
          "Akola taluka category",
          "Pune district stage",
        ],
        context: { ...ctx, clarifyAttempts: 0 },
      });
    }
    const text = t(language, "clarify.name_ambiguous", {
      token: names[0].token,
      options: options.map((o) => o.label).join(", "),
    });
    return buildResponse({
      intent: "clarify",
      slots: {},
      language,
      answer: text,
      facts: [],
      sources: [],
      warnings: [],
      refused: false,
      clarification: {
        type: "choose",
        question: text,
        options,
      },
      followUps: [],
      context: { ...ctx, clarifyAttempts: (ctx.clarifyAttempts || 0) + 1 },
      pendingQuestion: question,
    });
  }

  // 7. Structured selection from a previous clarification
  let selectionSlots = null;
  if (input.selection) {
    selectionSlots = applySelection(input.selection, db);
    if (selectionSlots === null) {
      selectionSlots = {};
    }
  }
  if (selectionSlots?.contextDecision === "reset") ctx = emptyContext();

  // 8. Route
  const routed = routeIntent(lower, ents, ctx);
  let intent = routed.intent;
  const followUp = routed.followUp;

  const yearOnly =
    years.resolved.length > 0 && names.length === 0 && categories.length === 0;
  if (yearOnly && followUp && ctx.lastIntent && ctx.lastIntent !== "unknown") {
    intent = ctx.lastIntent;
  }

  // 9. Slots
  const slots = extractSlots(lower, ents);
  if (selectionSlots) Object.assign(slots, selectionSlots);

  if (followUp && selectionSlots?.contextDecision !== "reset") {
    if (!slots.district && ctx.district) slots.district = ctx.district;
    if (!slots.unit && ctx.unit) slots.unit = ctx.unit;
    if (!slots.category && ctx.category) slots.category = ctx.category;
    if (!slots.year && ctx.year) slots.year = ctx.year;
  }

  // 10. Year precedence
  let year = slots.year || null;
  let yearSource = year ? "explicit" : null;
  if (!year && followUp && ctx.year) {
    year = ctx.year;
    yearSource = "context";
  }
  if (!year && input.uiYear) {
    const y = normalizeYearToken(input.uiYear);
    if (y) {
      year = y;
      yearSource = "uiYear";
    }
  }
  if (!year) {
    year = resolveDefaultYear(db, intent);
    yearSource = "default";
  }

  // 11. Required slots check
  const { missing } = validateSlots(intent, { ...slots, year });
  if (missing.length > 0) {
    const text = t(language, "clarify.need_more", {
      missing: missing.join(", "),
    });
    return buildResponse({
      intent: "clarify",
      slots: {},
      language,
      answer: text,
      facts: [],
      sources: [],
      warnings: [],
      refused: false,
      clarification: {
        type: "choose",
        question: text,
        options: [
          {
            label: t(language, "clarify.start_over"),
            value: { kind: "context", decision: "reset" },
          },
        ],
      },
      followUps: [],
      context: ctx,
      pendingQuestion: question,
    });
  }

  // 12. Interpretation string
  const interpretationParts = [];
  if (intent === "list_units") {
    if (slots.category) interpretationParts.push(`${slots.category} talukas`);
    if (slots.district)
      interpretationParts.push(`in ${labelDistrict(db, slots.district)}`);
  } else if (
    intent === "district_status" ||
    intent === "trend_district" ||
    intent === "explain_status" ||
    intent === "improvement_arithmetic"
  ) {
    if (slots.district)
      interpretationParts.push(`${labelDistrict(db, slots.district)} district`);
  } else if (intent === "unit_lookup" || intent === "unit_timeline") {
    if (slots.unit)
      interpretationParts.push(`${labelUnit(db, slots.unit)} taluka`);
  }
  if (
    year &&
    (yearSource === "default" ||
      yearSource === "context" ||
      yearSource === "uiYear")
  ) {
    interpretationParts.push(year);
  }
  const interpretation = interpretationParts.length
    ? `I understood: ${interpretationParts.join(", ")}.`
    : null;

  // 13. Dispatch
  const handlerCtx = {
    db,
    districtKey: slots.district || null,
    districtKeys: slots.districts || null,
    unitKey: slots.unit || null,
    subject: slots.subject || null,
    category: slots.category || null,
    year,
    yearSource,
    topN: slots.topN || 5,
    term: slots.term || null,
    language,
    glossary,
    templates,
    t,
    ctx,
    lower,
    question,
    notes: NOTES,
  };
  const result = await (HANDLERS[intent] || HANDLERS.unknown)(handlerCtx);

  // 14. Warnings
  const warnings = new Set(result.warnings || []);
  if (!slots.year && year) warnings.add("default_year_used");
  if (year && yearSource === "default") {
    const newer = newerYearExists(db, intent, year);
    if (newer) warnings.add("newer_year_available");
  }
  if (year && isYearUnverified(db, intent, year)) {
    warnings.add(
      intent === "list_units" ||
        intent === "unit_lookup" ||
        intent === "unit_timeline" ||
        intent === "unit_counts"
        ? "year_not_source_checked"
        : "year_unverified_district",
    );
  }
  if (language !== "en") warnings.add("machine_translated");

  // 15. Update context
  const newCtx = {
    ...ctx,
    district: slots.district || (followUp ? ctx.district : null),
    unit: slots.unit || (followUp ? ctx.unit : null),
    year: year || ctx.year,
    category: slots.category || (followUp ? ctx.category : null),
    districts: slots.districts || ctx.districts,
    shownUnits: result.slots?.shownUnits || ctx.shownUnits,
    lastIntent: intent,
    turns: [
      ...ctx.turns,
      { question, intent, slots: result.slots || {} },
    ].slice(-CONFIG.MAX_TURNS_KEPT),
    turnCount: (ctx.turnCount || 0) + 1,
    lastTurnAt: new Date(nowMs).toISOString(),
    clarifyAttempts: 0,
  };
  if (newCtx.turnCount > CONFIG.MAX_MESSAGES_PER_CHAT) {
    return buildResponse({
      intent: "chat_full",
      slots: {},
      language,
      answer: t(language, "clarify.chat_full"),
      facts: [],
      sources: [],
      warnings: ["chat_full"],
      refused: false,
      clarification: null,
      followUps: [],
      context: emptyContext(),
    });
  }

  return buildResponse({
    intent,
    slots: {
      ...result.slots,
      district: slots.district,
      unit: slots.unit,
      year,
    },
    language,
    answer: result.answer,
    facts: result.facts || [],
    table: result.table || null,
    sources: result.sources || [],
    warnings: [...warnings],
    refused: false,
    clarification: null,
    followUps: result.followUps || [],
    interpretation,
    context: newCtx,
  });
}

function resolveDefaultYear(db, intent) {
  const policy = CONFIG.DEFAULT_YEAR_POLICY;
  const districtIntent = [
    "district_status",
    "compare_districts",
    "trend_state",
    "trend_district",
    "improvement_arithmetic",
    "explain_status",
    "rank_districts",
  ].includes(intent);
  if (districtIntent) {
    const column =
      policy === "latest_available" ? "has_district" : "district_verified";
    const row = db
      .prepare(
        `SELECT year_label FROM assessment_year WHERE ${column}=1 ORDER BY year_label DESC LIMIT 1`,
      )
      .get();
    return row ? row.year_label : null;
  }
  const column =
    policy === "latest_available" ? "has_taluka" : "taluka_verified";
  const row = db
    .prepare(
      `SELECT year_label FROM assessment_year WHERE ${column}=1 ORDER BY year_label DESC LIMIT 1`,
    )
    .get();
  return row ? row.year_label : null;
}

function newerYearExists(db, intent, year) {
  const districtIntent = [
    "district_status",
    "compare_districts",
    "trend_state",
    "trend_district",
    "improvement_arithmetic",
    "explain_status",
    "rank_districts",
  ].includes(intent);
  const column = districtIntent ? "has_district" : "has_taluka";
  const row = db
    .prepare(
      `SELECT year_label FROM assessment_year WHERE ${column}=1 AND year_label > ? ORDER BY year_label DESC LIMIT 1`,
    )
    .get(year);
  return row ? row.year_label : null;
}

function isYearUnverified(db, intent, year) {
  const districtIntent = [
    "district_status",
    "compare_districts",
    "trend_state",
    "trend_district",
    "improvement_arithmetic",
    "explain_status",
    "rank_districts",
  ].includes(intent);
  const column = districtIntent ? "district_verified" : "taluka_verified";
  const row = db
    .prepare(`SELECT ${column} AS v FROM assessment_year WHERE year_label = ?`)
    .get(year);
  return !row || !row.v;
}

function labelDistrict(db, key) {
  const r = db
    .prepare("SELECT name FROM assessment_unit WHERE unit_key = ?")
    .get(key);
  return r ? r.name : key;
}

function labelUnit(db, key) {
  const r = db
    .prepare("SELECT name FROM assessment_unit WHERE unit_key = ?")
    .get(key);
  return r ? r.name : key;
}

function buildResponse(obj) {
  return {
    answer: obj.answer || "",
    facts: obj.facts || [],
    table: obj.table || null,
    sources: obj.sources || [],
    warnings: obj.warnings || [],
    intent: obj.intent || "unknown",
    slots: obj.slots || {},
    language: obj.language || "en",
    answeredBy: obj.answeredBy || "rules",
    refused: !!obj.refused,
    clarification: obj.clarification || null,
    interpretation: obj.interpretation || null,
    followUps: obj.followUps || [],
    context: obj.context || emptyContext(),
  };
}
