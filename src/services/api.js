// src/services/api.js
import units from "../data/units.json";
import { getCategoryFromStage, HAM_TO_BCM } from "../config/thresholds";

// Helper: Convert ham to BCM and round to 2 decimals
export const toBCM = (ham) => Number((ham / HAM_TO_BCM).toFixed(2));

// 1. Get all units (with optional filtering)
export function getUnits({ district, category } = {}) {
  let filtered = [...units];
  if (district) filtered = filtered.filter((u) => u.district === district);
  if (category) filtered = filtered.filter((u) => u.category === category);
  return filtered;
}

// 2. Get unique districts with computed aggregates
export function getDistricts() {
  const districtMap = new Map();

  units.forEach((u) => {
    if (!districtMap.has(u.district)) {
      districtMap.set(u.district, {
        name: u.district,
        totalRecharge: 0,
        totalExtractable: 0,
        totalExtraction: 0,
        unitCount: 0,
        categories: {
          Safe: 0,
          "Semi-Critical": 0,
          Critical: 0,
          "Over-Exploited": 0,
          Saline: 0,
        },
      });
    }
    const d = districtMap.get(u.district);
    d.totalRecharge += u.recharge_ham;
    d.totalExtractable += u.extractable_ham;
    d.totalExtraction += u.extraction_ham;
    d.unitCount += 1;
    d.categories[u.category] += 1;
  });

  return Array.from(districtMap.values()).map((d) => {
    const stage = Number(
      ((d.totalExtraction / d.totalExtractable) * 100).toFixed(1),
    );
    return {
      id: d.name.toLowerCase().replace(/\s+/g, "-"),
      name: d.name,
      stage,
      category: getCategoryFromStage(stage),
      recharge_bcm: toBCM(d.totalRecharge),
      extractable_bcm: toBCM(d.totalExtractable),
      extraction_bcm: toBCM(d.totalExtraction),
      units: d.unitCount,
      categoryCounts: d.categories,
      isDerived: true,
    };
  });
}

// 3. Get a single district by ID
export function getDistrict(id) {
  return getDistricts().find((d) => d.id === id);
}

// 4. Get state summary (aggregated from all units)
export function getStateSummary() {
  const totalRecharge = units.reduce((sum, u) => sum + u.recharge_ham, 0);
  const totalDischarge = units.reduce(
    (sum, u) => sum + u.natural_discharges_ham,
    0,
  );
  const totalExtractable = units.reduce((sum, u) => sum + u.extractable_ham, 0);
  const totalExtraction = units.reduce((sum, u) => sum + u.extraction_ham, 0);
  const stage = Number(((totalExtraction / totalExtractable) * 100).toFixed(1));

  return {
    recharge_bcm: toBCM(totalRecharge),
    discharge_bcm: toBCM(totalDischarge),
    extractable_bcm: toBCM(totalExtractable),
    extraction_bcm: toBCM(totalExtraction),
    stage_pct: stage,
    total_units: units.length,
  };
}

// 5. Get category counts (for KPIs)
export function getCategoryCounts() {
  const counts = {
    Safe: 0,
    "Semi-Critical": 0,
    Critical: 0,
    "Over-Exploited": 0,
    Saline: 0,
  };
  units.forEach((u) => {
    counts[u.category] += 1;
  });
  return counts;
}

// 6. Get focus units (Critical, OE, Saline)
export function getFocusUnits() {
  return units
    .filter((u) =>
      ["Critical", "Over-Exploited", "Saline"].includes(u.category),
    )
    .sort((a, b) => b.stage_pct - a.stage_pct);
}
