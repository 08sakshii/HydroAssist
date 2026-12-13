import { HAM_TO_BCM } from "../config/thresholds";
import rawDistrictCSV from "../data/maharashtra_district_gw.csv?raw";
import rawTalukaCSV from "../data/taluka_categories.csv?raw";
import rawUnitCountsCSV from "../data/unit_category_counts.csv?raw";
import { LATEST_YEAR } from "../config/years";

// --- District Data Parser ---
const parseDistrictCSV = () => {
  const lines = rawDistrictCSV
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0]
    .split(",")
    .map((h) => h.trim().replace(/^"|"$/g, ""));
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
  const units = [];
  lines.slice(1).forEach((line) => {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    if (cols.length < 25) return;
    const rawYear = cols[idx.year]; // e.g. "2020-21"
    units.push({
      id: cols[idx.id],
      name: cols[idx.name],
      year: rawYear,
      yearKey: rawYear.split("-")[0], // "2020"
      category: cols[idx.category],
      stage: parseFloat(cols[idx.stage]),
      recharge_bcm: Number(
        (parseFloat(cols[idx.recharge]) / HAM_TO_BCM).toFixed(2),
      ),
      extractable_bcm: Number(
        (parseFloat(cols[idx.extractable]) / HAM_TO_BCM).toFixed(2),
      ),
      extraction_bcm: Number(
        (parseFloat(cols[idx.extraction]) / HAM_TO_BCM).toFixed(2),
      ),
    });
  });
  return units;
};

// --- Taluka Data Parser ---
const parseTalukaCSV = () => {
  const lines = rawTalukaCSV
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0]
    .split(",")
    .map((h) => h.trim().replace(/^"|"$/g, ""));
  const idx = {
    year: headers.indexOf("year_label"),
    districtId: headers.indexOf("district_id"),
    districtName: headers.indexOf("district_name"),
    unitName: headers.indexOf("unit_name"),
    unitKey: headers.indexOf("unit_key"),
    category: headers.indexOf("category"),
  };
  const units = [];
  lines.slice(1).forEach((line) => {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    if (cols.length < 11) return;
    units.push({
      year: cols[idx.year],
      districtId: cols[idx.districtId],
      districtName: cols[idx.districtName],
      unitName: cols[idx.unitName],
      unitKey: cols[idx.unitKey],
      category: cols[idx.category],
    });
  });
  return units;
};

// --- Unit Counts Parser ---
const parseUnitCountsCSV = () => {
  const lines = rawUnitCountsCSV
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0]
    .split(",")
    .map((h) => h.trim().replace(/^"|"$/g, ""));
  return lines.slice(1).map((line) => {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i];
    });
    return {
      year: row.year,
      Safe: parseInt(row.Safe),
      "Semi-Critical": parseInt(row["Semi-Critical"]),
      Critical: parseInt(row.Critical),
      "Over-Exploited": parseInt(row["Over-Exploited"]),
      Saline: parseInt(row.Saline),
      total: parseInt(row.total),
      status: row.status,
    };
  });
};

const DISTRICT_DATA = parseDistrictCSV();
const TALUKA_DATA = parseTalukaCSV();
const UNIT_COUNTS = parseUnitCountsCSV();

// --- District API ---
export function getDistricts(yearKey = LATEST_YEAR) {
  return DISTRICT_DATA.filter((d) => d.yearKey === yearKey);
}

export function getDistrict(id, yearKey = LATEST_YEAR) {
  return getDistricts(yearKey).find(
    (d) => d.id === id || d.name.toLowerCase() === id.toLowerCase(),
  );
}

export function getStateSummary(yearKey = LATEST_YEAR) {
  const units = getDistricts(yearKey);

  // If no district data exists for this year, return nulls so the UI can handle it
  if (units.length === 0) {
    return {
      recharge_bcm: null,
      discharge_bcm: null,
      extractable_bcm: null,
      extraction_bcm: null,
      stage_pct: null,
      total_units: 0,
    };
  }

  const totalRecharge = units.reduce((sum, u) => sum + u.recharge_bcm, 0);
  const totalExtractable = units.reduce((sum, u) => sum + u.extractable_bcm, 0);
  const totalExtraction = units.reduce((sum, u) => sum + u.extraction_bcm, 0);

  // Calculate discharge: Recharge - Extractable
  const totalDischarge = totalRecharge - totalExtractable;

  return {
    recharge_bcm: Number(totalRecharge.toFixed(2)),
    discharge_bcm: Number(totalDischarge.toFixed(2)),
    extractable_bcm: Number(totalExtractable.toFixed(2)),
    extraction_bcm: Number(totalExtraction.toFixed(2)),
    stage_pct:
      totalExtractable > 0
        ? Number(((totalExtraction / totalExtractable) * 100).toFixed(1))
        : 0,
    total_units: units.length,
  };
}

export function getCategoryCounts(yearKey = LATEST_YEAR) {
  const units = getDistricts(yearKey);
  const counts = {
    Safe: 0,
    "Semi-Critical": 0,
    Critical: 0,
    "Over-Exploited": 0,
  };
  units.forEach((u) => {
    if (counts[u.category] !== undefined) counts[u.category]++;
  });
  return counts;
}

export function getFocusUnits(yearKey = LATEST_YEAR) {
  return getDistricts(yearKey)
    .filter((u) => u.category === "Critical" || u.category === "Over-Exploited")
    .sort((a, b) => b.stage - a.stage);
}

// --- Taluka API ---
export function getTalukas(districtId, yearKey = LATEST_YEAR) {
  return TALUKA_DATA.filter(
    (t) => t.districtId === districtId && t.year === yearKey,
  );
}

export function getAreaOfFocus(yearKey = LATEST_YEAR) {
  return TALUKA_DATA.filter(
    (t) =>
      t.year === yearKey &&
      (t.category === "Critical" ||
        t.category === "Over-Exploited" ||
        t.category === "Saline"),
  );
}

export function getUnitCategoryCounts(yearKey = LATEST_YEAR) {
  return (
    UNIT_COUNTS.find((u) => u.year === yearKey) || {
      Safe: 0,
      "Semi-Critical": 0,
      Critical: 0,
      "Over-Exploited": 0,
      Saline: 0,
      total: 0,
    }
  );
}

export function getAllUnitCategoryCounts() {
  return UNIT_COUNTS;
}

export function getUnitTimeline(unitKey) {
  return TALUKA_DATA.filter((t) => t.unitKey === unitKey).sort((a, b) =>
    a.year.localeCompare(b.year),
  );
}
