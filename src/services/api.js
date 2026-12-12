import { getCategoryFromStage, HAM_TO_BCM } from "../config/thresholds";
import rawCleanCSV from "../data/maharashtra_district_gw.csv?raw";

const parseCSV = () => {
  const lines = rawCleanCSV.split("\n").map(l => l.trim()).filter(l => l.length > 0);
  if (lines.length < 2) return [];

  // Split the header to find the exact index of each column
  const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ''));
  
  const idx = {
    year: headers.indexOf("year_label"),
    name: headers.indexOf("district_name"),
    id: headers.indexOf("district_id"),
    recharge: headers.indexOf("recharge_total_ham"),
    extractable: headers.indexOf("extractable_ham"),
    extraction: headers.indexOf("extraction_total_ham"),
    stage: headers.indexOf("stage_pct_computed"),
    category: headers.indexOf("category_by_stage"),
  };

  const dataLines = lines.slice(1);
  const units = [];

  dataLines.forEach(line => {
    const cols = line.split(",").map(c => c.trim().replace(/^"|"$/g, ''));
    
    // Verify we have enough columns before reading
    if (cols.length < 25) return;

    const year = cols[idx.year];
    const category = cols[idx.category];

    units.push({
      id: cols[idx.id],
      name: cols[idx.name],
      year: year, 
      category: category,
      stage: parseFloat(cols[idx.stage]),
      recharge_bcm: Number((parseFloat(cols[idx.recharge]) / HAM_TO_BCM).toFixed(2)),
      extractable_bcm: Number((parseFloat(cols[idx.extractable]) / HAM_TO_BCM).toFixed(2)),
      extraction_bcm: Number((parseFloat(cols[idx.extraction]) / HAM_TO_BCM).toFixed(2)),
    });
  });

  console.log("Loaded units:", units.length);
  console.log("Unique years:", [...new Set(units.map(u => u.year))]);
  return units;
};

const ALL_DATA = parseCSV();

// 1. Get districts for a specific year
export function getDistricts(year = "2025-26") {
  return ALL_DATA.filter(d => d.year === year);
}

// 2. Get a single district by ID for a specific year
export function getDistrict(id, year = "2025-26") {
  return getDistricts(year).find(d => 
    d.id === id || 
    d.name.toLowerCase() === id.toLowerCase()
  );
}

// 3. Get state summary for a specific year
export function getStateSummary(year = "2025-26") {
  const units = getDistricts(year);
  const totalRecharge = units.reduce((sum, u) => sum + u.recharge_bcm, 0);
  const totalExtractable = units.reduce((sum, u) => sum + u.extractable_bcm, 0);
  const totalExtraction = units.reduce((sum, u) => sum + u.extraction_bcm, 0);
  
  return {
    recharge_bcm: Number(totalRecharge.toFixed(2)),
    extractable_bcm: Number(totalExtractable.toFixed(2)),
    extraction_bcm: Number(totalExtraction.toFixed(2)),
    stage_pct: totalExtractable > 0 ? Number(((totalExtraction / totalExtractable) * 100).toFixed(1)) : 0,
    total_units: units.length,
  };
}

// 4. Get category counts for a specific year
export function getCategoryCounts(year = "2025-26") {
  const units = getDistricts(year);
  const counts = { Safe: 0, "Semi-Critical": 0, Critical: 0, "Over-Exploited": 0 };
  units.forEach(u => { 
    if (counts[u.category] !== undefined) {
      counts[u.category]++; 
    }
  });
  return counts;
}

// 5. Get focus units (Critical or Over-Exploited)
export function getFocusUnits(year = "2025-26") {
  const units = getDistricts(year);
  return units
    .filter(u => u.category === "Critical" || u.category === "Over-Exploited")
    .sort((a, b) => b.stage - a.stage);
}