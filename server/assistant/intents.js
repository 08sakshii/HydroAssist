import { SLOT_RULES } from "./config.js";

export const INTENTS = [
  "district_status",
  "list_units",
  "unit_lookup",
  "unit_timeline",
  "unit_counts",
  "compare_districts",
  "trend_state",
  "trend_district",
  "rank_districts",
  "data_sources",
  "help",
  "general_options",
  "explain_term",
  "explain_status",
  "improvement_arithmetic",
  "unknown",
  "refuse",
];

const FOLLOWUP_STARTERS = /^(and|what about|how about|also|same|then|in|for)\b/;

export function hasReferenceWord(lower) {
  return (
    /\b(those|these|them|it|that|same|there|so many)\b/.test(lower) ||
    /\b(ye|yeh|wo|woh|wahi|wohi|same|inka|unka)\b/.test(lower)
  );
}

// Strip recognised entities, then measure content words.
export function isElliptical(lower, ents) {
  let s = lower;
  for (const c of ents.categories)
    s = s.replace(new RegExp(`\\b${c}\\b`, "gi"), "");
  for (const y of ents.years.resolved)
    s = s.replace(new RegExp(y.replace("GWRA-", ""), "g"), "");
  for (const a of ents.years.ambiguous) s = s.replace(a, "");
  for (const n of ents.names) s = s.replace(new RegExp(n.token, "gi"), "");
  s = s.replace(
    /\b(gwra|year|in|for|and|what|about|the|of|status|taluka|talukas|district|districts|category|critical|over-exploited|semi-critical|safe|saline|stage|list|show|tell|me)\b/gi,
    "",
  );
  const words = s
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1);
  const startsFollowUp = FOLLOWUP_STARTERS.test(lower.trim());
  return { elliptical: words.length <= 3 || startsFollowUp, remaining: words };
}

export function isFollowUp(lower, ents) {
  if (hasReferenceWord(lower)) return true;
  return isElliptical(lower, ents).elliptical;
}

// The router. Returns { intent, slots, followUp }.
export function routeIntent(lower, ents, ctx) {
  const followUp = isFollowUp(lower, ents);

  // --- intent selection (rules order matters) ---
  let intent = "unknown";

  if (/\bwhy\b/.test(lower)) intent = "explain_status";
  else if (
    /\bwhat can be done|how to improve|improve|reduce extraction\b/.test(lower)
  )
    intent = "improvement_arithmetic";
  else if (/\b(data source|data sources|sources|where.*data)\b/.test(lower))
    intent = "data_sources";
  else if (/\b(general options|what.*options|alternatives)\b/.test(lower))
    intent = "general_options";
  else if (
    /\b(help|hello|hi|namaste|namaskar)\b/.test(lower) &&
    lower.length < 30
  )
    intent = "help";
  else if (/\b(compare|vs\.?|versus)\b/.test(lower))
    intent = "compare_districts";
  else if (
    /\b(highest stage|top districts|rank|ranking|worst districts)\b/.test(lower)
  )
    intent = "rank_districts";
  else if (
    /\b(trend|over the years|history of|change over)\b/.test(lower) &&
    !/\bwhy\b/.test(lower)
  ) {
    intent = ents.names.length > 0 ? "trend_district" : "trend_state";
  } else if (/\b(how many|count|total units|number of units)\b/.test(lower))
    intent = "unit_counts";
  else if (/\b(timeline|category over years|history of)\b/.test(lower))
    intent = "unit_timeline";
  else if (ents.names.length > 0 && ents.categories.length > 0)
    intent = "list_units";
  else if (ents.categories.length > 0) intent = "list_units";
  else if (ents.names.length > 0) {
    const isTaluka = ents.names.some((n) =>
      n.rows.some((r) => r.unit_level === "taluka"),
    );
    const isDistrict = ents.names.some((n) =>
      n.rows.some((r) => r.unit_level === "district"),
    );
    if (isTaluka && !isDistrict) intent = "unit_lookup";
    else if (isDistrict) intent = "district_status";
    else intent = "unit_lookup";
  } else if (/\bexplain\b|\bwhat is\b|\bmeaning of\b/.test(lower))
    intent = "explain_term";

  return { intent, followUp };
}

// Extract the raw slots from the entities. Returns a partial slots object.
export function extractSlots(lower, ents) {
  const slots = {};

  if (ents.years.resolved.length > 0) slots.year = ents.years.resolved[0];
  if (ents.years.ambiguous.length > 0)
    slots.yearAmbiguous = ents.years.ambiguous[0];

  if (ents.categories.length > 0) slots.category = ents.categories[0];

  const districts = ents.names
    .filter((n) => n.rows.some((r) => r.unit_level === "district"))
    .map((n) => n.rows.find((r) => r.unit_level === "district"));
  const talukas = ents.names
    .filter((n) => n.rows.some((r) => r.unit_level === "taluka"))
    .map((n) => n.rows.find((r) => r.unit_level === "taluka"));

  if (districts.length === 1) {
    slots.district = districts[0].unit_key;
    slots.subject = districts[0].unit_key;
  }
  if (districts.length >= 2) slots.districts = districts.map((d) => d.unit_key);
  if (talukas.length === 1) {
    slots.unit = talukas[0].unit_key;
    if (!slots.subject) slots.subject = talukas[0].unit_key;
  }

  const topNMatch = /\btop\s+(\d+)\b/.exec(lower);
  if (topNMatch) slots.topN = Number(topNMatch[1]);

  const termMatch =
    /\b(explain|what is|what does|meaning of)\s+(.+?)(?:\?|$)/.exec(lower);
  if (termMatch) slots.term = termMatch[2].trim();

  return slots;
}

// Validate a structured selection from a clarification button.
// Returns a partial slots object, or null if the selection is invalid.
export function applySelection(selection, db) {
  if (!selection || typeof selection !== "object") return null;
  const { kind, id, unitKey, year, intent, decision } = selection;

  if (kind === "district" && typeof id === "string") {
    const row = db
      .prepare(
        "SELECT unit_key FROM assessment_unit WHERE unit_level='district' AND unit_key=?",
      )
      .get(id);
    if (row) return { district: row.unit_key };
  }
  if (kind === "unit" && typeof unitKey === "string") {
    const row = db
      .prepare(
        "SELECT unit_key FROM assessment_unit WHERE unit_level='taluka' AND unit_key=?",
      )
      .get(unitKey);
    if (row) return { unit: row.unit_key };
  }
  if (
    kind === "year" &&
    typeof year === "string" &&
    /^(GWRA-)?\d{4}$/.test(year)
  ) {
    const y = year.startsWith("GWRA-") ? year : `GWRA-${year}`;
    return { year: y };
  }
  if (
    kind === "intent" &&
    typeof intent === "string" &&
    INTENTS.includes(intent)
  ) {
    return { intent };
  }
  if (kind === "context" && (decision === "continue" || decision === "reset")) {
    return { contextDecision: decision };
  }
  return null;
}

export function validateSlots(intent, slots) {
  const rule = SLOT_RULES[intent] || SLOT_RULES.unknown;
  const missing = rule.required.filter(
    (k) => slots[k] === undefined || slots[k] === null,
  );
  return { missing, rule };
}
