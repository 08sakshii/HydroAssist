// Usage: node scripts/create_admin.js
// Creates an admin or promotes an existing user. Password input is not echoed.
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { hashPassword, validatePassword } from "../app/authCrypto.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_DB =
  process.env.APP_DB_PATH || join(__dirname, "..", "data", "app.db");
const SCHEMA = join(__dirname, "..", "db", "app_schema.sql");
const AUTH_SCHEMA = join(__dirname, "..", "db", "auth_schema.sql");

if (!existsSync(APP_DB)) {
  console.error(
    "app.db not found. Run the backend once (node app/main.js) first.",
  );
  process.exit(1);
}
const db = new DatabaseSync(APP_DB);
db.exec("PRAGMA foreign_keys = ON");
if (existsSync(SCHEMA)) db.exec(readFileSync(SCHEMA, "utf-8"));
if (existsSync(AUTH_SCHEMA)) db.exec(readFileSync(AUTH_SCHEMA, "utf-8"));

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((r) => rl.question(q, r));

function askHidden(q) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    process.stdout.write(q);
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let input = "";
    const onData = (ch) => {
      if (ch === "\n" || ch === "\r" || ch === "\u0003") {
        if (stdin.isTTY) stdin.setRawMode(wasRaw);
        stdin.pause();
        stdin.removeListener("data", onData);
        process.stdout.write("\n");
        if (ch === "\u0003") process.exit(1);
        resolve(input);
      } else if (ch === "\u007f" || ch === "\b") {
        input = input.slice(0, -1);
      } else {
        input += ch;
      }
    };
    stdin.on("data", onData);
  });
}

(async () => {
  const email = (await ask("Admin email: ")).trim().toLowerCase();
  const existing = db
    .prepare("SELECT id, role FROM users WHERE email = ? COLLATE NOCASE")
    .get(email);
  if (existing) {
    if (existing.role === "admin") {
      console.log("That user is already an admin.");
      rl.close();
      return;
    }
    const confirm = (await ask(`Promote ${email} to admin? (y/N): `))
      .trim()
      .toLowerCase();
    if (confirm !== "y") {
      console.log("Aborted.");
      rl.close();
      return;
    }
    db.prepare(
      "UPDATE users SET role = 'admin', token_version = token_version + 1 WHERE id = ?",
    ).run(existing.id);
    db.prepare(
      "INSERT INTO auth_event (created_at, event, user_id) VALUES (?,?,?)",
    ).run(new Date().toISOString(), "role_changed", existing.id);
    console.log(
      `Promoted ${email} to admin. Existing sessions are invalidated.`,
    );
    rl.close();
    return;
  }
  const password = await askHidden("Admin password (not echoed): ");
  const err = validatePassword(password, email);
  if (err) {
    console.error(err);
    rl.close();
    process.exit(1);
  }
  const hash = await hashPassword(password);
  const info = db
    .prepare(
      "INSERT INTO users (email, display_name, password_hash, role, preferred_language, token_version, is_active, created_at) VALUES (?,?,?,?,?,?,?,?)",
    )
    .run(
      email,
      "Administrator",
      hash,
      "admin",
      "en",
      0,
      1,
      new Date().toISOString(),
    );
  const id = Number(info.lastInsertRowid);
  db.prepare(
    "INSERT INTO auth_event (created_at, event, user_id) VALUES (?,?,?)",
  ).run(new Date().toISOString(), "register", id);
  console.log(`Created admin ${email} (id ${id}).`);
  rl.close();
})();
