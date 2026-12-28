// Robust JSON extraction for LLM responses.
// 1) JSON.parse the whole text
// 2) else take the text between the first "{" and the last "}"
// 3) else invalid_json
// Only plain JSON objects are accepted (not arrays, not null).

export function extractJson(text) {
  if (typeof text !== "string" || text.trim() === "") {
    return { ok: false, outcome: "invalid_json" };
  }
  const trimmed = text.trim();
  const isPlainObject = (v) =>
    v !== null && typeof v === "object" && !Array.isArray(v);

  try {
    const parsed = JSON.parse(trimmed);
    if (isPlainObject(parsed)) return { ok: true, json: parsed };
    return { ok: false, outcome: "invalid_json" };
  } catch {
    // fall through to brace scan
  }
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) {
    return { ok: false, outcome: "invalid_json" };
  }
  const slice = trimmed.slice(first, last + 1);
  try {
    const parsed = JSON.parse(slice);
    if (isPlainObject(parsed)) return { ok: true, json: parsed };
  } catch {
    // fall through
  }
  return { ok: false, outcome: "invalid_json" };
}
