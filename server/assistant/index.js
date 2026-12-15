import { CONFIG, SUPPORTED_LANGUAGES } from "./config.js";
import { normalizeQuestion, normalizeYearToken } from "./normalize.js";
import {
  extractCategories,
  extractYearTokens,
  resolveDistrictOrTaluka,
} from "./entities.js";
import { detectRefusal } from "./refusals.js";
import {
  emptyContext,
  validateContext,
  isDependentFollowUp,
  idleState,
} from "./context.js";
import {
  handleDistrictStatus,
  handleListUnits,
  handleUnitLookup,
  handleUnitTimeline,
  handleUnitCounts,
  handleExplainTerm,
  handleImprovementArithmetic,
} from "./handlers.js";

export async function ask(input, deps) {
  const { db, now = () => Date.now(), templates, glossary } = deps;
  const language = SUPPORTED_LANGUAGES.includes(input.language)
    ? input.language
    : "en";
  const nowMs = now();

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

  // 1. Refusals first (never hit the DB)
  const refusal = detectRefusal(lower);
  if (refusal) {
    return buildResponse({
      intent: "refuse",
      slots: {},
      language,
      answer: refusal.reason,
      facts: [],
      sources: [],
      warnings: [],
      refused: true,
      clarification: null,
      followUps: [],
      context: emptyContext(),
    });
  }

  // 2. Validate incoming context
  let ctx = validateContext(input.context, db);

  // 3. Idle / expiry logic
  const idle = idleState(ctx, nowMs);
  if (idle === "expired") ctx = emptyContext();

  // 4. Extract entities
  const categories = extractCategories(lower);
  const years = extractYearTokens(lower);
  const names = resolveDistrictOrTaluka(lower, db);

  // 5. Resolve year
  const yearExplicit = years.resolved[0] || null;
  const yearAmbiguous = years.ambiguous[0] || null;
  const year =
    yearExplicit || ctx.year || normalizeYearToken(input.uiYear) || null;

  // 6. Idle-confirm for dependent follow-ups
  if (idle === "idle_confirm" && isDependentFollowUp(lower, ctx)) {
    return buildResponse({
      intent: "clarify",
      slots: {},
      language,
      answer: `Earlier we looked at ${ctx.district || ctx.unit || "a topic"}. Do you want to continue with that context or start a new question?`,
      facts: [],
      sources: [],
      warnings: [],
      refused: false,
      clarification: {
        type: "confirm_context",
        summary: `Earlier we looked at ${ctx.district || ctx.unit || "a topic"}.`,
        options: ["continue", "new"],
        pendingQuestion: question,
      },
      followUps: [],
      context: ctx,
    });
  }

  // 7. Ambiguous year (e.g. 2024-25)
  if (yearAmbiguous && !yearExplicit) {
    const y0 = yearAmbiguous.split("-")[0].trim();
    const a = `GWRA-${y0}`;
    const b = `GWRA-${Number(y0) + 1}`;
    return buildResponse({
      intent: "clarify",
      slots: {},
      language,
      answer: `"${yearAmbiguous}" could mean ${a} or ${b}. Which one?`,
      facts: [],
      sources: [],
      warnings: [],
      refused: false,
      clarification: { type: "year", options: [a, b] },
      followUps: [],
      context: ctx,
    });
  }

  // 8. Ambiguous name (same name in multiple districts, or district == taluka name)
  if (names.some((n) => n.ambiguous || n.rows.length > 1)) {
    const all = names.flatMap((n) => n.rows);
    const labels = [...new Set(all.map((r) => `${r.name} (${r.unit_level})`))];
    return buildResponse({
      intent: "clarify",
      slots: {},
      language,
      answer: `"${names[0].token}" could refer to: ${labels.join(", ")}. Which one did you mean?`,
      facts: [],
      sources: [],
      warnings: [],
      refused: false,
      clarification: { type: "entity", options: labels },
      followUps: [],
      context: ctx,
    });
  }

  // 9. Pick intent
  const intent = pickIntent(lower, { categories, years, names });

  // 10. Resolve the default year if none was given
  const defaultYear = resolveDefaultYear(db, intent);
  const effectiveYear = year || defaultYear;
  const warnings = [];
  if (!yearExplicit && effectiveYear) warnings.push("default_year_used");

  // 11. Resolve the primary entity
  const districtRow =
    names.find((n) => n.rows[0]?.unit_level === "district")?.rows[0] || null;
  const unitRow =
    names.find((n) => n.rows[0]?.unit_level === "taluka")?.rows[0] || null;
  const districtKey = districtRow?.unit_key || ctx.district || null;
  const unitKey = unitRow?.unit_key || ctx.unit || null;

  // 12. Dispatch
  let result;
  switch (intent) {
    case "district_status":
      result = districtKey
        ? handleDistrictStatus({
            db,
            districtKey,
            year: effectiveYear,
            language,
          })
        : {
            answer: "Which district would you like the status for?",
            facts: [],
            sources: [],
            slots: {},
          };
      break;
    case "list_units": {
      const category = categories[0] || "Over-Exploited";
      result = handleListUnits({
        db,
        districtKey,
        category,
        year: effectiveYear,
        language,
      });
      break;
    }
    case "unit_lookup":
      result = unitKey
        ? handleUnitLookup({ db, unitKey, year: effectiveYear, language })
        : {
            answer: "Which taluka would you like me to look up?",
            facts: [],
            sources: [],
            slots: {},
          };
      break;
    case "unit_timeline":
      result = unitKey
        ? handleUnitTimeline({ db, unitKey, language })
        : {
            answer: "Which taluka would you like the timeline for?",
            facts: [],
            sources: [],
            slots: {},
          };
      break;
    case "unit_counts":
      result = handleUnitCounts({ db, year: effectiveYear, language });
      break;
    case "explain_term": {
      const term = extractTerm(lower) || "Stage of Extraction";
      result = handleExplainTerm({ db, term, language, glossary });
      break;
    }
    case "improvement_arithmetic":
      result = districtKey
        ? handleImprovementArithmetic({
            db,
            districtKey,
            year: effectiveYear,
            language,
          })
        : {
            answer: "Which district would you like improvement arithmetic for?",
            facts: [],
            sources: [],
            slots: {},
          };
      break;
    default:
      result = {
        answer:
          "I did not understand that question. Try: 'Which talukas are over-exploited?', 'What is the status of Pune?', 'How many units in 2024?', or 'Explain stage of extraction'.",
        facts: [],
        sources: [],
        slots: {},
        followUps: [
          "Which talukas are over-exploited?",
          "What is the status of Pune?",
          "How many units in 2024?",
          "Explain stage of extraction",
        ],
      };
  }

  // 13. Language warning for hi/mr
  if (language !== "en") warnings.push("machine_translated");

  // 14. Update context
  const newCtx = {
    ...ctx,
    district: districtKey || ctx.district,
    unit: unitKey || ctx.unit,
    year: effectiveYear || ctx.year,
    category: categories[0] || ctx.category,
    shownUnits: result.slots?.shownUnits || ctx.shownUnits,
    lastIntent: intent,
    turns: [
      ...ctx.turns,
      { question, intent, slots: result.slots || {} },
    ].slice(-CONFIG.MAX_TURNS_KEPT),
    turnCount: (ctx.turnCount || 0) + 1,
    lastTurnAt: new Date(nowMs).toISOString(),
  };
  if (newCtx.turnCount > CONFIG.MAX_MESSAGES_PER_CHAT) {
    return buildResponse({
      intent: "chat_full",
      slots: {},
      language,
      answer:
        "This chat has reached its message limit. Please start a new chat.",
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
    slots: result.slots || {},
    language,
    answer: result.answer,
    facts: result.facts || [],
    table: result.table || null,
    sources: result.sources || [],
    warnings: [...new Set(warnings)],
    refused: false,
    clarification: null,
    followUps: result.followUps || [],
    context: newCtx,
  });
}

function pickIntent(lower, ents) {
  if (/\bwhy\b/.test(lower)) return "explain_status";
  if (
    /\bwhat can be done|how to improve|improve|reduce extraction\b/.test(lower)
  )
    return "improvement_arithmetic";
  if (/\b(data source|sources)\b/.test(lower)) return "data_sources";
  if (/\b(help|hello|hi|namaste)\b/.test(lower) && lower.length < 25)
    return "help";
  if (/\b(compare|vs\.?|versus)\b/.test(lower)) return "compare_districts";
  if (
    /\b(trend|over the years|history|change)\b/.test(lower) &&
    !/\bwhy\b/.test(lower)
  )
    return "trend_state";
  if (/\b(how many|count|total units|number of units)\b/.test(lower))
    return "unit_counts";
  if (/\b(timeline|category over years|history of)\b/.test(lower))
    return "unit_timeline";
  if (ents.names.length > 0 && ents.categories.length > 0) return "list_units";
  if (ents.categories.length > 0) return "list_units";

  // Distinguish district vs taluka for status/lookup questions.
  if (ents.names.length > 0) {
    const isTaluka = ents.names.some((n) =>
      n.rows.some((r) => r.unit_level === "taluka"),
    );
    const isDistrict = ents.names.some((n) =>
      n.rows.some((r) => r.unit_level === "district"),
    );
    if (isTaluka && !isDistrict) return "unit_lookup";
    if (isDistrict) return "district_status";
    // If ambiguous (district + taluka), fall back to clarify via the earlier check.
    return "unit_lookup";
  }

  if (/\bexplain\b|\bwhat is\b|\bmeaning of\b/.test(lower))
    return "explain_term";
  return "unknown";
}

function resolveDefaultYear(db, intent) {
  const districtIntent = [
    "district_status",
    "compare_districts",
    "trend_state",
    "improvement_arithmetic",
    "explain_status",
  ].includes(intent);
  if (districtIntent) {
    const row = db
      .prepare(
        "SELECT year_label FROM assessment_year WHERE district_verified=1 ORDER BY year_label DESC LIMIT 1",
      )
      .get();
    return row ? row.year_label : null;
  }
  // Taluka-level intents: use the latest year with taluka data.
  const row = db
    .prepare(
      "SELECT year_label FROM assessment_year WHERE has_taluka=1 ORDER BY year_label DESC LIMIT 1",
    )
    .get();
  return row ? row.year_label : null;
}

function extractTerm(lower) {
  const terms = [
    "stage of extraction",
    "extractable resource",
    "natural discharges",
    "recharge",
    "over-exploited",
    "critical",
    "semi-critical",
    "safe",
    "saline",
  ];
  for (const t of terms) {
    if (lower.includes(t))
      return t
        .split(" ")
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join(" ");
  }
  return null;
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
    followUps: obj.followUps || [],
    context: obj.context || emptyContext(),
  };
}
