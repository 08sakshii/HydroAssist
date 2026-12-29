import { Router } from "express";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  getYears,
  getDistricts,
  getDistrictById,
  getStateSummary,
  getTalukas,
  getAreaOfFocus,
  getUnitCounts,
  getUnitTimeline,
} from "./services.js";
import { AppError } from "./errors.js";
import { getDb } from "./db.js";
import { logQuery } from "./logging.js";
import { checkRate } from "./rateLimit.js";
import { ask } from "../assistant/index.js";
import { createLlm } from "../assistant/llm/index.js";
import { LLM_CONFIG } from "../assistant/config.js";

const SERVER_STARTED_AT = new Date().toISOString();
const __dirname = dirname(fileURLToPath(import.meta.url));
const ASSISTANT_DIR = join(__dirname, "..", "assistant");
const glossary = JSON.parse(
  readFileSync(join(ASSISTANT_DIR, "glossary.json"), "utf-8"),
);
const notes = JSON.parse(
  readFileSync(join(ASSISTANT_DIR, "notes.json"), "utf-8"),
);
const templates = {
  en: JSON.parse(
    readFileSync(join(ASSISTANT_DIR, "templates", "en.json"), "utf-8"),
  ),
  hi: JSON.parse(
    readFileSync(join(ASSISTANT_DIR, "templates", "hi.json"), "utf-8"),
  ),
  mr: JSON.parse(
    readFileSync(join(ASSISTANT_DIR, "templates", "mr.json"), "utf-8"),
  ),
};

// One LLM client for the process (in-memory caps/cache/breaker).
const llm = createLlm();

// Dev-only per-request override (x-assistant-mode: rules | llm).
// Honoured only when ASSISTANT_ALLOW_MODE_OVERRIDE=true. The `llm` value
// additionally requires the master flag ASSISTANT_LLM=on (OFF stays safe).
function resolveModeOverride(req) {
  const raw = req.headers["x-assistant-mode"];
  if (!raw) return undefined;
  const mode = String(raw).toLowerCase();
  if (mode !== "rules" && mode !== "llm") return undefined;
  if (!LLM_CONFIG.allowModeOverride) {
    console.warn(
      "[routes] x-assistant-mode ignored: ASSISTANT_ALLOW_MODE_OVERRIDE=false",
    );
    return undefined;
  }
  if (mode === "llm" && !LLM_CONFIG.enabled) {
    console.warn(
      "[routes] x-assistant-mode=llm ignored: ASSISTANT_LLM=off (master flag)",
    );
    return undefined;
  }
  return mode;
}

const router = Router();

const yearSchema = z
  .string()
  .regex(/^(GWRA-)?\d{4}$/, "Year must be YYYY or GWRA-YYYY");

router.get("/health", (req, res) => {
  res.json({ status: "UP" });
});

router.get("/years", (req, res) => {
  res.json(getYears());
});

router.get("/districts", (req, res) => {
  const parsed = yearSchema.safeParse(req.query.year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getDistricts(parsed.data));
});

router.get("/districts/:id", (req, res) => {
  const parsed = yearSchema.safeParse(req.query.year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getDistrictById(req.params.id, parsed.data));
});

router.get("/state-summary", (req, res) => {
  const parsed = yearSchema.safeParse(req.query.year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getStateSummary(parsed.data));
});

router.get("/talukas", (req, res) => {
  const { district, year } = req.query;
  if (!district) throw new AppError(400, "Missing district parameter");
  const parsed = yearSchema.safeParse(year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getTalukas(district, parsed.data));
});

router.get("/area-of-focus", (req, res) => {
  const parsed = yearSchema.safeParse(req.query.year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getAreaOfFocus(parsed.data, req.query.include || ""));
});

router.get("/unit-counts", (req, res) => {
  if (req.query.year) {
    const parsed = yearSchema.safeParse(req.query.year);
    if (!parsed.success) throw new AppError(400, "Invalid year parameter");
    res.json(getUnitCounts(parsed.data));
  } else {
    res.json(getUnitCounts());
  }
});

router.get("/unit-timeline/:unitKey", (req, res) => {
  res.json(getUnitTimeline(req.params.unitKey));
});

// --- Assistant endpoints ---

router.get("/assistant/health", (req, res) => {
  res.json({
    llm: llm.callStats(),
    templates: { en: true, hi: false, mr: false },
    notesEntries: Array.isArray(notes) ? notes.length : 0,
    startedAt: SERVER_STARTED_AT,
  });
});

router.post("/assistant/ask", async (req, res, next) => {
  try {
    const ip = req.ip || req.connection?.remoteAddress || "unknown";
    if (!checkRate(ip)) {
      throw new AppError(429, "Rate limit exceeded. Try again shortly.");
    }
    const body = req.body || {};
    if (typeof body.question !== "string") {
      throw new AppError(400, "Missing question");
    }
    if (body.question.length > 500) {
      throw new AppError(400, "Question too long (max 500 characters)");
    }
    const language = ["en", "hi", "mr"].includes(body.language)
      ? body.language
      : "en";
    const modeOverride = resolveModeOverride(req);

    const start = Date.now();
    const result = await ask(
      {
        question: body.question,
        language,
        context: body.context,
        uiYear: body.uiYear,
        contextDecision: body.contextDecision,
        selection: body.selection,
      },
      { db: getDb(), templates, glossary, llm, modeOverride },
    );
    const latencyMs = Date.now() - start;

    try {
      const llmInfo = result.llm || null;
      logQuery({
        conversationId: body.conversationId,
        turnIndex: result.context?.turnCount ?? null,
        language,
        question: body.question,
        intent: result.intent,
        params: result.slots,
        answeredBy: result.answeredBy,
        refused: result.refused,
        clarified: !!result.clarification,
        latencyMs,
        llmProvider: llmInfo?.provider ?? null,
        llmOutcome: llmInfo?.outcome ?? null,
        llmMs: llmInfo?.ms ?? null,
      });
    } catch (e) {
      console.warn("[routes] logging failed:", e.message);
    }

    res.json(result);
  } catch (e) {
    next(e);
  }
});

export default router;
