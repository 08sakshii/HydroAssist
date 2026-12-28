import { test } from "node:test";
import assert from "node:assert/strict";
import { createLlm } from "../assistant/llm/client.js";
import { extractJson } from "../assistant/llm/parse.js";
import {
  geminiGenerateJson,
  groqGenerateJson,
} from "../assistant/llm/providers.js";
import { LLM_CONFIG } from "../assistant/config.js";

function makeClock(start = 1_700_000_000_000) {
  let t = start;
  return { now: () => t, advance: (ms) => (t += ms) };
}

function makeClient(fetchImpl, overrides = {}, clock = makeClock()) {
  const cfg = {
    ...LLM_CONFIG,
    enabled: true,
    understanding: true,
    phrasing: true,
    providers: ["gemini", "groq"],
    gemini: { apiKey: "G-KEY", model: "gemini-x" },
    groq: { apiKey: "Q-KEY", model: "groq-x" },
    timeoutMs: 500,
    dailyCap: 100,
    rpmCap: 100,
    cacheTtlMs: 3600_000,
    cacheMaxEntries: 200,
    breakerFailures: 3,
    breakerCooldownMs: 5 * 60_000,
    ...overrides,
  };
  const llm = createLlm({ fetch: fetchImpl, now: clock.now, config: cfg });
  return { llm, clock, cfg };
}

function jsonResponse(obj, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(obj),
  };
}
function rawResponse(text, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => text,
  };
}

// --- parse.js ---
test("extractJson: plain object, fenced object, rejects bad", () => {
  assert.equal(extractJson('{"a":1}').ok, true);
  assert.equal(extractJson('prefix {"a":1} suffix').ok, true);
  assert.equal(extractJson("no json here").outcome, "invalid_json");
  assert.equal(extractJson("").outcome, "invalid_json");
  assert.equal(extractJson("[1,2]").outcome, "invalid_json");
  assert.equal(extractJson("null").outcome, "invalid_json");
});

// --- Gemini request shape: key in header, not URL ---
test("gemini: key is in x-goog-api-key header, not in URL", async () => {
  let seenUrl = null;
  let seenInit = null;
  const fakeFetch = async (url, init) => {
    seenUrl = url;
    seenInit = init;
    return jsonResponse({
      candidates: [{ content: { parts: [{ text: '{"intent":"help"}' }] } }],
    });
  };
  const res = await geminiGenerateJson(
    { system: "s", user: "u" },
    {
      fetch: fakeFetch,
      now: () => 0,
      config: {
        ...LLM_CONFIG,
        timeoutMs: 500,
        gemini: { apiKey: "G-KEY", model: "gemini-x" },
      },
    },
  );
  assert.equal(res.ok, true);
  assert.equal(res.provider, "gemini");
  assert.ok(!seenUrl.includes("G-KEY"), "key must not be in URL");
  assert.equal(seenInit.headers["x-goog-api-key"], "G-KEY");
  assert.ok(seenUrl.includes(":generateContent"));
});

// --- Groq request shape: Bearer key ---
test("groq: Bearer key in Authorization, not in URL", async () => {
  let seenUrl = null;
  let seenInit = null;
  const fakeFetch = async (url, init) => {
    seenUrl = url;
    seenInit = init;
    return jsonResponse({
      choices: [{ message: { content: '{"intent":"help"}' } }],
    });
  };
  const res = await groqGenerateJson(
    { system: "s", user: "u" },
    {
      fetch: fakeFetch,
      now: () => 0,
      config: {
        ...LLM_CONFIG,
        timeoutMs: 500,
        groq: { apiKey: "Q-KEY", model: "groq-x" },
      },
    },
  );
  assert.equal(res.ok, true);
  assert.equal(res.provider, "groq");
  assert.ok(!seenUrl.includes("Q-KEY"));
  assert.equal(seenInit.headers.Authorization, "Bearer Q-KEY");
});

// --- Success through client, cache hit makes no fetch ---
test("client: success is cached; second identical call makes no fetch", async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls++;
    return jsonResponse({
      candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }],
    });
  };
  const { llm } = makeClient(fakeFetch);
  const r1 = await llm.generateJson("understanding", {
    system: "s",
    user: "u1",
    language: "en",
  });
  const r2 = await llm.generateJson("understanding", {
    system: "s",
    user: "u1",
    language: "en",
  });
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(calls, 1, "second call must be a cache hit");
  assert.equal(r2.cached, true);
});

// --- invalid JSON from gemini -> next provider ---
test("client: invalid JSON from gemini falls through to groq", async () => {
  const fakeFetch = async (url) => {
    if (url.includes("generativelanguage")) {
      return rawResponse("not json at all");
    }
    return jsonResponse({
      choices: [{ message: { content: '{"a":2}' } }],
    });
  };
  const { llm } = makeClient(fakeFetch);
  const r = await llm.generateJson("understanding", { system: "s", user: "u" });
  assert.equal(r.ok, true);
  assert.equal(r.provider, "groq");
});

