const API_BASE = "http://localhost:8000/api";

async function fetchJson(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || `HTTP ${res.status}`);
  }
  return res.json();
}

// --- Year helpers (synchronous, used by dropdowns) ---
export const YEARS = [
  {
    key: "2017",
    label: "GWRA-2017",
    hasDistrict: false,
    hasTaluka: true,
    verified: true,
  },
  {
    key: "2020",
    label: "GWRA-2020",
    hasDistrict: true,
    hasTaluka: true,
    verified: true,
  },
  {
    key: "2022",
    label: "GWRA-2022",
    hasDistrict: true,
    hasTaluka: true,
    verified: true,
  },
  {
    key: "2023",
    label: "GWRA-2023",
    hasDistrict: true,
    hasTaluka: true,
    verified: false,
  },
  {
    key: "2024",
    label: "GWRA-2024",
    hasDistrict: true,
    hasTaluka: true,
    verified: true,
  },
  {
    key: "2025",
    label: "GWRA-2025",
    hasDistrict: true,
    hasTaluka: true,
    verified: false,
  },
];

export const LATEST_YEAR = "2025";

export function getYearLabel(yearKey) {
  const config = YEARS.find((y) => y.key === yearKey);
  return config ? config.label : `GWRA-${yearKey}`;
}

// --- Async API calls ---

export async function getDistricts(yearKey = LATEST_YEAR) {
  const data = await fetchJson(`/districts?year=${yearKey}`);
  // Map API field names to the field names the UI expects
  return data.map((d) => ({
    id: d.id,
    name: d.name,
    year: yearKey,
    yearKey: yearKey,
    category: d.category,
    stage: d.stageComputed,
    recharge_bcm: d.rechargeBcm,
    extractable_bcm: d.extractableBcm,
    extraction_bcm: d.extractionBcm,
    // Extra fields from the API
    verified: d.verified,
    unitsTotal: d.unitsTotal,
    unitsNeedingAttention: d.unitsNeedingAttention,
  }));
}

export async function getStateSummary(yearKey = LATEST_YEAR) {
  const data = await fetchJson(`/state-summary?year=${yearKey}`);
  if (!data.computed) {
    return {
      recharge_bcm: null,
      discharge_bcm: null,
      extractable_bcm: null,
      extraction_bcm: null,
      stage_pct: null,
      total_units: 0,
    };
  }
  // discharge = recharge - extractable
  const discharge = data.computed.rechargeBcm - data.computed.extractableBcm;
  return {
    recharge_bcm: data.computed.rechargeBcm,
    discharge_bcm: Number(discharge.toFixed(2)),
    extractable_bcm: data.computed.extractableBcm,
    extraction_bcm: data.computed.extractionBcm,
    stage_pct: data.computed.stagePct,
    total_units: data.districtCount || 0,
    matchesOfficial: data.matchesOfficial,
  };
}

export async function getTalukas(districtId, yearKey = LATEST_YEAR) {
  const data = await fetchJson(
    `/talukas?district=${encodeURIComponent(districtId)}&year=${yearKey}`,
  );
  return data.map((t) => ({
    unitKey: t.unitKey,
    unitName: t.name,
    districtId: t.district.id,
    districtName: t.district.name,
    category: t.category,
    serialInSource: t.serialInSource,
  }));
}

export async function getAreaOfFocus(yearKey = LATEST_YEAR, include = "") {
  const q = include ? `&include=${include}` : "";
  const data = await fetchJson(`/area-of-focus?year=${yearKey}${q}`);
  return data.map((t) => ({
    unitKey: t.unitKey,
    unitName: t.name,
    districtId: t.district.id,
    districtName: t.district.name,
    category: t.category,
  }));
}

export async function getUnitCategoryCounts(yearKey = LATEST_YEAR) {
  const data = await fetchJson(`/unit-counts?year=${yearKey}`);
  return {
    year: data.year,
    total: data.total,
    Safe: data.counts.Safe,
    "Semi-Critical": data.counts["Semi-Critical"],
    Critical: data.counts.Critical,
    "Over-Exploited": data.counts["Over-Exploited"],
    Saline: data.counts.Saline,
    expected: data.expected,
    verified: data.verified,
  };
}

export async function getAllUnitCategoryCounts() {
  const data = await fetchJson(`/unit-counts`);
  return data.map((d) => ({
    year: d.year.replace("GWRA-", ""), // For chart X-axis, use plain year
    Safe: d.counts.Safe,
    "Semi-Critical": d.counts["Semi-Critical"],
    Critical: d.counts.Critical,
    "Over-Exploited": d.counts["Over-Exploited"],
    Saline: d.counts.Saline,
    total: d.total,
    status: d.verified ? "PASS" : "UNCHECKED",
  }));
}

export async function getUnitTimeline(unitKey) {
  const data = await fetchJson(`/unit-timeline/${encodeURIComponent(unitKey)}`);
  return data.timeline.map((t) => ({
    year: t.year,
    category: t.category,
    present: t.present,
  }));
}

export async function getYears() {
  return fetchJson(`/years`);
}
export async function askAssistant(payload) {
  const body = {
    question: payload.question,
    language: payload.language || "en",
    context: payload.context || null,
    uiYear: payload.uiYear || null,
    conversationId: payload.conversationId || null,
    contextDecision: payload.contextDecision || null,
  };
  if (payload.selection !== undefined && payload.selection !== null) {
    body.selection = payload.selection;
  }
  const res = await fetch(`${API_BASE}/assistant/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Assistant request failed (${res.status}): ${text}`);
  }
  return res.json();
}
export async function getAssistantHealth() {
  return fetchJson(`/assistant/health`);
}
