// Provider adapters. One interface:
//   generateJson({ system, user, maxTokens }, { fetch, now, config }) ->
//     { ok: true, json, provider, ms, usage? } | { ok: false, outcome }
//   outcome in: timeout | rate_limited | server_error | blocked |
//               invalid_json | no_key | disabled
//
// Gemini: REST generateContent, API key in x-goog-api-key HEADER (never URL),
//         temperature 0, responseMimeType application/json.
// Groq:   OpenAI-compatible chat/completions, Bearer key, temperature 0,
//         response_format json_object.
// Never logs keys, headers or provider bodies.

import { LLM_CONFIG } from "../config.js";
import { extractJson } from "./parse.js";

function classifyHttp(status) {
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server_error";
  if (status === 400 || status === 401 || status === 403) return "blocked";
  return "server_error";
}

async function readBody(res) {
  try {
    return await res.text();
  } catch {
    return "";
  }
}

async function withTimeout(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { ...init, signal: controller.signal });
    return { res };
  } catch (e) {
    const aborted = e && (e.name === "AbortError" || e.code === "ABORT_ERR");
    return { error: aborted ? "timeout" : "server_error" };
  } finally {
    clearTimeout(timer);
  }
}

export async function geminiGenerateJson(
  { system, user, maxTokens = 1024 },
  { fetch: fetchImpl, now = () => Date.now(), config = LLM_CONFIG } = {},
) {
  const { apiKey, model } = config.gemini || {};
  if (!apiKey || !model) return { ok: false, outcome: "no_key" };
  const doFetch = fetchImpl || globalThis.fetch;
  const started = now();
  const url = `${config.geminiBaseUrl}/models/${encodeURIComponent(model)}:generateContent`;
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      maxOutputTokens: maxTokens,
    },
  };
  const { res, error } = await withTimeout(
    doFetch,
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
    },
    config.timeoutMs,
  );
  if (error) return { ok: false, outcome: error };
  if (!res.ok) return { ok: false, outcome: classifyHttp(res.status) };

  let data;
  try {
    data = JSON.parse(await readBody(res));
  } catch {
    return { ok: false, outcome: "invalid_json" };
  }
  const blockReason =
    data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason;
  if (blockReason && blockReason !== "STOP") {
    return { ok: false, outcome: "blocked" };
  }
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) {
    return { ok: false, outcome: "blocked" };
  }
  const text = parts
    .filter((p) => p && !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("");
  const parsed = extractJson(text);
  const ms = now() - started;
  if (!parsed.ok) return { ok: false, outcome: parsed.outcome };
  const usage = data?.usageMetadata
    ? {
        inputTokens: data.usageMetadata.promptTokenCount,
        outputTokens: data.usageMetadata.candidatesTokenCount,
      }
    : undefined;
  return { ok: true, json: parsed.json, provider: "gemini", ms, usage };
}

export async function groqGenerateJson(
  { system, user, maxTokens = 1024 },
  { fetch: fetchImpl, now = () => Date.now(), config = LLM_CONFIG } = {},
) {
  const { apiKey, model } = config.groq || {};
  if (!apiKey || !model) return { ok: false, outcome: "no_key" };
  const doFetch = fetchImpl || globalThis.fetch;
  const started = now();
  const url = `${config.groqBaseUrl}/chat/completions`;
  const body = {
    model,
    temperature: 0,
    max_tokens: maxTokens,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };
  const { res, error } = await withTimeout(
    doFetch,
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    },
    config.timeoutMs,
  );
  if (error) return { ok: false, outcome: error };
  if (!res.ok) return { ok: false, outcome: classifyHttp(res.status) };

  let data;
  try {
    data = JSON.parse(await readBody(res));
  } catch {
    return { ok: false, outcome: "invalid_json" };
  }
  const choice = data?.choices?.[0];
  if (!choice) return { ok: false, outcome: "blocked" };
  const text = choice?.message?.content;
  const parsed = extractJson(text);
  const ms = now() - started;
  if (!parsed.ok) return { ok: false, outcome: parsed.outcome };
  const usage = data?.usage
    ? {
        inputTokens: data.usage.prompt_tokens,
        outputTokens: data.usage.completion_tokens,
      }
    : undefined;
  return { ok: true, json: parsed.json, provider: "groq", ms, usage };
}

export const ADAPTERS = {
  gemini: geminiGenerateJson,
  groq: groqGenerateJson,
};
