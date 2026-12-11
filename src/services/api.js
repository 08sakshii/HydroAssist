import { getCategoryFromStage, HAM_TO_BCM } from "../config/thresholds";

import raw2020 from "../data/mh_gw_2020.csv?raw";
import raw2022 from "../data/mh_gw_2022.csv?raw";
import raw2024 from "../data/mh_gw_2024.csv?raw";
import raw2025 from "../data/mh_gw_2025.csv?raw";

const parseCSV = (csvString, year) => {
  const lines = csvString.split("\n").map(l => l.trim()).filter(l => l.length > 0);
  const dataLines = lines.slice(1);
  const districts = [];

  dataLines.forEach(line => {
    const cols = line.split(",").map(c => c.trim().replace(/^"|"$/g, ''));
    if (!cols[0] || cols[1].toLowerCase().includes("total")) return;

    const name = cols[1];
    const recharge_ham = parseFloat(cols[6]) || 0;
    const natural_discharge_ham = parseFloat(cols[7]) || 0; // Added this!
    const extractable_ham = parseFloat(cols[8]) || 0;
    const extraction_ham = parseFloat(cols[12]) || 0;
    const stage = parseFloat(cols[15]) || 0;

    let displayName = name;
    if (name === "Aurangabad") displayName = "Chhatrapati Sambhajinagar";
    if (name === "Osmanabad") displayName = "Dharashiv";
    if (name === "Ahmednagar") displayName = "Ahilyanagar";

    districts.push({
      name: displayName,
      sourceName: name,
      year: year,
      category: getCategoryFromStage(stage),
      stage: stage,
      recharge_bcm: Number((recharge_ham / HAM_TO_BCM).toFixed(2)),
      discharge_bcm: Number((natural_discharge_ham / HAM_TO_BCM).toFixed(2)), // Added this!
      extractable_bcm: Number((extractable_ham / HAM_TO_BCM).toFixed(2)),
      extraction_bcm: Number((extraction_ham / HAM_TO_BCM).toFixed(2)),
    });
  });
  return districts;
};

const DATA_BY_YEAR = {
  "2020-21": parseCSV(raw2020, "2020-21"),
  "2022-23": parseCSV(raw2022, "2022-23"),
  "2024-25": parseCSV(raw2024, "2024-25"),
  "2025-26": parseCSV(raw2025, "2025-26"),
};

export function getDistricts(year = "2025-26") {
  return DATA_BY_YEAR[year] || [];
}

export function getDistrict(id, year = "2025-26") {
  return getDistricts(year).find(d => 
    d.name.toLowerCase().replace(/\s+/g, "-") === id || 
    d.name.toLowerCase() === id.toLowerCase()
  );
}

export function getStateSummary(year = "2025-26") {
  const units = getDistricts(year);
  const totalRecharge = units.reduce((sum, u) => sum + u.recharge_bcm, 0);
  const totalDischarge = units.reduce((sum, u) => sum + u.discharge_bcm, 0);
  const totalExtractable = units.reduce((sum, u) => sum + u.extractable_bcm, 0);
  const totalExtraction = units.reduce((sum, u) => sum + u.extraction_bcm, 0);
  
  return {
    recharge_bcm: Number(totalRecharge.toFixed(2)),
    discharge_bcm: Number(totalDischarge.toFixed(2)),
    extractable_bcm: Number(totalExtractable.toFixed(2)),
    extraction_bcm: Number(totalExtraction.toFixed(2)),
    stage_pct: Number(((totalExtraction / totalExtractable) * 100).toFixed(1)),
    total_units: units.length,
  };
}

export function getCategoryCounts(year = "2025-26") {
  const units = getDistricts(year);
  const counts = { Safe: 0, "Semi-Critical": 0, Critical: 0, "Over-Exploited": 0 };
  units.forEach(u => { counts[u.category]++; });
  return counts;
}

// Added back: Get units that need attention
export function getFocusUnits(year = "2025-26") {
  const units = getDistricts(year);
  return units
    .filter(u => u.category === "Critical" || u.category === "Over-Exploited")
    .sort((a, b) => b.stage - a.stage);
}