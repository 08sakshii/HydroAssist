import { SEVERITY_ORDER, LIST_UNITS_LIMIT } from "./config.js";

const HAM_PER_BCM = 100000;
const toBcm = (ham) => Math.round((ham / HAM_PER_BCM) * 1000) / 1000;

function fmtHam(ham) {
  return Number(ham).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}
function fmtPct(n) {
  return `${Number(n).toFixed(2)}%`;
}

function getDistrictRow(db, districtKey, year) {
  return db
    .prepare(
      `
    SELECT u.id, u.unit_key, u.name, u.source_name, da.*
    FROM district_assessment da
    JOIN assessment_unit u ON u.id = da.unit_id
    WHERE u.unit_key = ? AND da.year_label = ?
  `,
    )
    .get(districtKey, year);
}

function getCategoryCountsForDistrict(db, districtKey, year) {
  return db
    .prepare(
      `
    SELECT uc.category, COUNT(*) AS n
    FROM unit_category uc
    JOIN assessment_unit u ON u.id = uc.unit_id
    JOIN assessment_unit p ON p.id = u.parent_id
    WHERE p.unit_key = ? AND uc.year_label = ?
    GROUP BY uc.category
  `,
    )
    .all(districtKey, year);
}

export function handleDistrictStatus({ db, districtKey, year, language }) {
  const row = getDistrictRow(db, districtKey, year);
  if (!row) {
    return {
      answer: `No district data for ${districtKey} in ${year}.`,
      facts: [],
      sources: [
        {
          label: "CGWB / INGRES",
          year,
          dataset: "district_assessment",
          verified: false,
        },
      ],
      slots: { district: districtKey, year },
      followUps: [`Which years have data for ${districtKey}?`],
    };
  }
  const counts = getCategoryCountsForDistrict(db, districtKey, year);
  const facts = [
    {
      key: "stage",
      label: "Stage of extraction",
      value: Number(row.stage_pct_computed),
      unit: "%",
      display: fmtPct(row.stage_pct_computed),
    },
    {
      key: "category",
      label: "Category",
      value: row.category_by_stage,
      unit: "",
      display: row.category_by_stage,
    },
    {
      key: "recharge",
      label: "Total recharge",
      value: toBcm(row.recharge_total_ham),
      unit: "BCM",
      display: `${toBcm(row.recharge_total_ham)} BCM`,
    },
    {
      key: "extractable",
      label: "Extractable resource",
      value: toBcm(row.extractable_ham),
      unit: "BCM",
      display: `${toBcm(row.extractable_ham)} BCM`,
    },
    {
      key: "extraction",
      label: "Total extraction",
      value: toBcm(row.extraction_total_ham),
      unit: "BCM",
      display: `${toBcm(row.extraction_total_ham)} BCM`,
    },
  ];
  const answer =
    `${row.name} (${year}) is ${row.category_by_stage} with a stage of extraction of ${fmtPct(row.stage_pct_computed)}. ` +
    `Extractable resource: ${toBcm(row.extractable_ham)} BCM; extraction: ${toBcm(row.extraction_total_ham)} BCM. ` +
    (counts.length
      ? `Units by category: ${counts.map((c) => `${c.category} ${c.n}`).join(", ")}.`
      : `Taluka categories are not available for ${year}.`);
  return {
    answer,
    facts,
    sources: [
      {
        label: "CGWB / INGRES",
        year,
        dataset: "district_assessment + unit_category",
        verified: !!row.verified,
      },
    ],
    slots: { district: districtKey, year },
    followUps: [
      `Compare ${row.name} with another district`,
      `Which talukas in ${row.name} need attention?`,
    ],
  };
}

