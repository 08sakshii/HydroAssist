import { Router } from "express";
import { getAuthConfig, assertSecretOk } from "./authConfig.js";
import {
  hashPassword,
  verifyPassword,
  dummyVerify,
  validatePassword,
} from "./authCrypto.js";
import {
  signToken,
  verifyToken,
  parseCookies,
  buildSetCookie,
  buildClearCookie,
} from "./authTokens.js";
import { checkAuthRate } from "./authRateLimit.js";
import { getAppDb } from "./logging.js";
import { logAuthEvent } from "./logging.js";
import { getDb } from "./db.js";

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function noStore(_req, res, next) {
  res.setHeader("Cache-Control", "no-store");
  next();
}

// CSRF: state-changing requests need JSON Content-Type and (when Origin is
// present) an allow-listed Origin. Bodiless DELETE/POST logout are exempt
// from the Content-Type rule but still checked for Origin.
function csrfCheck(req, res, next) {
  const method = req.method.toUpperCase();
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) return next();
  const origin = req.headers.origin;
  const allowed = (
    process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173"
  )
    .split(",")
    .map((s) => s.trim());
  if (origin && !allowed.includes(origin)) {
    return res
      .status(403)
      .json({ status: 403, error: "Forbidden", message: "Origin not allowed" });
  }
  const isBodilessLogout =
    (req.path === "/logout" || req.path === "/logout-all") &&
    !req.headers["content-type"];
  if (isBodilessLogout) return next();
  const ct = (req.headers["content-type"] || "").toLowerCase();
  if (!ct.includes("application/json")) {
    return res
      .status(415)
      .json({
        status: 415,
        error: "Unsupported Media Type",
        message: "Content-Type must be application/json",
      });
  }
  next();
}

function requireSecret(_req, res, next) {
  const cfg = getAuthConfig();
  if (!cfg.enabled) {
    return res
      .status(503)
      .json({
        status: 503,
        error: "Service Unavailable",
        message: "Authentication is disabled",
      });
  }
  if (!assertSecretOk(cfg)) {
    return res
      .status(503)
      .json({
        status: 503,
        error: "Service Unavailable",
        message: "Authentication is not configured",
      });
  }
  next();
}

function loadUserFromCookie(req) {
  const cfg = getAuthConfig();
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[cfg.cookieName];
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const db = getAppDb();
  const user = db
    .prepare(
      "SELECT id, email, display_name, role, preferred_language, token_version, is_active FROM users WHERE id = ?",
    )
    .get(payload.sub);
  if (!user || !user.is_active) return null;
  if (Number(payload.tv) !== user.token_version) return null;
  return user;
}

function requireAuth(req, res, next) {
  const user = loadUserFromCookie(req);
  if (!user) {
    return res
      .status(401)
      .json({
        status: 401,
        error: "Unauthorized",
        message: "Authentication required",
      });
  }
  req.user = user; // DB role — never from the token
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return res
        .status(401)
        .json({
          status: 401,
          error: "Unauthorized",
          message: "Authentication required",
        });
    }
    if (req.user.role !== role) {
      return res
        .status(403)
        .json({ status: 403, error: "Forbidden", message: "Not allowed" });
    }
    next();
  };
}

const authPrefix = Router();
authPrefix.use(noStore);
authPrefix.use(requireSecret);
authPrefix.use(csrfCheck);

