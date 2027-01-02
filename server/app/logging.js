import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = join(__dirname, "..", "db", "app_schema.sql");

let appDb = null;

const LLM_COLUMNS = [
  { name: "llm_provider", type: "TEXT" },
  { name: "llm_outcome", type: "TEXT" },
  { name: "llm_ms", type: "INTEGER" },
];

function migrateLlmColumns(db) {
  const cols = db.prepare("PRAGMA table_info(query_log)").all();
  const have = new Set(cols.map((c) => c.name));
  for (const c of LLM_COLUMNS) {
    if (!have.has(c.name)) {
      db.exec(`ALTER TABLE query_log ADD COLUMN ${c.name} ${c.type}`);
    }
  }
}

export function openAppDb() {
  const path =
    process.env.APP_DB_PATH || join(__dirname, "..", "data", "app.db");
  const dir = dirname(path);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  appDb = new DatabaseSync(path);
  appDb.exec("PRAGMA foreign_keys = ON");
  appDb.exec(readFileSync(SCHEMA_PATH, "utf-8"));
  const authSchema = join(__dirname, "..", "db", "auth_schema.sql");
  if (existsSync(authSchema)) {
    appDb.exec(readFileSync(authSchema, "utf-8"));
  }
  migrateLlmColumns(appDb);
  pruneOld();
  return appDb;
}

export function getAppDb() {
  return appDb;
}

function pruneOld() {
  if (!appDb) return;
  const days = Number(process.env.LOG_RETENTION_DAYS || 90);
  const cutoff = new Date(Date.now() - days * 86400_000).toISOString();
  try {
    appDb.prepare("DELETE FROM query_log WHERE created_at < ?").run(cutoff);
  } catch (e) {
    console.warn("[logging] prune failed:", e.message);
  }
}

export function logQuery(entry) {
  if (!appDb) return;
  if (String(process.env.QUERY_LOG || "on").toLowerCase() === "off") return;
  try {
    appDb
      .prepare(
        `
      INSERT INTO query_log (created_at, conversation_id, turn_index, language,
        question, intent, params, answered_by, refused, clarified, latency_ms,
        llm_provider, llm_outcome, llm_ms)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `,
      )
      .run(
        new Date().toISOString(),
        entry.conversationId || null,
        entry.turnIndex ?? null,
        entry.language,
        entry.question.slice(0, 500),
        entry.intent,
        entry.params ? JSON.stringify(entry.params).slice(0, 1000) : null,
        entry.answeredBy,
        entry.refused ? 1 : 0,
        entry.clarified ? 1 : 0,
        entry.latencyMs ?? null,
        entry.llmProvider ?? null,
        entry.llmOutcome ?? null,
        entry.llmMs ?? null,
      );
  } catch (e) {
    console.warn("[logging] insert failed:", e.message);
  }
}

export function countLogs() {
  if (!appDb) return 0;
  return appDb.prepare("SELECT COUNT(*) AS n FROM query_log").get().n;
}
export function logAuthEvent(event, userId = null) {
  if (!appDb) return;
  try {
    appDb
      .prepare(
        "INSERT INTO auth_event (created_at, event, user_id) VALUES (?,?,?)",
      )
      .run(new Date().toISOString(), event, userId ?? null);
  } catch (e) {
    console.warn("[auth] event log failed:", e.message);
  }
}
