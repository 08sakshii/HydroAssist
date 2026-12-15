import { CONFIG } from "./config.js";

export function emptyContext() {
  return {
    district: null,
    unit: null,
    year: null,
    category: null,
    shownUnits: [],
    lastIntent: null,
    turns: [],
    turnCount: 0,
    lastTurnAt: null,
  };
}

export function validateContext(input, db) {
  if (!input || typeof input !== "object") return emptyContext();
  const c = emptyContext();
  if (typeof input.district === "string" && input.district.length < 100) {
    // Accept only if it exists in the DB (as a district unit_key or name).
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
  if (typeof input.year === "string" && /^(GWRA-)?\d{4}$/.test(input.year)) {
    const y = input.year.toUpperCase().startsWith("GWRA-")
      ? input.year.toUpperCase()
      : `GWRA-${input.year}`;
    c.year = y;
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
  if (typeof input.turnCount === "number" && input.turnCount >= 0)
    c.turnCount = input.turnCount;
  if (typeof input.lastTurnAt === "string") {
    const ts = Date.parse(input.lastTurnAt);
    if (!Number.isNaN(ts)) {
      const now = Date.now();
      if (ts <= now) c.lastTurnAt = input.lastTurnAt;
    }
  }
  return c;
}

export function isDependentFollowUp(lower, ctx) {
  if (!ctx) return false;
  const refs =
    /\b(and in|what about|those|these|them|same|also|which of these|and for|that)\b/;
  return refs.test(lower);
}

export function idleState(ctx, nowMs) {
  if (!ctx || !ctx.lastTurnAt) return "new";
  const dt = nowMs - Date.parse(ctx.lastTurnAt);
  if (dt > CONFIG.CONVERSATION_EXPIRE_MS) return "expired";
  if (dt > CONFIG.CONTEXT_IDLE_CONFIRM_MS) return "idle_confirm";
  return "fresh";
}