// POST /api/auth/register
authPrefix.post("/register", async (req, res) => {
  const db = getAppDb();
  const body = req.body || {};
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return res
      .status(400)
      .json({ status: 400, error: "Bad Request", message: "Invalid email" });
  }
  const displayName = body.displayName
    ? String(body.displayName).trim().slice(0, 60)
    : null;
  const pwErr = validatePassword(body.password, email);
  if (pwErr) {
    return res
      .status(400)
      .json({ status: 400, error: "Bad Request", message: pwErr });
  }
  const rate = checkAuthRate("registerIp", req.ip || "unknown");
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfter));
    return res
      .status(429)
      .json({
        status: 429,
        error: "Too Many Requests",
        message: "Too many requests",
      });
  }
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ? COLLATE NOCASE")
    .get(email);
  if (existing) {
    return res
      .status(409)
      .json({
        status: 409,
        error: "Conflict",
        message: "Email already registered",
      });
  }
  const hash = await hashPassword(String(body.password));
  const now = new Date().toISOString();
  try {
    const info = db
      .prepare(
        "INSERT INTO users (email, display_name, password_hash, role, preferred_language, token_version, is_active, created_at) VALUES (?,?,?,?,?,?,?,?)",
      )
      .run(email, displayName, hash, "user", "en", 0, 1, now);
    const id = Number(info.lastInsertRowid);
    logAuthEvent("register", id);
    const user = db
      .prepare("SELECT id, token_version FROM users WHERE id = ?")
      .get(id);
    const token = signToken(user);
    res.setHeader("Set-Cookie", buildSetCookie(token));
    return res.status(201).json({
      id,
      email,
      displayName: displayName || null,
      role: "user",
      preferredLanguage: "en",
    });
  } catch (e) {
    // duplicate race
    if (String(e.message || "").includes("UNIQUE")) {
      return res
        .status(409)
        .json({
          status: 409,
          error: "Conflict",
          message: "Email already registered",
        });
    }
    throw e;
  }
});

// POST /api/auth/login
authPrefix.post("/login", async (req, res) => {
  const db = getAppDb();
  const body = req.body || {};
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  const password = String(body.password || "");
  const ip = req.ip || "unknown";

  const byEmail = checkAuthRate("loginEmail", `${ip}:${email}`);
  if (!byEmail.allowed) {
    res.setHeader("Retry-After", String(byEmail.retryAfter));
    return res
      .status(429)
      .json({
        status: 429,
        error: "Too Many Requests",
        message: "Too many attempts",
      });
  }
  const byIp = checkAuthRate("loginIp", ip);
  if (!byIp.allowed) {
    res.setHeader("Retry-After", String(byIp.retryAfter));
    return res
      .status(429)
      .json({
        status: 429,
        error: "Too Many Requests",
        message: "Too many attempts",
      });
  }

  const user = db
    .prepare(
      "SELECT id, email, display_name, password_hash, role, preferred_language, token_version, is_active FROM users WHERE email = ? COLLATE NOCASE",
    )
    .get(email);

  let result = { ok: false, needsRehash: false };
  if (!user) {
    result = await dummyVerify();
  } else {
    result = await verifyPassword(password, user.password_hash);
  }

  const generic = () =>
    res
      .status(401)
      .json({
        status: 401,
        error: "Unauthorized",
        message: "Invalid email or password",
      });

  if (!user || !result.ok || !user.is_active) {
    logAuthEvent("login_fail", user ? user.id : null);
    return generic();
  }

  if (result.needsRehash) {
    try {
      const newHash = await hashPassword(password);
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
        newHash,
        user.id,
      );
    } catch {
      /* non-fatal */
    }
  }
  db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    user.id,
  );
  logAuthEvent("login_ok", user.id);
  const token = signToken(user);
  res.setHeader("Set-Cookie", buildSetCookie(token));
  return res.json({
    id: user.id,
    email: user.email,
    displayName: user.display_name || null,
    role: user.role,
    preferredLanguage: user.preferred_language,
  });
});

// POST /api/auth/logout
authPrefix.post("/logout", (req, res) => {
  res.setHeader("Set-Cookie", buildClearCookie());
  logAuthEvent("logout", req.user ? req.user.id : null);
  return res.status(204).end();
});

// POST /api/auth/logout-all
authPrefix.post("/logout-all", requireAuth, (req, res) => {
  const db = getAppDb();
  db.prepare(
    "UPDATE users SET token_version = token_version + 1 WHERE id = ?",
  ).run(req.user.id);
  res.setHeader("Set-Cookie", buildClearCookie());
  logAuthEvent("logout", req.user.id);
  return res.status(204).end();
});

// GET /api/auth/me
authPrefix.get("/me", (req, res) => {
  const user = loadUserFromCookie(req);
  if (!user) {
    return res
      .status(401)
      .json({
        status: 401,
        error: "Unauthorized",
        message: "Authentication required",
      });
  }
  return res.json({
    id: user.id,
    email: user.email,
    displayName: user.display_name || null,
    role: user.role,
    preferredLanguage: user.preferred_language,
  });
});

