import { getDb } from "./db.js";
import { AppError } from "./errors.js";

const HAM_TO_BCM = 100000;
const SEVERITY_ORDER = {
  "Over-Exploited": 1,
  Critical: 2,
  "Semi-Critical": 3,
  Saline: 4,
  Safe: 5,
};

function toBcm(ham) {
  return Math.round((ham / HAM_TO_BCM) * 1000) / 1000;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function parseYear(raw) {
  if (!raw) throw new AppError(400, "Missing year parameter");
  const s = String(raw).trim();
  if (/^\d{4}$/.test(s)) return `GWRA-${s}`;
  if (/^GWRA-\d{4}$/.test(s)) return s;
  throw new AppError(400, `Invalid year: ${raw}`);
}

export function getYears() {
  const db = getDb();
  const rows = db
    .prepare(
      `
    SELECT year_label, has_district, has_taluka, district_verified, taluka_verified, district_count, unit_count, note
    FROM assessment_year ORDER BY year_label
  `,
    )
    .all();
  return rows.map((r) => ({
    year: r.year_label,
    hasDistrict: !!r.has_district,
    hasTaluka: !!r.has_taluka,
    districtVerified: !!r.district_verified,
    talukaVerified: !!r.taluka_verified,
    districtCount: r.district_count,
    unitCount: r.unit_count,
    note: r.note,
  }));
}

export function getDistricts(rawYear) {
  const year = parseYear(rawYear);
  const db = getDb();

  const yearRow = db
    .prepare("SELECT has_district FROM assessment_year WHERE year_label = ?")
    .get(year);
  if (!yearRow) throw new AppError(404, `Unknown year: ${year}`);
  if (!yearRow.has_district)
    throw new AppError(404, `No district data for ${year}`);

  const rows = db
    .prepare(
      `
    SELECT u.unit_key, u.name, u.source_name,
           da.year_label, da.category_by_stage, da.stage_pct_reported, da.stage_pct_computed,
           da.recharge_total_ham, da.natural_discharges_ham, da.extractable_ham, da.extraction_total_ham,
           da.verified
    FROM district_assessment da
    JOIN assessment_unit u ON u.id = da.unit_id
    WHERE da.year_label = ?
    ORDER BY u.name
  `,
    )
    .all(year);

  return rows.map((r) => {
    const unitRow = db
      .prepare(
        `
      SELECT COUNT(*) as total,
             SUM(CASE WHEN uc.category IN ('Critical','Over-Exploited','Saline') THEN 1 ELSE 0 END) as attention
      FROM assessment_unit tu
      LEFT JOIN unit_category uc ON uc.unit_id = tu.id AND uc.year_label = ?
      WHERE tu.parent_id = (SELECT id FROM assessment_unit WHERE unit_key = ?)
    `,
      )
      .get(year, r.unit_key);

    return {
      id: r.unit_key,
      name: r.name,
      sourceName: r.source_name,
      year: r.year_label,
      category: r.category_by_stage,
      stageReported: round2(r.stage_pct_reported),
      stageComputed: round2(r.stage_pct_computed),
      verified: !!r.verified,
      rechargeBcm: toBcm(r.recharge_total_ham),
      naturalDischargesBcm: toBcm(r.natural_discharges_ham),
      extractableBcm: toBcm(r.extractable_ham),
      extractionBcm: toBcm(r.extraction_total_ham),
      rechargeHam: round2(r.recharge_total_ham),
      naturalDischargesHam: round2(r.natural_discharges_ham),
      extractableHam: round2(r.extractable_ham),
      extractionHam: round2(r.extraction_total_ham),
      unitsTotal: unitRow.total || 0,
      unitsNeedingAttention: unitRow.attention || 0,
    };
  });
}

export function getDistrictById(id, rawYear) {
  const year = parseYear(rawYear);
  const db = getDb();
  const row = db
    .prepare(
      `
    SELECT u.unit_key, u.name, u.source_name,
           da.*
    FROM district_assessment da
    JOIN assessment_unit u ON u.id = da.unit_id
    WHERE u.unit_key = ? AND da.year_label = ?
  `,
    )
    .get(id, year);

  if (!row) throw new AppError(404, `District not found: ${id} for ${year}`);

  return {
    id: row.unit_key,
    name: row.name,
    sourceName: row.source_name,
    year: row.year_label,
    category: row.category_by_stage,
    stageReported: round2(row.stage_pct_reported),
    stageComputed: round2(row.stage_pct_computed),
    verified: !!row.verified,
    rechargeMonsoonRainfallHam: round2(row.recharge_monsoon_rainfall_ham),
    rechargeMonsoonOtherHam: round2(row.recharge_monsoon_other_ham),
    rechargeNonmonsoonRainfallHam: round2(row.recharge_nonmonsoon_rainfall_ham),
    rechargeNonmonsoonOtherHam: round2(row.recharge_nonmonsoon_other_ham),
    rechargeTotalHam: round2(row.recharge_total_ham),
    naturalDischargesHam: round2(row.natural_discharges_ham),
    extractableHam: round2(row.extractable_ham),
    extractionIrrigationHam: round2(row.extraction_irrigation_ham),
    extractionIndustrialHam: round2(row.extraction_industrial_ham),
    extractionDomesticHam: round2(row.extraction_domestic_ham),
    extractionTotalHam: round2(row.extraction_total_ham),
    domesticAllocationHam: round2(row.domestic_allocation_ham),
    netAvailabilityFutureHam: round2(row.net_availability_future_ham),
    allocationTargetYear: row.allocation_target_year,
  };
}

export function getStateSummary(rawYear) {
  const year = parseYear(rawYear);
  const db = getDb();
  const row = db
    .prepare(
      `
    SELECT SUM(recharge_total_ham) as r, SUM(extractable_ham) as e, SUM(extraction_total_ham) as x, COUNT(*) as n
    FROM district_assessment WHERE year_label = ?
  `,
    )
    .get(year);

  const official = db
    .prepare("SELECT * FROM expected_state_total WHERE year_label = ?")
    .get(year);

  const computed =
    row.n === 0
      ? null
      : {
          rechargeBcm: toBcm(row.r),
          extractableBcm: toBcm(row.e),
          extractionBcm: toBcm(row.x),
          stagePct: row.e > 0 ? round2((row.x / row.e) * 100) : 0,
        };

  let matchesOfficial = null;
  if (official && computed) {
    const diff =
      Math.abs(computed.rechargeBcm - official.recharge_bcm) +
      Math.abs(computed.extractableBcm - official.extractable_bcm) +
      Math.abs(computed.extractionBcm - official.extraction_bcm);
    const stageDiff = Math.abs(computed.stagePct - official.stage_pct);
    matchesOfficial = diff <= 0.06 && stageDiff <= 0.05;
  }

  return {
    year,
    official: official
      ? {
          rechargeBcm: official.recharge_bcm,
          extractableBcm: official.extractable_bcm,
          extractionBcm: official.extraction_bcm,
          stagePct: official.stage_pct,
        }
      : null,
    computed,
    matchesOfficial,
  };
}

export function getTalukas(districtId, rawYear) {
  const year = parseYear(rawYear);
  const db = getDb();

  const district = db
    .prepare(
      "SELECT id, name FROM assessment_unit WHERE unit_key = ? AND unit_level = 'district'",
    )
    .get(districtId);
  if (!district) throw new AppError(404, `Unknown district: ${districtId}`);

  const rows = db
    .prepare(
      `
    SELECT u.unit_key, u.name, u.source_name, uc.category, uc.serial_in_source
    FROM assessment_unit u
    LEFT JOIN unit_category uc ON uc.unit_id = u.id AND uc.year_label = ?
    WHERE u.parent_id = ?
    ORDER BY u.name
  `,
    )
    .all(year, district.id);

  return rows
    .map((r) => ({
      unitKey: r.unit_key,
      name: r.name,
      sourceName: r.source_name,
      district: { id: districtId, name: district.name },
      category: r.category,
      serialInSource: r.serial_in_source,
    }))
    .sort((a, b) => {
      const diff =
        (SEVERITY_ORDER[a.category] || 9) - (SEVERITY_ORDER[b.category] || 9);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });
}

export function getAreaOfFocus(rawYear, include = "") {
  const year = parseYear(rawYear);
  const db = getDb();

  const categories = ["Over-Exploited"];
  if (include) {
    include.split(",").forEach((c) => {
      const lower = c.trim().toLowerCase();
      if (lower === "critical") categories.push("Critical");
      if (lower === "saline") categories.push("Saline");
    });
  }

  const placeholders = categories.map(() => "?").join(",");
  const rows = db
    .prepare(
      `
    SELECT u.unit_key, u.name, u.source_name, uc.category, p.unit_key as district_key, p.name as district_name
    FROM unit_category uc
    JOIN assessment_unit u ON u.id = uc.unit_id
    JOIN assessment_unit p ON p.id = u.parent_id
    WHERE uc.year_label = ? AND uc.category IN (${placeholders})
    ORDER BY u.name
  `,
    )
    .all(year, ...categories);

  return rows.map((r) => ({
    unitKey: r.unit_key,
    name: r.name,
    sourceName: r.source_name,
    district: { id: r.district_key, name: r.district_name },
    category: r.category,
  }));
}

export function getUnitCounts(rawYear) {
  const db = getDb();

  if (!rawYear) {
    const years = db
      .prepare(
        "SELECT year_label FROM assessment_year WHERE has_taluka = 1 ORDER BY year_label",
      )
      .all();
    return years.map((y) => getUnitCountsForYear(db, y.year_label));
  }

  return getUnitCountsForYear(db, parseYear(rawYear));
}

function getUnitCountsForYear(db, year) {
  const rows = db
    .prepare(
      `
    SELECT category, COUNT(*) as n FROM unit_category WHERE year_label = ? GROUP BY category
  `,
    )
    .all(year);

  const counts = {
    Safe: 0,
    "Semi-Critical": 0,
    Critical: 0,
    "Over-Exploited": 0,
    Saline: 0,
  };
  rows.forEach((r) => {
    counts[r.category] = r.n;
  });
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const expectedRows = db
    .prepare(
      "SELECT category, n FROM expected_unit_counts WHERE year_label = ?",
    )
    .all(year);
  const expected = expectedRows.length > 0 ? {} : null;
  if (expected)
    expectedRows.forEach((r) => {
      expected[r.category] = r.n;
    });

  const verified = db
    .prepare("SELECT taluka_verified FROM assessment_year WHERE year_label = ?")
    .get(year);

  return {
    year,
    total,
    counts,
    expected,
    verified: verified ? !!verified.taluka_verified : false,
  };
}

export function getUnitTimeline(unitKey) {
  const db = getDb();
  const unit = db
    .prepare(
      "SELECT id, unit_key, name FROM assessment_unit WHERE unit_key = ?",
    )
    .get(unitKey);
  if (!unit) throw new AppError(404, `Unknown unit: ${unitKey}`);

  const years = db
    .prepare(
      "SELECT year_label FROM assessment_year WHERE has_taluka = 1 ORDER BY year_label",
    )
    .all();
  const timeline = years.map((y) => {
    const row = db
      .prepare(
        "SELECT category FROM unit_category WHERE unit_id = ? AND year_label = ?",
      )
      .get(unit.id, y.year_label);
    return {
      year: y.year_label,
      category: row ? row.category : null,
      present: !!row,
    };
  });

  const district = db
    .prepare(
      `
    SELECT p.unit_key, p.name FROM assessment_unit p
    JOIN assessment_unit u ON u.parent_id = p.id
    WHERE u.id = ?
  `,
    )
    .get(unit.id);

  return {
    unitKey: unit.unit_key,
    name: unit.name,
    district: district ? { id: district.unit_key, name: district.name } : null,
    timeline,
  };
}
