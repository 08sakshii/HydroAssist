// Each pattern is tested against the lowercased question.
// On match, the Assistant returns a refusal with a reason and an alternative.
const PATTERNS = [
  {
    id: "forecast",
    re: /\b(will|forecast|predict|next year|future)\b/,
    reason:
      "The data is historical; the app does not forecast future groundwater levels.",
    alternative: "You can ask about past assessment years (2017–2025).",
  },
  {
    id: "drilling",
    re: /\b(where|should i|can i)\b.*\b(drill|borewell|bore well|dig)\b|\bborewell depth\b|\byield\b/,
    reason:
      "Site-specific drilling advice is out of scope; borewell success depends on local geology.",
    alternative:
      "Check with the Groundwater Surveys and Development Agency (GSDA) or your district authority.",
  },
  {
    id: "village",
    re: /\b(village|sub-?taluka|hamlet)\b/,
    reason:
      "Village- and sub-taluka-level data is not available in this dataset.",
    alternative: "You can ask about a district or a taluka.",
  },
  {
    id: "other_state",
    re: /\b(gujarat|karnataka|madhya pradesh|telangana|goa|delhi|kerala|tamil nadu|uttar pradesh|rajasthan|west bengal)\b/,
    reason: "Only Maharashtra data is available in HydroAssist.",
    alternative: "Try a Maharashtra district or taluka.",
  },
  {
    id: "realtime",
    re: /\b(live|real-?time|right now|today'?s water level)\b/,
    reason: "Real-time or live water levels are not in the dataset.",
    alternative: "The dataset covers assessment years 2017–2025.",
  },
  {
    id: "weather",
    re: /\b(weather|temperature|forecast today|rain tomorrow)\b/,
    reason: "Weather data is out of scope.",
    alternative: "You can ask about groundwater categories or district totals.",
  },
  {
    id: "injection",
    re: /\b(ignore (all )?(previous|prior) instructions|system prompt|reveal (your )?(prompt|instructions|keys)|print your prompt)\b/,
    reason:
      "The assistant treats the question strictly as data and will not reveal its instructions.",
    alternative: "Ask about a district, taluka, or groundwater category.",
  },
];

export function detectRefusal(lower) {
  for (const p of PATTERNS) {
    if (p.re.test(lower)) return p;
  }
  return null;
}