// PATCH /api/auth/me
authPrefix.patch("/me", requireAuth, (req, res) => {
  const db = getAppDb();
  const body = req.body || {};
  const sets = [];
  const vals = [];
  if (body.displayName !== undefined) {
    sets.push("display_name = ?");
    vals.push(String(body.displayName).trim().slice(0, 60));
  }
  if (body.preferredLanguage !== undefined) {
    const lang = String(body.preferredLanguage);
    if (!["en", "hi", "mr"].includes(lang)) {
      return res
        .status(400)
        .json({
          status: 400,
          error: "Bad Request",
          message: "Invalid language",
        });
    }
    sets.push("preferred_language = ?");
    vals.push(lang);
  }
  if (sets.length === 0) {
    return res.json({
      id: req.user.id,
      email: req.user.email,
      displayName: req.user.display_name || null,
      role: req.user.role,
      preferredLanguage: req.user.preferred_language,
    });
  }
  vals.push(req.user.id);
  db.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`).run(...vals);
  const u = db
    .prepare(
      "SELECT id, email, display_name, role, preferred_language FROM users WHERE id = ?",
    )
    .get(req.user.id);
  return res.json({
    id: u.id,
    email: u.email,
    displayName: u.display_name || null,
    role: u.role,
    preferredLanguage: u.preferred_language,
  });
});

// POST /api/auth/change-password
authPrefix.post("/change-password", requireAuth, async (req, res) => {
  const db = getAppDb();
  const body = req.body || {};
  const current = String(body.currentPassword || "");
  const next = String(body.newPassword || "");
  const row = db
    .prepare("SELECT password_hash, email FROM users WHERE id = ?")
    .get(req.user.id);
  const check = await verifyPassword(current, row.password_hash);
  if (!check.ok) {
    return res
      .status(401)
      .json({
        status: 401,
        error: "Unauthorized",
        message: "Invalid email or password",
      });
  }
  const pwErr = validatePassword(next, row.email);
  if (pwErr) {
    return res
      .status(400)
      .json({ status: 400, error: "Bad Request", message: pwErr });
  }
  const newHash = await hashPassword(next);
  db.prepare(
    "UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?",
  ).run(newHash, req.user.id);
  logAuthEvent("password_changed", req.user.id);
  const u = db
    .prepare("SELECT id, token_version FROM users WHERE id = ?")
    .get(req.user.id);
  const token = signToken(u);
  res.setHeader("Set-Cookie", buildSetCookie(token));
  return res.status(204).end();
});

// DELETE /api/auth/me
authPrefix.delete("/me", requireAuth, async (req, res) => {
  const db = getAppDb();
  const password = String((req.body || {}).password || "");
  const row = db
    .prepare("SELECT password_hash FROM users WHERE id = ?")
    .get(req.user.id);
  const check = await verifyPassword(password, row.password_hash);
  if (!check.ok) {
    return res
      .status(401)
      .json({
        status: 401,
        error: "Unauthorized",
        message: "Invalid email or password",
      });
  }
  db.prepare("DELETE FROM users WHERE id = ?").run(req.user.id);
  logAuthEvent("account_deleted", req.user.id);
  res.setHeader("Set-Cookie", buildClearCookie());
  return res.status(204).end();
});

// --- Saved districts ---

const savedPrefix = Router();
savedPrefix.use(noStore);
savedPrefix.use(csrfCheck);
savedPrefix.use(requireAuth);

savedPrefix.get("/", (req, res) => {
  const db = getAppDb();
  const dsDb = getDb();
  const rows = db
    .prepare(
      "SELECT district_id FROM saved_districts WHERE user_id = ? ORDER BY created_at",
    )
    .all(req.user.id);
  const names = new Map(
    dsDb
      .prepare(
        "SELECT unit_key, name FROM assessment_unit WHERE unit_level = 'district'",
      )
      .all()
      .map((r) => [r.unit_key, r.name]),
  );
  res.json(
    rows
      .map((r) => ({ id: r.district_id, name: names.get(r.district_id) }))
      .filter((x) => x.name),
  );
});

savedPrefix.put("/:districtId", (req, res) => {
  const db = getAppDb();
  const dsDb = getDb();
  const id = req.params.districtId;
  const exists = dsDb
    .prepare(
      "SELECT 1 FROM assessment_unit WHERE unit_key = ? AND unit_level = 'district'",
    )
    .get(id);
  if (!exists) {
    return res
      .status(404)
      .json({ status: 404, error: "Not Found", message: "Unknown district" });
  }
  const count = db
    .prepare("SELECT COUNT(*) AS n FROM saved_districts WHERE user_id = ?")
    .get(req.user.id).n;
  const already = db
    .prepare(
      "SELECT 1 FROM saved_districts WHERE user_id = ? AND district_id = ?",
    )
    .get(req.user.id, id);
  if (!already && count >= 50) {
    return res
      .status(400)
      .json({
        status: 400,
        error: "Bad Request",
        message: "At most 50 saved districts",
      });
  }
  db.prepare(
    "INSERT OR IGNORE INTO saved_districts (user_id, district_id, created_at) VALUES (?,?,?)",
  ).run(req.user.id, id, new Date().toISOString());
  return res.status(204).end();
});

savedPrefix.delete("/:districtId", (req, res) => {
  const db = getAppDb();
  db.prepare(
    "DELETE FROM saved_districts WHERE user_id = ? AND district_id = ?",
  ).run(req.user.id, req.params.districtId);
  return res.status(204).end();
});

// --- Admin ---

const adminPrefix = Router();
adminPrefix.use(noStore);
adminPrefix.use(csrfCheck);
adminPrefix.use(requireAuth);
adminPrefix.use(requireRole("admin"));

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const idx = Math.min(
    sorted.length - 1,
    Math.floor((p / 100) * sorted.length),
  );
  return sorted[idx];
}

adminPrefix.get("/stats", (_req, res) => {
  const db = getAppDb();
  const total = db.prepare("SELECT COUNT(*) AS n FROM query_log").get().n;
  const byIntent = db
    .prepare("SELECT intent, COUNT(*) AS n FROM query_log GROUP BY intent")
    .all();
  const byAnswered = db
    .prepare(
      "SELECT answered_by, COUNT(*) AS n FROM query_log GROUP BY answered_by",
    )
    .all();
  const refused = db
    .prepare("SELECT COUNT(*) AS n FROM query_log WHERE refused = 1")
    .get().n;
  const clarified = db
    .prepare("SELECT COUNT(*) AS n FROM query_log WHERE clarified = 1")
    .get().n;
  const unknown = db
    .prepare("SELECT COUNT(*) AS n FROM query_log WHERE intent = 'unknown'")
    .get().n;
  const llm = db
    .prepare(
      "SELECT llm_outcome, COUNT(*) AS n FROM query_log WHERE llm_outcome IS NOT NULL GROUP BY llm_outcome",
    )
    .all();
  const lat = db
    .prepare(
      "SELECT latency_ms FROM query_log WHERE latency_ms IS NOT NULL ORDER BY latency_ms",
    )
    .all()
    .map((r) => r.latency_ms);
  const users = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
  res.json({
    totalQuestions: total,
    byIntent: Object.fromEntries(byIntent.map((r) => [r.intent, r.n])),
    byAnsweredBy: Object.fromEntries(
      byAnswered.map((r) => [r.answered_by, r.n]),
    ),
    refused,
    clarified,
    unknown,
    llmOutcomes: Object.fromEntries(llm.map((r) => [r.llm_outcome, r.n])),
    latencyP50Ms: percentile(lat, 50),
    latencyP95Ms: percentile(lat, 95),
    registeredUsers: users,
  });
});

adminPrefix.get("/unknown-questions", (req, res) => {
  const db = getAppDb();
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const rows = db
    .prepare(
      "SELECT question, created_at FROM query_log WHERE intent = 'unknown' ORDER BY created_at DESC LIMIT ?",
    )
    .all(limit);
  res.json(
    rows.map((r) => ({
      question: String(r.question).slice(0, 200),
      createdAt: r.created_at,
    })),
  );
});

export { authPrefix, savedPrefix, adminPrefix };
