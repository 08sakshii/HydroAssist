import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dirname, "..", "data", "hydroassist.db");

let db;

export function getDb() {
  if (!db) {
    db = new DatabaseSync(DB_PATH, { readOnly: true });
    db.exec("PRAGMA foreign_keys = ON");
  }
  return db;
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}
