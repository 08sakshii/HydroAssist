// LLM client: provider order, skip-no-key, timeout, retry-once on timeout/5xx,
// 429 -> next provider, per-provider circuit breaker (3 consecutive failures
// -> skip 5 min), per-minute and daily caps (in-memory), in-memory cache.
//
// generateJson(purpose, { system, user, maxTokens, language, cacheInput })
//   -> { ok: true, json, provider, ms, usage? }
//   | { ok: false, outcome }
//
// Never logs keys, headers or provider bodies.

import { createHash } from "node:crypto";
import { LLM_CONFIG } from "../config.js";
import { ADAPTERS } from "./providers.js";

export function createLlm(deps = {}) {
  const fetchImpl = deps.fetch || globalThis.fetch;
  const now = deps.now || (() => Date.now());
  const cfg = { ...LLM_CONFIG, ...(deps.config || {}) };

  const state = {
    callsToday: 0,
    dayKey: todayKey(now()),
    minuteWindow: [],
    providers: {},
    cache: new Map(), // key -> { at, value }
  };

  for (const name of cfg.providers) {
    state.providers[name] = {
      consecutiveFailures: 0,
      openUntil: 0,
      callsToday: 0,
    };
  }

  function todayKey(ms) {
    return new Date(ms).toISOString().slice(0, 10);
  }

  function rollDay() {
    const k = todayKey(now());
    if (k !== state.dayKey) {
      state.dayKey = k;
      state.callsToday = 0;
      for (const p of Object.values(state.providers)) p.callsToday = 0;
    }
  }

  function rollMinute() {
    const cutoff = now() - 60_000;
    state.minuteWindow = state.minuteWindow.filter((t) => t > cutoff);
  }

  function cacheKey(purpose, language, input) {
    return createHash("sha256")
      .update(`${purpose}\u0000${language || ""}\u0000${input || ""}`)
      .digest("hex");
  }

  function cacheGet(key) {
    const e = state.cache.get(key);
    if (!e) return null;
    if (now() - e.at > cfg.cacheTtlMs) {
      state.cache.delete(key);
      return null;
    }
    return e.value;
  }

  function cacheSet(key, value) {
    if (state.cache.size >= cfg.cacheMaxEntries) {
      const oldest = state.cache.keys().next().value;
      state.cache.delete(oldest);
    }
    state.cache.set(key, { at: now(), value });
  }

  function keyPresent(name) {
    if (name === "gemini") return !!(cfg.gemini.apiKey && cfg.gemini.model);
    if (name === "groq") return !!(cfg.groq.apiKey && cfg.groq.model);
    return false;
  }

  function isOpen(name) {
    const p = state.providers[name];
    if (!p) return false;
    if (p.openUntil && now() < p.openUntil) return true;
    if (p.openUntil && now() >= p.openUntil) {
      p.openUntil = 0;
      p.consecutiveFailures = 0;
    }
    return false;
  }

  function recordFailure(name) {
    const p = state.providers[name];
    if (!p) return;
    p.consecutiveFailures++;
    if (p.consecutiveFailures >= cfg.breakerFailures) {
      p.openUntil = now() + cfg.breakerCooldownMs;
    }
  }

  function recordSuccess(name) {
    const p = state.providers[name];
    if (!p) return;
    p.consecutiveFailures = 0;
    p.openUntil = 0;
  }

  function capReached() {
    rollDay();
    rollMinute();
    if (state.callsToday >= cfg.dailyCap) return true;
    if (state.minuteWindow.length >= cfg.rpmCap) return true;
    return false;
  }

  function noteCall(name) {
    state.callsToday++;
    state.minuteWindow.push(now());
    if (state.providers[name]) state.providers[name].callsToday++;
  }

  async function callProvider(name, args) {
    const adapter = ADAPTERS[name];
    if (!adapter) return { ok: false, outcome: "disabled" };
    return adapter(args, { fetch: fetchImpl, now, config: cfg });
  }

  async function generateJson(purpose, args) {
    const { system, user, maxTokens, language, cacheInput } = args || {};
    if (!cfg.enabled) return { ok: false, outcome: "disabled" };

    const ck = cacheKey(purpose, language, cacheInput ?? user);
    const hit = cacheGet(ck);
    if (hit) return { ...hit, cached: true };

    if (capReached()) return { ok: false, outcome: "disabled" };

    const providers = cfg.providers.filter((n) => keyPresent(n));
    if (providers.length === 0) return { ok: false, outcome: "no_key" };

    let lastOutcome = "server_error";
    for (const name of providers) {
      if (isOpen(name)) {
        lastOutcome = "disabled";
        continue;
      }
      let attempt = 0;
      let res;
      while (attempt < 2) {
        if (capReached()) return { ok: false, outcome: "disabled" };
        noteCall(name);
        res = await callProvider(name, { system, user, maxTokens });
        if (res.ok) break;
        if (
          res.outcome === "timeout" ||
          res.outcome === "server_error" ||
          res.outcome === "blocked"
        ) {
          attempt++;
          continue;
        }
        break;
      }
      if (res.ok) {
        recordSuccess(name);
        const value = {
          ok: true,
          json: res.json,
          provider: res.provider || name,
          ms: res.ms,
          usage: res.usage,
        };
        cacheSet(ck, value);
        return value;
      }
      if (res.outcome === "rate_limited") {
        lastOutcome = "rate_limited";
        continue;
      }
      if (res.outcome === "blocked") {
        lastOutcome = "blocked";
        continue;
      }
      if (res.outcome === "no_key") {
        lastOutcome = "no_key";
        continue;
      }
      if (res.outcome === "invalid_json") {
        lastOutcome = "invalid_json";
        continue;
      }
      recordFailure(name);
      lastOutcome = res.outcome;
      continue;
    }
    return { ok: false, outcome: lastOutcome };
  }

  function callStats() {
    rollDay();
    return {
      enabled: cfg.enabled,
      understanding: cfg.understanding,
      phrasing: cfg.phrasing,
      providers: cfg.providers.map((name) => ({
        name,
        keyPresent: keyPresent(name),
        circuit: isOpen(name) ? "open" : "closed",
        callsToday: state.providers[name]?.callsToday || 0,
      })),
      dailyCap: cfg.dailyCap,
      callsToday: state.callsToday,
    };
  }

  return { generateJson, callStats, cfg };
}
