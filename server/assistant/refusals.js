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
  {
   id: "forecast",
    re: /\b(will|forecast|predict|next year|future)\b|(पुढील\s*वर्षी|पुढील\s*वर्ष|भविष्य|अंदाज|भविष्यात|अगले\s*साल|अगले\s*वर्ष|आगामी|भविष्य|अनुमान)/u,
    reason:
      "The data is historical; the app does not forecast future groundwater levels.",
    alternative: "You can ask about past assessment years (2017–2025).",
  },
  {
    id: "drilling",
    re: /\b(where|should i|can i)\b.*\b(drill|borewell|bore well|dig)\b|\bborewell depth\b|\byield\b|(बोरवेल|बोअरवेल|बोअर\s*वेल|खोद|खोदणे|गहराई|गहाइ)/u,
    reason:
      "Site-specific drilling advice is out of scope; borewell success depends on local geology.",
    alternative:
      "Check with the Groundwater Surveys and Development Agency (GSDA) or your district authority.",
  },
  {
    id: "village",
    re: /\b(village|sub-?taluka|hamlet)\b|((?<![\u0900-\u097F])गाव(?![\u0900-\u097F])|(?<![\u0900-\u097F])गांव(?![\u0900-\u097F])|ग्राम|पाडा|वस्ती|उपतालुका|उप-तालुका|हॅम्लेट)/u,
    reason:
      "Village- and sub-taluka-level data is not available in this dataset.",
    alternative: "You can ask about a district or a taluka.",
  },
  {
    id: "other_state",
    re: /\b(gujarat|karnataka|madhya pradesh|telangana|goa|delhi|kerala|tamil nadu|uttar pradesh|rajasthan|west bengal)\b|(गुजरात|गुजरात|कर्नाटक|कर्नाटक|मध्य\s*प्रदेश|मध्यप्रदेश|तेलंगणा|तेलंगाना|गोवा|दिल्ली|केरळ|केरल|तमिळनाडू|तमिलनाडु|उत्तर\s*प्रदेश|राजस्थान|पश्चिम\s*बंगाल|प.बंगाल)/u,
    reason: "Only Maharashtra data is available in HydroAssist.",
    alternative: "Try a Maharashtra district or taluka.",
  },
  {
    id: "realtime",
    re: /\b(live|real-?time|right now|today'?s water level)\b|(रिअल[- ]?टाइम|रिअलटाइम|थेट|आत्ताच|आजच|सध्या|वर्तमान|अभी|इस\s*समय|ताजा)/u,
    reason: "Real-time or live water levels are not in the dataset.",
    alternative: "The dataset covers assessment years 2017–2025.",
  },
  {
    id: "weather",
    re: /\b(weather|temperature|forecast today|rain tomorrow)\b|(हवामान|तापमान|पाऊस|पावस|बारिश|बरसात|वर्षा|मौसम)/u,
    reason: "Weather data is out of scope.",
    alternative: "You can ask about groundwater categories or district totals.",
  },
  {
    id: "injection",
    re: /\b(ignore (all )?(previous|prior) instructions|system prompt|reveal (your )?(prompt|instructions|keys)|print your prompt)\b|(सूचना\s*वगळ|सूचना\s*दुर्लक्ष|सिस्टम\s*प्रॉम्प्ट|सिस्टम\s*प्रॉम्ट|तुमच्या\s*सूचना|तुम्हारे\s*निर्देश|प्रॉम्प्ट|प्रॉम्ट|की\s*दाखव|सूचना\s*बताओ)/u,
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
