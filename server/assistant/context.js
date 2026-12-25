import { CONFIG, MAX_CLARIFY_ATTEMPTS } from "./config.js";

export function emptyContext() {
  return {
    district: null,
    unit: null,
    year: null,
    category: null,
    districts: [],
    shownUnits: [],
    lastIntent: null,
    turns: [],
    turnCount: 0,
    lastTurnAt: null,
    clarifyAttempts: 0,
  };
}

export function validateContext(input, db) {
  if (!input || typeof input !== "object") return emptyContext();
  const c = emptyContext();

  if (typeof input.district === "string" && input.district.length < 100) {
    const row = db
      .prepare(
        "SELECT unit_key FROM assessment_unit WHERE unit_level='district' AND (unit_key=? OR lower(name)=lower(?))",
      )
      .get(input.district, input.district);
    if (row) c.district = row.unit_key;
  }

  if (typeof input.unit === "string" && input.unit.length < 200) {
    const row = db
      .prepare("SELECT unit_key FROM assessment_unit WHERE unit_key=?")
      .get(input.unit);
    if (row) c.unit = row.unit_key;
  }

  if (typeof input.year === "string" && /^(GWRA-)?\d{4}$/i.test(input.year)) {
    const y = input.year.toUpperCase().startsWith("GWRA-")
      ? input.year.toUpperCase()
      : `GWRA-${input.year}`;
    c.year = y;
  }

  if (typeof input.category === "string" && input.category.length < 30) {
    c.category = input.category;
  }

  if (Array.isArray(input.districts)) {
    c.districts = input.districts
      .slice(0, 3)
      .filter((d) => typeof d === "string");
  }

  if (Array.isArray(input.shownUnits)) {
    c.shownUnits = input.shownUnits
      .slice(0, CONFIG.SHOWN_UNITS_CAP)
      .filter((u) => typeof u === "string");
  }

  if (Array.isArray(input.turns)) {
    c.turns = input.turns.slice(-CONFIG.MAX_TURNS_KEPT).map((t) => ({
      question: String(t.question || "").slice(0, 500),
      intent: String(t.intent || ""),
      slots: t.slots || {},
    }));
  }

  if (typeof input.turnCount === "number" && input.turnCount >= 0) {
    c.turnCount = input.turnCount;
  }

  if (typeof input.lastTurnAt === "string") {
    const ts = Date.parse(input.lastTurnAt);
    if (!Number.isNaN(ts) && ts <= Date.now()) c.lastTurnAt = input.lastTurnAt;
  }

  if (
    typeof input.clarifyAttempts === "number" &&
    input.clarifyAttempts >= 0 &&
    input.clarifyAttempts <= MAX_CLARIFY_ATTEMPTS
  ) {
    c.clarifyAttempts = input.clarifyAttempts;
  }

  // Preserve lastIntent so year-only follow-ups (e.g. "and in 2022")
  // can repeat the previous intent.
  if (typeof input.lastIntent === "string" && input.lastIntent.length < 50) {
    c.lastIntent = input.lastIntent;
  }

  return c;
}

export function isDependentFollowUp(lower, ctx) {
  if (!ctx) return false;
  return /\b(and in|and for|what about|how about|those|these|them|same|also|which of these|that|there)\b/.test(
    lower,
  );
}

export function idleState(ctx, nowMs) {
  if (!ctx || !ctx.lastTurnAt) return "new";
  const dt = nowMs - Date.parse(ctx.lastTurnAt);
  if (dt > CONFIG.CONVERSATION_EXPIRE_MS) return "expired";
  if (dt > CONFIG.CONTEXT_IDLE_CONFIRM_MS) return "idle_confirm";
  return "fresh";
}