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

const FOLLOWUP_STARTERS =
  /^(and|what about|how about|also|same|then|in|for)\b|^(आणि|आणि\s|अन|अणि|और|फिर)\b/u;

// Devanagari trigger groups — combined with the English regexes below.
// Written so the English branch still matches exactly as before.
const HI_MR = {
  listUnits:
    /(कोणते\s*तालुके|कोणत्या\s*तालुक्यां|तालुक्यांची\s*यादी|तालुक्यांचे\s*नाव|कितने\s*तालुके|कौन\s*से\s*तालुके|कौनसे\s*तालुके|कितनी\s*तालुके|तालुके\s+किती|लक्ष\s*द्या|लक्ष\s*देणे|ध्यान\s*दें|ध्यान\s*द्या)/u,
  improve:
    /(काय\s*करावे|काय\s*करायचे|काय\s*करता\s*येईल|क्या\s*किया\s*जा\s*सकता|क्या\s*करें|क्या\s*करना\s*चाहिए|सुधारणा|सुधार|कसे\s*सुधारायचे|कैसे\s*सुधारें|कमी\s*कर|कमी\s*करावे|न्यूनीकरण)/u,
  compare:
    /(तुलना|तुलना\s*करा|तुलना\s*करें|तुलना\s*करून|तुलना\s*करके|तुळना|तुल्यता|फरक\s*सांगा|अंतर\s*बताइए)/u,
  why: /((?<![\u0900-\u097F])का(?![\u0900-\u097F])\??|क्यों\??|कारण|कारण\s*काय|कारण\s*क्या|क्यूँ|का\s*असे|ऐसा\s*क्यों|का\s*होते)/u,
  trend:
    /(कल|प्रवृत्ती|कल\s*काय|वर्षानुवर्षे|वर्षांमध्ये|बदल|वर्षों\s*में|रुझान)/u,
  counts:
    /(किती\s+(तालुके|युनिट|जिल्हे|जिल्हे)|कितने\s+(तालुके|यूनिट|जिले)|कितनी\s+(तालुके|यूनिट|जिले)|(तालुके|युनिट|जिल्हे)\s+किती|(तालुके|यूनिट|जिले)\s+कितने|संख्या|एकूण|कुल|मोजणी|गणना)/u,
  sources:
    /(डेटा\s*स्रोत|माहिती\s*स्रोत|स्रोत|डेटा\s*कुठून|डेटा\s*कहाँ\s*से|स्रोत\s*क्या)/u,
  help: /(मदत|सहाय्य|मदद|काय\s*करू\s*शकतोस|तुम्ही\s*काय\s*करू\s*शकता|आप\s*क्या\s*कर\s*सकते|सहायता)/u,
  options: /(पर्याय|पर्याय\s*काय|विकल्प|पर्याय\s*सांगा|विकल्प\s*बताइए)/u,
  trendOrExplain: /(ट्रेंड|प्रवाह|कल\s*काय)/u,
};

export function hasReferenceWord(lower) {
  return (
    /\b(those|these|them|it|that|same|there|so many)\b/.test(lower) ||
    /\b(ye|yeh|wo|woh|wahi|wohi|same|inka|unka)\b/.test(lower) ||
    /(ते|त्या|त्याच|त्याचा|त्याचे|त्याची|या|हा|ही|हे|तो|ती|तू|वही|वही|वो|वो|उसी|उसका|उसकी|उसके)/u.test(
      lower,
    )
  );
}