// --- timeout -> retry once -> next provider ---
test("client: timeout retries once then falls through", async () => {
  let geminiCalls = 0;
  const fakeFetch = async (url) => {
    if (url.includes("generativelanguage")) {
      geminiCalls++;
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    }
    return jsonResponse({
      choices: [{ message: { content: '{"a":3}' } }],
    });
  };
  const { llm } = makeClient(fakeFetch);
  const r = await llm.generateJson("understanding", { system: "s", user: "u" });
  assert.equal(geminiCalls, 2, "gemini attempted twice (retry once)");
  assert.equal(r.ok, true);
  assert.equal(r.provider, "groq");
});

// --- 5xx -> retry once ---
test("client: 5xx retries once on same provider", async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls++;
    if (calls === 1) return rawResponse("err", 503);
    return jsonResponse({
      candidates: [{ content: { parts: [{ text: '{"a":4}' }] } }],
    });
  };
  const { llm } = makeClient(fakeFetch);
  const r = await llm.generateJson("understanding", { system: "s", user: "u" });
  assert.equal(r.ok, true);
  assert.equal(calls, 2);
});

// --- 429 goes straight to next provider ---
test("client: 429 goes straight to next provider", async () => {
  let geminiCalls = 0;
  const fakeFetch = async (url) => {
    if (url.includes("generativelanguage")) {
      geminiCalls++;
      return rawResponse("rate", 429);
    }
    return jsonResponse({
      choices: [{ message: { content: '{"a":5}' } }],
    });
  };
  const { llm } = makeClient(fakeFetch);
  const r = await llm.generateJson("understanding", { system: "s", user: "u" });
  assert.equal(geminiCalls, 1, "429 is not retried");
  assert.equal(r.ok, true);
  assert.equal(r.provider, "groq");
});

// --- breaker opens after 3 consecutive failures, closes after cooldown ---
test("client: breaker opens after 3 failures and closes after cooldown", async () => {
  const clock = makeClock();
  let geminiCalls = 0;
  const fakeFetch = async (url) => {
    if (url.includes("generativelanguage")) {
      geminiCalls++;
      return rawResponse("err", 500);
    }
    return jsonResponse({
      choices: [{ message: { content: '{"a":6}' } }],
    });
  };
  const { llm } = makeClient(fakeFetch, {}, clock);
  await llm.generateJson("understanding", { system: "s", user: "u1" });
  await llm.generateJson("understanding", { system: "s", user: "u2" });
  await llm.generateJson("understanding", { system: "s", user: "u3" });
  const statsOpen = llm.callStats();
  assert.equal(
    statsOpen.providers.find((p) => p.name === "gemini").circuit,
    "open",
  );
  const before = geminiCalls;
  const r = await llm.generateJson("understanding", {
    system: "s",
    user: "u4",
  });
  assert.equal(r.ok, true);
  assert.equal(geminiCalls, before, "gemini skipped while breaker open");
  clock.advance(5 * 60_000 + 1);
  const statsAfter = llm.callStats();
  assert.equal(
    statsAfter.providers.find((p) => p.name === "gemini").circuit,
    "closed",
  );
});

// --- daily cap ---
test("client: daily cap returns disabled", async () => {
  const fakeFetch = async () =>
    jsonResponse({
      candidates: [{ content: { parts: [{ text: '{"a":7}' }] } }],
    });
  const { llm } = makeClient(fakeFetch, { dailyCap: 2, rpmCap: 100 });
  await llm.generateJson("understanding", { system: "s", user: "u1" });
  await llm.generateJson("understanding", { system: "s", user: "u2" });
  const r = await llm.generateJson("understanding", {
    system: "s",
    user: "u3",
  });
  assert.equal(r.ok, false);
  assert.equal(r.outcome, "disabled");
});

// --- rpm cap ---
test("client: rpm cap returns disabled", async () => {
  const fakeFetch = async () =>
    jsonResponse({
      candidates: [{ content: { parts: [{ text: '{"a":8}' }] } }],
    });
  const { llm } = makeClient(fakeFetch, { rpmCap: 1, dailyCap: 100 });
  await llm.generateJson("understanding", { system: "s", user: "u1" });
  const r = await llm.generateJson("understanding", {
    system: "s",
    user: "u2",
  });
  assert.equal(r.ok, false);
  assert.equal(r.outcome, "disabled");
});

// --- keys absent -> no_key, zero fetch ---
test("client: no keys -> no_key and zero fetch calls", async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls++;
    return jsonResponse({});
  };
  const { llm } = makeClient(fakeFetch, {
    gemini: { apiKey: "", model: "" },
    groq: { apiKey: "", model: "" },
  });
  const r = await llm.generateJson("understanding", { system: "s", user: "u" });
  assert.equal(r.ok, false);
  assert.equal(r.outcome, "no_key");
  assert.equal(calls, 0);
});

// --- flag off -> disabled and ZERO fetch ---
test("client: enabled=false -> disabled, zero fetch", async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls++;
    return jsonResponse({});
  };
  const { llm } = makeClient(fakeFetch, { enabled: false });
  const r = await llm.generateJson("understanding", { system: "s", user: "u" });
  assert.equal(r.ok, false);
  assert.equal(r.outcome, "disabled");
  assert.equal(calls, 0);
});

// --- health stats never expose keys ---
test("callStats: never exposes keys", () => {
  const { llm } = makeClient(async () => jsonResponse({}));
  const s = JSON.stringify(llm.callStats());
  assert.ok(!s.includes("G-KEY"));
  assert.ok(!s.includes("Q-KEY"));
});