export function handleListUnits({ db, districtKey, category, year, language }) {
  const params = [year];
  let sql = `
    SELECT u.unit_key, u.name, p.unit_key AS district_key, p.name AS district_name, uc.category
    FROM unit_category uc
    JOIN assessment_unit u ON u.id = uc.unit_id
    JOIN assessment_unit p ON p.id = u.parent_id
    WHERE uc.year_label = ?
  `;
  if (districtKey) {
    sql += ` AND p.unit_key = ?`;
    params.push(districtKey);
  }
  if (category) {
    sql += ` AND uc.category = ?`;
    params.push(category);
  }
  sql += ` ORDER BY CASE uc.category WHEN 'Over-Exploited' THEN 1 WHEN 'Critical' THEN 2 WHEN 'Semi-Critical' THEN 3 WHEN 'Saline' THEN 4 ELSE 5 END, u.name`;
  const rows = db.prepare(sql).all(...params);

  if (rows.length === 0) {
    return {
      answer: `No units match that filter for ${year}.`,
      facts: [],
      sources: [
        {
          label: "CGWB / INGRES",
          year,
          dataset: "unit_category",
          verified: false,
        },
      ],
      slots: {
        district: districtKey || null,
        category: category || null,
        year,
      },
      followUps: [`List Over-Exploited units for ${year}`],
    };
  }
  const shown = rows.slice(0, LIST_UNITS_LIMIT);
  const total = rows.length;
  const listText = shown
    .map((r) => `${r.name} (${r.district_name})`)
    .join(", ");
  const answer =
    `${total} unit(s) match in ${year}${category ? ` with category ${category}` : ""}. ` +
    (total > LIST_UNITS_LIMIT
      ? `Showing the first ${LIST_UNITS_LIMIT}: ${listText}.`
      : listText + ".");
  return {
    answer,
    facts: [
      {
        key: "count",
        label: "Matching units",
        value: total,
        unit: "",
        display: String(total),
      },
    ],
    sources: [
      {
        label: "CGWB / INGRES",
        year,
        dataset: "unit_category",
        verified: true,
      },
    ],
    slots: {
      district: districtKey || null,
      category: category || null,
      year,
      shownUnits: shown.map((r) => r.unit_key),
    },
    followUps: [
      `Which of these were Critical in 2022?`,
      `Tell me about ${shown[0].name}`,
    ],
  };
}

export function handleUnitLookup({ db, unitKey, year, language }) {
  const unit = db
    .prepare(
      "SELECT id, unit_key, name, unit_level, parent_id FROM assessment_unit WHERE unit_key = ?",
    )
    .get(unitKey);
  if (!unit) {
    return {
      answer: `I could not find a unit called "${unitKey}".`,
      facts: [],
      sources: [],
      slots: { unit: unitKey, year },
      followUps: [],
    };
  }
  const cat = db
    .prepare(
      "SELECT category FROM unit_category WHERE unit_id = ? AND year_label = ?",
    )
    .get(unit.id, year);
  if (!cat) {
    return {
      answer: `No category is recorded for ${unit.name} in ${year}.`,
      facts: [],
      sources: [
        {
          label: "CGWB / INGRES",
          year,
          dataset: "unit_category",
          verified: false,
        },
      ],
      slots: { unit: unitKey, year },
      followUps: [`Show the timeline for ${unit.name}`],
    };
  }
  const answer = `${unit.name} in ${year} is categorized as ${cat.category}. Only the category is available at taluka level; stage, recharge, and extraction are not published for talukas.`;
  return {
    answer,
    facts: [
      {
        key: "category",
        label: "Category",
        value: cat.category,
        unit: "",
        display: cat.category,
      },
    ],
    sources: [
      {
        label: "CGWB / INGRES",
        year,
        dataset: "unit_category",
        verified: true,
      },
    ],
    slots: { unit: unitKey, year },
    followUps: [
      `Show the timeline for ${unit.name}`,
      `Compare with the district average`,
    ],
  };
}

export function handleUnitTimeline({ db, unitKey, language }) {
  const unit = db
    .prepare(
      "SELECT id, unit_key, name FROM assessment_unit WHERE unit_key = ?",
    )
    .get(unitKey);
  if (!unit) {
    return {
      answer: `I could not find a unit called "${unitKey}".`,
      facts: [],
      sources: [],
      slots: { unit: unitKey },
      followUps: [],
    };
  }
  const years = db
    .prepare(
      "SELECT year_label FROM assessment_year WHERE has_taluka = 1 ORDER BY year_label",
    )
    .all();
  const rows = years.map((y) => {
    const c = db
      .prepare(
        "SELECT category FROM unit_category WHERE unit_id = ? AND year_label = ?",
      )
      .get(unit.id, y.year_label);
    return { year: y.year_label, category: c ? c.category : null };
  });
  const timeline = rows
    .map((r) => `${r.year}: ${r.category || "not in the list"}`)
    .join("; ");
  return {
    answer: `${unit.name} category by year — ${timeline}.`,
    facts: rows
      .filter((r) => r.category)
      .map((r) => ({
        key: `y_${r.year}`,
        label: r.year,
        value: r.category,
        unit: "",
        display: r.category,
      })),
    sources: [
      {
        label: "CGWB / INGRES",
        year: "2017–2025",
        dataset: "unit_category",
        verified: true,
      },
    ],
    slots: { unit: unitKey },
    followUps: [
      `Which year was ${unit.name} first Critical or Over-Exploited?`,
    ],
  };
}

