// Reviewed-notes gate. A note is usable only when it is explicitly reviewed
// (boolean true) AND every required field is a non-empty string AND no field
// contains placeholder text. Unreviewed or invalid entries are skipped (with a
// startup log), never crash.

const REQUIRED = [
  "id",
  "topic",
  "text",
  "source_title",
  "source_url",
  "source_date",
];

const PLACEHOLDER_RE = /(replace with exact page title|TO_VERIFY)/i;

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

export function isUsableNote(n) {
  if (!n || typeof n !== "object") return false;
  if (n.reviewed !== true) return false; // strict boolean, "false" string fails
  for (const k of REQUIRED) {
    if (!isNonEmptyString(n[k])) return false;
  }
  if (
    PLACEHOLDER_RE.test(n.source_title) ||
    PLACEHOLDER_RE.test(n.source_date)
  ) {
    return false;
  }
  return true;
}

// Filter a notes array. Returns { usable, skipped } and logs skipped ids once.
export function filterReviewedNotes(notes, { log = true } = {}) {
  const arr = Array.isArray(notes) ? notes : [];
  const usable = [];
  const skipped = [];
  for (const n of arr) {
    if (isUsableNote(n)) usable.push(n);
    else skipped.push(n && n.id ? String(n.id) : "(no id)");
  }
  if (log && skipped.length > 0) {
    console.warn(
      `[knowledge] ${skipped.length} note(s) skipped (unreviewed or missing/placeholder source fields): ${skipped.join(", ")}`,
    );
  }
  return { usable, skipped };
}