export function isElliptical(lower, ents) {
  let s = lower;
  for (const c of ents.categories)
    s = s.replace(new RegExp(`\\b${c}\\b`, "gi"), "");
  for (const y of ents.years.resolved)
    s = s.replace(new RegExp(y.replace("GWRA-", ""), "g"), "");
  for (const a of ents.years.ambiguous) s = s.replace(a, "");
  for (const n of ents.names) s = s.replace(new RegExp(n.token, "gi"), "");
  s = s.replace(
    /\b(gwra|year|in|for|and|what|about|the|of|status|taluka|talukas|district|districts|category|critical|over-exploited|semi-critical|safe|saline|stage|list|show|tell|me|need|attention)\b/gi,
    "",
  );
  // Strip Devanagari equivalents so elliptical detection works on Indic questions.
  s = s.replace(
    /(ग्वारा|वर्ष|मध्ये|साठी|आणि|काय|बद्दल|स्थिती|तालुका|तालुके|तालुक्यात|जिल्हा|जिल्हे|जिल्ह्यात|श्रेणी|क्रिटिकल|ओव्हर|सुरक्षित|स्टेज|यादी|दाखव|सांग|मला|लागेल|लक्ष|वर्षात|में|के\s*लिए|और|क्या|बारे|स्थिति|तालुक्यों|जिले|जिला|श्रेणी|गंभीर|सुरक्षित|स्टेज|सूची|दिखाएं|बताइए|मुझे|चाहिए|ध्यान)/gu,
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

// Is the question just a year (or "and/in/for + year")? No names, no categories.
export function isYearOnly(ents) {
  return (
    ents.years.resolved.length > 0 &&
    ents.names.length === 0 &&
    ents.categories.length === 0
  );
}

// Main router. `ctx` is the validated context (may be null/empty).
export function routeIntent(lower, ents, ctx) {
  const followUp = isFollowUp(lower, ents);

  // 1. Year-only follow-up → repeat previous intent, don't depend on starter words.
  if (
    isYearOnly(ents) &&
    ctx &&
    ctx.lastIntent &&
    ctx.lastIntent !== "unknown"
  ) {
    return { intent: ctx.lastIntent, followUp: true };
  }

  // 2. "need attention" / "which talukas in/of X" → list_units.
  if (
    /\b(need attention|needs attention|which talukas?|list talukas?|talukas? (?:in|of)|attention)\b/.test(
      lower,
    ) ||
    HI_MR.listUnits.test(lower)
  ) {
    return { intent: "list_units", followUp: false };
  }

  let intent = "unknown";

  if (/\bwhy\b/.test(lower) || HI_MR.why.test(lower)) intent = "explain_status";
  else if (
    /\bwhat can be done|how to improve|improve|reduce extraction\b/.test(
      lower,
    ) ||
    HI_MR.improve.test(lower)
  )
    intent = "improvement_arithmetic";
  else if (
    /\b(data source|data sources|sources|where.*data)\b/.test(lower) ||
    HI_MR.sources.test(lower)
  )
    intent = "data_sources";
  else if (
    /\b(general options|what.*options|alternatives)\b/.test(lower) ||
    HI_MR.options.test(lower)
  )
    intent = "general_options";
  else if (
    (/\b(help|hello|hi|namaste|namaskar)\b/.test(lower) && lower.length < 30) ||
    (HI_MR.help.test(lower) && lower.length < 40)
  )
    intent = "help";
  else if (
    /\b(compare|vs\.?|versus)\b/.test(lower) ||
    HI_MR.compare.test(lower)
  )
    intent = "compare_districts";
  else if (
    /\b(highest stage|top districts|rank|ranking|worst districts)\b/.test(lower)
  )
    intent = "rank_districts";
  else if (
    (/\b(trend|over the years|history of|change over)\b/.test(lower) ||
      HI_MR.trend.test(lower)) &&
    !(/\bwhy\b/.test(lower) || HI_MR.why.test(lower))
  ) {
    intent = ents.names.length > 0 ? "trend_district" : "trend_state";
  } else if (
    /\b(how many|count|total units|number of units)\b/.test(lower) ||
    HI_MR.counts.test(lower)
  )
    intent = "unit_counts";
  else if (/\b(timeline|category over years)\b/.test(lower))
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

// Extract slots. Returns a partial slots object.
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

  // Same token matching both a district and a taluka (e.g. "Nasik" →
  // Nashik district + Nashik taluka, or "Aurangabad") → user means the
  // district. Different tokens (e.g. "shirur … of pune") → the taluka is
  // the subject, the district is context.
  const tokenLevels = {};
  for (const n of ents.names) {
    const lv = (tokenLevels[n.token] ||= { district: false, taluka: false });
    if (n.rows.some((r) => r.unit_level === "district")) lv.district = true;
    if (n.rows.some((r) => r.unit_level === "taluka")) lv.taluka = true;
  }
  const sameTokenBoth = Object.values(tokenLevels).some(
    (lv) => lv.district && lv.taluka,
  );
  const wantsTalukaWord =
    /\btaluka\b|\btehsil\b|\btaluk\b/.test(lower) ||
    /(तालुका|तालुके|तालुक्यात|तालुक्यां|तालुक्याच्या|तालुके\b)/u.test(lower);

  if (talukas.length === 1 && districts.length === 1 && !sameTokenBoth) {
    slots.unit = talukas[0].unit_key;
    slots.subject = talukas[0].unit_key;
  } else {
    if (districts.length === 1) {
      slots.district = districts[0].unit_key;
      slots.subject = districts[0].unit_key;
    }
    if (districts.length >= 2)
      slots.districts = districts.map((d) => d.unit_key);
    if (talukas.length === 1) {
      const tToken = ents.names.find((n) =>
        n.rows.some(
          (r) =>
            r.unit_level === "taluka" && r.unit_key === talukas[0].unit_key,
        ),
      )?.token;
      const tLv = tToken ? tokenLevels[tToken] : null;
      if (!tLv || !tLv.district || wantsTalukaWord) {
        slots.unit = talukas[0].unit_key;
        if (!slots.subject) slots.subject = talukas[0].unit_key;
      }
    }
  }

  const topNMatch = /\btop\s+(\d+)\b/.exec(lower);
  if (topNMatch) slots.topN = Number(topNMatch[1]);

  const termMatch =
    /\b(explain|what is|what does|meaning of)\s+(.+?)(?:\?|$)/.exec(lower);
  if (termMatch) slots.term = termMatch[2].trim();

  return slots;
}

// Apply a structured selection from a clarification button.
export function applySelection(selection, db) {
  if (!selection || typeof selection !== "object") return null;
  const { kind, id, unitKey, year, intent, decision } = selection;

  if (kind === "district" && typeof id === "string") {
    const row = db
      .prepare(
        "SELECT unit_key FROM assessment_unit WHERE unit_level='district' AND unit_key=?",
      )
      .get(id);
    if (row) return { district: row.unit_key, subject: row.unit_key };
  }
  if (kind === "unit" && typeof unitKey === "string") {
    const row = db
      .prepare(
        "SELECT unit_key FROM assessment_unit WHERE unit_level='taluka' AND unit_key=?",
      )
      .get(unitKey);
    if (row) return { unit: row.unit_key, subject: row.unit_key };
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