export function handleUnitCounts({ db, year, language }) {
  const rows = db
    .prepare(
      "SELECT category, COUNT(*) AS n FROM unit_category WHERE year_label = ? GROUP BY category",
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
  if (total === 0) {
    return {
      answer: `No unit category data is available for ${year}.`,
      facts: [],
      sources: [],
      slots: { year },
      followUps: [`List unit counts for 2024`],
    };
  }
  const answer =
    `In ${year}, Maharashtra has ${total} assessment units: ` +
    `Safe ${counts.Safe}, Semi-Critical ${counts["Semi-Critical"]}, Critical ${counts.Critical}, ` +
    `Over-Exploited ${counts["Over-Exploited"]}, Saline ${counts.Saline}.`;
  const facts = [
    { key: "year", label: "Year", value: year, unit: "", display: year },
    {
      key: "total",
      label: "Total units",
      value: total,
      unit: "",
      display: String(total),
    },
    {
      key: "safe",
      label: "Safe",
      value: counts.Safe,
      unit: "",
      display: String(counts.Safe),
    },
    {
      key: "semi",
      label: "Semi-Critical",
      value: counts["Semi-Critical"],
      unit: "",
      display: String(counts["Semi-Critical"]),
    },
    {
      key: "critical",
      label: "Critical",
      value: counts.Critical,
      unit: "",
      display: String(counts.Critical),
    },
    {
      key: "over",
      label: "Over-Exploited",
      value: counts["Over-Exploited"],
      unit: "",
      display: String(counts["Over-Exploited"]),
    },
    {
      key: "saline",
      label: "Saline",
      value: counts.Saline,
      unit: "",
      display: String(counts.Saline),
    },
  ];
  return {
    answer,
    facts,
    sources: [
      {
        label: "CGWB / INGRES",
        year,
        dataset: "unit_category",
        verified: year !== "GWRA-2025",
      },
    ],
    slots: { year },
    followUps: [
      `List Over-Exploited talukas for ${year}`,
      `Compare 2024 and 2025`,
    ],
  };
}

export function handleExplainTerm({ db, term, language, glossary }) {
  const entry = glossary.find(
    (g) => g.term.toLowerCase() === term.toLowerCase(),
  );
  if (!entry) {
    return {
      answer: `I do not have a definition for "${term}".`,
      facts: [],
      sources: [],
      slots: { term },
      followUps: ["Explain stage of extraction", "What is Over-Exploited?"],
    };
  }
  const isTranslated = language !== "en";
  return {
    answer: entry.definition,
    facts: [],
    sources: [
      {
        label: "HydroAssist glossary",
        year: "n/a",
        dataset: "glossary",
        verified: true,
      },
    ],
    slots: { term },
    warning: isTranslated ? "machine_translated" : null,
    followUps: ["Explain stage of extraction", "What is Over-Exploited?"],
  };
}

export function handleImprovementArithmetic({
  db,
  districtKey,
  year,
  language,
}) {
  const row = getDistrictRow(db, districtKey, year);
  if (!row)
    return {
      answer: `No district data for ${districtKey} in ${year}.`,
      facts: [],
      sources: [],
      slots: { district: districtKey, year },
      followUps: [],
    };
  const stage = row.stage_pct_computed;
  let target;
  if (stage > 100) target = 100;
  else if (stage > 90) target = 90;
  else if (stage > 70) target = 70;
  else
    return {
      answer: `${row.name} is already in the Safe category; no reduction is needed.`,
      facts: [],
      sources: [],
      slots: { district: districtKey, year },
      followUps: [],
    };
  const extractable = row.extractable_ham;
  const extraction = row.extraction_total_ham;
  const neededExtraction = (target / 100) * extractable;
  const reductionHam = extraction - neededExtraction;
  const reductionPct = (reductionHam / extraction) * 100;
  const answer =
    `To reach ${target}% stage of extraction (the next better category), with recharge and natural discharges unchanged, ` +
    `${row.name} would need to reduce extraction by ${fmtHam(reductionHam)} ham (about ${reductionPct.toFixed(1)}% of current extraction). ` +
    `This is an illustration of the arithmetic, not a plan or a forecast.`;
  return {
    answer,
    facts: [
      {
        key: "reduction_ham",
        label: "Reduction needed",
        value: reductionHam,
        unit: "ham",
        display: fmtHam(reductionHam),
      },
      {
        key: "reduction_pct",
        label: "Share of current extraction",
        value: Number(reductionPct.toFixed(1)),
        unit: "%",
        display: `${reductionPct.toFixed(1)}%`,
      },
    ],
    sources: [
      {
        label: "CGWB / INGRES",
        year,
        dataset: "district_assessment",
        verified: !!row.verified,
      },
    ],
    slots: { district: districtKey, year },
    followUps: [
      `What is ${row.name}'s stage of extraction?`,
      "Explain how stage is calculated",
    ],
  };
}
