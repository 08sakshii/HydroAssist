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

// Helper to build facts for category counts
function buildCategoryFacts(counts) {
  return counts.map((c) => ({
    key: `count_${c.category.toLowerCase().replace(/[^a-z]+/g, "_")}`,
    label: `${c.category} talukas`,
    value: c.n,
    unit: "",
    display: String(c.n),
  }));
}

// ---------- district_status ----------
export function handleDistrictStatus({ db, districtKey, year, language, t }) {
  const row = getDistrictRow(db, districtKey, year);
  if (!row) {
    return {
      answer: t(language, "district_status.no_data", {
        district: districtKey,
        year,
      }),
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
      followUps: [
        t(language, "district_status.followup_compare", { name: districtKey }),
      ],
    };
  }
  const counts = getCategoryCountsForDistrict(db, districtKey, year);
  const facts = [
    { key: "year", label: "Year", value: year, unit: "", display: year },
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
    ...buildCategoryFacts(counts),
  ];
  const countsText = counts.map((c) => `${c.category} ${c.n}`).join(", ");
  const answer =
    t(language, "district_status.answer", {
      name: row.name,
      year,
      category: row.category_by_stage,
      stage: fmtPct(row.stage_pct_computed),
      extractable: toBcm(row.extractable_ham),
      extraction: toBcm(row.extraction_total_ham),
    }) +
    " " +
    (counts.length
      ? t(language, "district_status.counts", { counts: countsText })
      : t(language, "district_status.no_counts", { year }));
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
      t(language, "district_status.followup_compare", { name: row.name }),
      t(language, "district_status.followup_attention", { name: row.name }),
    ],
  };
}

// ---------- list_units ----------
export function handleListUnits({
  db,
  districtKey,
  category,
  year,
  language,
  t,
}) {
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
      answer: t(language, "list_units.no_data", { year }),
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
      followUps: [t(language, "list_units.followup_oe", { year })],
    };
  }
  const shown = rows.slice(0, LIST_UNITS_LIMIT);
  const total = rows.length;
  const listText = shown
    .map((r) => `${r.name} (${r.district_name})`)
    .join(", ");
  const categoryPart = category
    ? t(language, "list_units.category_part", { category })
    : "";
  const answer =
    t(language, "list_units.answer_n", {
      total,
      year,
      category_part: categoryPart,
    }) +
    " " +
    (total > LIST_UNITS_LIMIT
      ? t(language, "list_units.answer_showing", {
          limit: LIST_UNITS_LIMIT,
          list: listText,
        })
      : listText + ".");
  return {
    answer,
    facts: [
      { key: "year", label: "Year", value: year, unit: "", display: year },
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
      t(language, "list_units.followup_critical"),
      t(language, "list_units.followup_tell", { name: shown[0].name }),
    ],
  };
}

// ---------- unit_lookup ----------
export function handleUnitLookup({ db, unitKey, year, language, t }) {
  const unit = db
    .prepare(
      "SELECT id, unit_key, name, unit_level, parent_id FROM assessment_unit WHERE unit_key = ?",
    )
    .get(unitKey);
  if (!unit) {
    return {
      answer: t(language, "unit_lookup.not_found", { unit: unitKey }),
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
      answer: t(language, "unit_lookup.no_category", {
        name: unit.name,
        year,
      }),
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
      followUps: [
        t(language, "unit_lookup.followup_timeline", { name: unit.name }),
      ],
    };
  }
  const answer = t(language, "unit_lookup.answer", {
    name: unit.name,
    year,
    category: cat.category,
  });
  return {
    answer,
    facts: [
      { key: "year", label: "Year", value: year, unit: "", display: year },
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
      t(language, "unit_lookup.followup_timeline", { name: unit.name }),
      t(language, "unit_lookup.followup_compare"),
    ],
  };
}

// ---------- unit_timeline ----------
export function handleUnitTimeline({ db, unitKey, language, t }) {
  const unit = db
    .prepare(
      "SELECT id, unit_key, name FROM assessment_unit WHERE unit_key = ?",
    )
    .get(unitKey);
  if (!unit) {
    return {
      answer: t(language, "unit_timeline.not_found", { unit: unitKey }),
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
  const notInList = t(language, "unit_timeline.not_in_list");
  const timeline = rows
    .map((r) => `${r.year}: ${r.category || notInList}`)
    .join("; ");
  return {
    answer: t(language, "unit_timeline.answer", {
      name: unit.name,
      timeline,
    }),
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
      t(language, "unit_timeline.followup_first", { name: unit.name }),
    ],
  };
}

// ---------- unit_counts ----------
export function handleUnitCounts({ db, year, language, t }) {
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
      answer: t(language, "unit_counts.no_data", { year }),
      facts: [],
      sources: [],
      slots: { year },
      followUps: [t(language, "unit_counts.followup_compare")],
    };
  }
  const answer = t(language, "unit_counts.answer", {
    year,
    total,
    safe: counts.Safe,
    semi: counts["Semi-Critical"],
    critical: counts.Critical,
    over: counts["Over-Exploited"],
    saline: counts.Saline,
  });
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
      t(language, "unit_counts.followup_oe", { year }),
      t(language, "unit_counts.followup_compare"),
    ],
  };
}

// ---------- explain_term ----------
export function handleExplainTerm({ db, term, language, glossary, t }) {
  if (!term) {
    return {
      answer: t(language, "explain_term.ask"),
      facts: [],
      sources: [],
      slots: {},
      followUps: [
        t(language, "explain_term.followup_stage"),
        t(language, "explain_term.followup_oe"),
      ],
    };
  }
  const entry = (glossary || []).find(
    (g) => g.term.toLowerCase() === term.toLowerCase(),
  );
  if (!entry) {
    const known = (glossary || []).map((g) => g.term).join(", ");
    return {
      answer: t(language, "explain_term.not_found", { term, known }),
      facts: [],
      sources: [],
      slots: { term },
      followUps: [
        t(language, "explain_term.followup_stage"),
        t(language, "explain_term.followup_oe"),
      ],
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
    followUps: [
      t(language, "explain_term.followup_stage"),
      t(language, "explain_term.followup_oe"),
    ],
  };
}

// ---------- explain_status ----------
export function handleExplainStatus({
  db,
  districtKey,
  unitKey,
  subject,
  year,
  language,
  t,
  lower,
}) {
  let district = districtKey;
  let unitName = null;
  const unitKeyToUse = unitKey || subject;
  if (unitKeyToUse) {
    const u = db
      .prepare(
        "SELECT id, unit_key, name, unit_level, parent_id FROM assessment_unit WHERE unit_key = ?",
      )
      .get(unitKeyToUse);
    if (u && u.unit_level === "taluka") {
      unitName = u.name;
      if (!district) {
        const p = db
          .prepare("SELECT unit_key FROM assessment_unit WHERE id = ?")
          .get(u.parent_id);
        if (p) district = p.unit_key;
      }
    } else if (u && u.unit_level === "district") {
      district = u.unit_key;
    }
  }
  const row = district ? getDistrictRow(db, district, year) : null;
  if (!row) {
    return {
      answer: t(language, "explain_status.no_data", {
        district: district || "that subject",
        year,
      }),
      facts: [],
      sources: [],
      slots: { district: district || null, year },
      followUps: [],
    };
  }

  const stage = row.stage_pct_computed;
  const recharge = row.recharge_total_ham;
  const extraction = row.extraction_total_ham;
  const rainfallShare =
    recharge > 0 ? (row.recharge_monsoon_rainfall_ham / recharge) * 100 : 0;
  const irrigationShare =
    extraction > 0 ? (row.extraction_irrigation_ham / extraction) * 100 : 0;
  const domesticShare =
    extraction > 0 ? (row.extraction_domestic_ham / extraction) * 100 : 0;
  const industrialShare =
    extraction > 0 ? (row.extraction_industrial_ham / extraction) * 100 : 0;

  const counts = getCategoryCountsForDistrict(db, district, year);
  const countText = counts.length
    ? counts.map((c) => `${c.category} ${c.n}`).join(", ")
    : "taluka categories not available";

  const subjectNote = unitName
    ? t(language, "explain_status.taluka_note", {
        unitName,
        district: row.name,
      })
    : "";

  // False-premise check: user asks "why is X <category>?" but district may
  // not be in that category. Handles Critical and Over-Exploited (item 3).
  const premiseCategory = /\bover[- ]?exploited\b/.test(lower || "")
    ? "Over-Exploited"
    : /\bcritical\b/.test(lower || "")
      ? "Critical"
      : null;
  let premiseNote = "";
  if (premiseCategory && row.category_by_stage !== premiseCategory) {
    const matchingTalukas = db
      .prepare(
        `SELECT u.name FROM unit_category uc
         JOIN assessment_unit u ON u.id = uc.unit_id
         JOIN assessment_unit p ON p.id = u.parent_id
         WHERE p.unit_key = ? AND uc.year_label = ? AND uc.category = ?
         ORDER BY u.name`,
      )
      .all(district, year, premiseCategory);
    const names = matchingTalukas.map((r) => r.name).join(", ");
    premiseNote = `${row.name} district is ${row.category_by_stage} at ${fmtPct(
      row.stage_pct_computed,
    )} stage; ${
      names
        ? `these talukas are ${premiseCategory}: ${names}. `
        : `no taluka in ${row.name} is ${premiseCategory} in ${year}. `
    }`;
  }

  const baseAnswer = t(language, "explain_status.answer", {
    subjectNote,
    name: row.name,
    year,
    stage: fmtPct(stage),
    category: row.category_by_stage,
    irrigation: irrigationShare.toFixed(1),
    domestic: domesticShare.toFixed(1),
    industrial: industrialShare.toFixed(1),
    rainfall: rainfallShare.toFixed(1),
    counts: countText,
  });

  const answer = `${premiseNote}${baseAnswer}`;

  return {
    answer,
    facts: [
      { key: "year", label: "Year", value: year, unit: "", display: year },
      {
        key: "stage",
        label: "Stage",
        value: Number(stage),
        unit: "%",
        display: fmtPct(stage),
      },
      {
        key: "irrigation_share",
        label: "Irrigation share",
        value: Number(irrigationShare.toFixed(1)),
        unit: "%",
        display: `${irrigationShare.toFixed(1)}%`,
      },
      {
        key: "rainfall_share",
        label: "Rainfall recharge share",
        value: Number(rainfallShare.toFixed(1)),
        unit: "%",
        display: `${rainfallShare.toFixed(1)}%`,
      },
      ...buildCategoryFacts(counts),
    ],
    sources: [
      {
        label: "CGWB / INGRES",
        year,
        dataset: "district_assessment",
        verified: !!row.verified,
      },
    ],
    slots: { district, year },
    followUps: [
      t(language, "explain_status.followup_improve", { name: row.name }),
      t(language, "explain_status.followup_compare", { name: row.name }),
    ],
  };
}

// ---------- improvement_arithmetic ----------
export function handleImprovementArithmetic({
  db,
  districtKey,
  unitKey,
  subject,
  year,
  language,
  t,
}) {
  // If only a taluka is named, resolve its parent district so we can show
  // the district's figures labelled as the DISTRICT's (item 2).
  if (!districtKey) {
    const uKey =
      unitKey || (subject && subject !== districtKey ? subject : null);
    if (uKey) {
      const parent = db
        .prepare(
          `SELECT p.unit_key AS district_key
             FROM assessment_unit u
             JOIN assessment_unit p ON p.id = u.parent_id
            WHERE u.unit_key = ? AND u.unit_level = 'taluka'`,
        )
        .get(uKey);
      if (parent?.district_key) districtKey = parent.district_key;
    }
  }

  const row = getDistrictRow(db, districtKey, year);
  if (!row) {
    return {
      answer: t(language, "improvement_arithmetic.no_data", {
        district: districtKey,
        year,
      }),
      facts: [],
      sources: [],
      slots: { district: districtKey, year },
      followUps: [],
    };
  }

  let unitName = null;
  let unitCategory = null;
  const unitKeyToUse =
    unitKey || (subject && subject !== districtKey ? subject : null);
  if (unitKeyToUse) {
    const u = db
      .prepare(
        "SELECT id, unit_key, name, unit_level FROM assessment_unit WHERE unit_key = ?",
      )
      .get(unitKeyToUse);
    if (u && u.unit_level === "taluka") {
      unitName = u.name;
      const c = db
        .prepare(
          "SELECT category FROM unit_category WHERE unit_id = ? AND year_label = ?",
        )
        .get(u.id, year);
      if (c) unitCategory = c.category;
    }
  }

  const stage = row.stage_pct_computed;
  let target;
  if (stage > 100) target = 100;
  else if (stage > 90) target = 90;
  else if (stage > 70) target = 70;
  else target = null;

  if (unitName) {
    const talukaLine = unitCategory
      ? t(language, "improvement_arithmetic.taluka_line", {
          unitName,
          category: unitCategory,
          year,
        })
      : t(language, "improvement_arithmetic.taluka_no_category", {
          unitName,
          year,
        });
    const districtLine =
      target === null
        ? t(language, "improvement_arithmetic.safe_district", {
            name: row.name,
            stage: fmtPct(stage),
          })
        : t(language, "improvement_arithmetic.need_district", {
            name: row.name,
            category: row.category_by_stage,
            stage: fmtPct(stage),
            target,
          });
    const note = t(language, "improvement_arithmetic.taluka_note");
    const answer = `${talukaLine}${note} ${districtLine}`;
    return {
      answer,
      facts: [
        { key: "year", label: "Year", value: year, unit: "", display: year },
        ...(unitCategory
          ? [
              {
                key: "taluka_category",
                label: `${unitName} category`,
                value: unitCategory,
                unit: "",
                display: unitCategory,
              },
            ]
          : []),
        {
          key: "stage",
          label: `${row.name} stage`,
          value: Number(stage),
          unit: "%",
          display: fmtPct(stage),
        },
      ],
      sources: [
        {
          label: "CGWB / INGRES",
          year,
          dataset: "district_assessment + unit_category",
          verified: !!row.verified,
        },
      ],
      slots: { district: districtKey, unit: unitKeyToUse, year },
      followUps: [
        t(language, "improvement_arithmetic.followup_stage", {
          name: row.name,
        }),
        unitName
          ? t(language, "improvement_arithmetic.followup_category", {
              unitName,
            })
          : t(language, "improvement_arithmetic.followup_explain"),
      ],
    };
  }

  if (target === null) {
    return {
      answer: t(language, "improvement_arithmetic.already_safe", {
        name: row.name,
        stage: fmtPct(stage),
      }),
      facts: [
        { key: "year", label: "Year", value: year, unit: "", display: year },
        {
          key: "stage",
          label: "Stage",
          value: Number(stage),
          unit: "%",
          display: fmtPct(stage),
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
        t(language, "improvement_arithmetic.followup_stage", {
          name: row.name,
        }),
        t(language, "improvement_arithmetic.followup_explain"),
      ],
    };
  }

  const extractable = row.extractable_ham;
  const extraction = row.extraction_total_ham;
  const neededExtraction = (target / 100) * extractable;
  const reductionHam = extraction - neededExtraction;
  const reductionPct = (reductionHam / extraction) * 100;

  const answer = t(language, "improvement_arithmetic.answer", {
    target,
    name: row.name,
    reduction: fmtHam(reductionHam),
    reductionPct: reductionPct.toFixed(1),
  });

  return {
    answer,
    facts: [
      { key: "year", label: "Year", value: year, unit: "", display: year },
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
      t(language, "improvement_arithmetic.followup_stage", {
        name: row.name,
      }),
      t(language, "improvement_arithmetic.followup_explain"),
    ],
  };
}

// ---------- compare_districts ----------
export function handleCompareDistricts({
  db,
  districtKeys,
  year,
  language,
  t,
}) {
  if (!districtKeys || districtKeys.length < 2) {
    return {
      answer: t(language, "compare.need_two"),
      facts: [],
      sources: [],
      slots: {},
      followUps: [],
    };
  }
  const rows = districtKeys.map((k) => getDistrictRow(db, k, year));
  const missing = districtKeys.filter((k, i) => !rows[i]);
  const present = rows.filter(Boolean);
  if (present.length < 2) {
    return {
      answer: t(language, "compare.not_enough", {
        year,
        missing: missing.join(", "),
      }),
      facts: [],
      sources: [
        {
          label: "CGWB / INGRES",
          year,
          dataset: "district_assessment",
          verified: false,
        },
      ],
      slots: { districts: districtKeys, year },
      followUps: [],
    };
  }
  const lines = present
    .map((r) =>
      t(language, "compare.line", {
        name: r.name,
        category: r.category_by_stage,
        stage: fmtPct(r.stage_pct_computed),
        recharge: toBcm(r.recharge_total_ham),
        extraction: toBcm(r.extraction_total_ham),
      }),
    )
    .join("; ");
  const stages = present.map((r) => r.stage_pct_computed);
  const maxStage = Math.max(...stages);
  const minStage = Math.min(...stages);
  const gap = +(maxStage - minStage).toFixed(2);
  const top = present.find((r) => r.stage_pct_computed === maxStage);
  const bottom = present.find((r) => r.stage_pct_computed === minStage);
  const missingNote = missing.length
    ? t(language, "compare.missing_note", {
        missing: missing.join(", "),
        year,
      })
    : "";
  const answer =
    t(language, "compare.answer", {
      year,
      lines,
      gap,
      top: top.name,
      topStage: fmtPct(maxStage),
      bottom: bottom.name,
      bottomStage: fmtPct(minStage),
    }) + missingNote;
  return {
    answer,
    facts: [
      { key: "year", label: "Year", value: year, unit: "", display: year },
      ...present.map((r) => ({
        key: `stage_${r.unit_key}`,
        label: `${r.name} stage`,
        value: Number(r.stage_pct_computed),
        unit: "%",
        display: fmtPct(r.stage_pct_computed),
      })),
    ],
    sources: [
      {
        label: "CGWB / INGRES",
        year,
        dataset: "district_assessment",
        verified: present.every((r) => r.verified),
      },
    ],
    slots: { districts: districtKeys, year },
    followUps: [
      t(language, "compare.followup_status", { name: present[0].name }),
      t(language, "compare.followup_improve", { name: top.name }),
    ],
  };
}

// ---------- trend_state ----------
export function handleTrendState({ db, year, language, t }) {
  const years = db
    .prepare(
      "SELECT year_label, district_verified FROM assessment_year WHERE has_district = 1 ORDER BY year_label",
    )
    .all();
  const rows = years.map((y) => {
    const tot = db
      .prepare(
        "SELECT SUM(recharge_total_ham) AS r, SUM(extractable_ham) AS e, SUM(extraction_total_ham) AS x FROM district_assessment WHERE year_label = ?",
      )
      .get(y.year_label);
    const official = db
      .prepare(
        "SELECT recharge_bcm, extractable_bcm, extraction_bcm, stage_pct FROM expected_state_total WHERE year_label = ?",
      )
      .get(y.year_label);
    return {
      year: y.year_label,
      verified: !!y.district_verified,
      computedStage: tot?.e > 0 ? +((tot.x / tot.e) * 100).toFixed(2) : null,
      officialStage: official ? official.stage_pct : null,
    };
  });
  const parts = rows.map(
    (r) =>
      t(language, "trend_state.part", {
        year: r.year,
        stage: r.officialStage ?? r.computedStage,
      }) + (r.verified ? "" : t(language, "trend_state.unverified")),
  );
  const answer = t(language, "trend_state.answer", { parts: parts.join("; ") });
  return {
    answer,
    facts: rows.map((r) => ({
      key: `stage_${r.year}`,
      label: r.year,
      value: r.officialStage ?? r.computedStage,
      unit: "%",
      display: `${r.officialStage ?? r.computedStage}%`,
    })),
    sources: [
      {
        label: "CGWB / INGRES",
        year: "2017–2025",
        dataset: "district_assessment + expected_state_total",
        verified: true,
      },
    ],
    slots: {},
    followUps: [
      t(language, "trend_state.followup_highest"),
      t(language, "trend_state.followup_compare"),
    ],
  };
}

// ---------- trend_district ----------
export function handleTrendDistrict({ db, districtKey, language, t }) {
  const years = db
    .prepare(
      "SELECT year_label, district_verified FROM assessment_year WHERE has_district = 1 ORDER BY year_label",
    )
    .all();
  const rows = years.map((y) => {
    const r = getDistrictRow(db, districtKey, y.year_label);
    return {
      year: y.year_label,
      stage: r ? r.stage_pct_computed : null,
      verified: !!y.district_verified,
    };
  });
  const present = rows.filter((r) => r.stage !== null);
  if (present.length === 0) {
    return {
      answer: t(language, "trend_district.no_data", { district: districtKey }),
      facts: [],
      sources: [],
      slots: { district: districtKey },
      followUps: [],
    };
  }
  const first = getDistrictRow(db, districtKey, present[0].year);
  const notInData = t(language, "trend_district.not_in_data");
  const parts = rows.map((r) =>
    r.stage === null
      ? `${r.year}: ${notInData}`
      : `${r.year}: ${r.stage}%${r.verified ? "" : t(language, "trend_state.unverified")}`,
  );
  return {
    answer: t(language, "trend_district.answer", {
      name: first ? first.name : districtKey,
      parts: parts.join("; "),
    }),
    facts: [
      {
        key: "year",
        label: "First year",
        value: present[0].year,
        unit: "",
        display: present[0].year,
      },
      ...present.map((r) => ({
        key: `stage_${r.year}`,
        label: r.year,
        value: Number(r.stage),
        unit: "%",
        display: fmtPct(r.stage),
      })),
    ],
    sources: [
      {
        label: "CGWB / INGRES",
        year: "2017–2025",
        dataset: "district_assessment",
        verified: true,
      },
    ],
    slots: { district: districtKey },
    followUps: [
      t(language, "trend_district.followup_compare", {
        district: districtKey,
      }),
      t(language, "trend_district.followup_improve", {
        district: districtKey,
      }),
    ],
  };
}

// ---------- rank_districts ----------
export function handleRankDistricts({ db, year, topN, language, t }) {
  const n = topN || 5;
  const rows = db
    .prepare(
      `
    SELECT u.name, da.stage_pct_computed, da.category_by_stage
    FROM district_assessment da
    JOIN assessment_unit u ON u.id = da.unit_id
    WHERE da.year_label = ?
    ORDER BY da.stage_pct_computed DESC
    LIMIT ?
  `,
    )
    .all(year, n);
  const total = db
    .prepare(
      "SELECT COUNT(*) AS n FROM district_assessment WHERE year_label = ?",
    )
    .get(year).n;
  if (rows.length === 0) {
    return {
      answer: t(language, "rank_districts.no_data", { year }),
      facts: [],
      sources: [],
      slots: { year },
      followUps: [],
    };
  }
  const lines = rows
    .map((r, i) =>
      t(language, "rank_districts.line", {
        rank: i + 1,
        name: r.name,
        stage: fmtPct(r.stage_pct_computed),
        category: r.category_by_stage,
      }),
    )
    .join("; ");
  return {
    answer: t(language, "rank_districts.answer", {
      count: rows.length,
      year,
      total,
      lines,
    }),
    facts: [
      { key: "year", label: "Year", value: year, unit: "", display: year },
      ...rows.map((r, i) => ({
        key: `rank_${i + 1}`,
        label: r.name,
        value: Number(r.stage_pct_computed),
        unit: "%",
        display: fmtPct(r.stage_pct_computed),
      })),
    ],
    sources: [
      {
        label: "CGWB / INGRES",
        year,
        dataset: "district_assessment",
        verified: year !== "GWRA-2023" && year !== "GWRA-2025",
      },
    ],
    slots: { year, topN: n },
    followUps: [
      t(language, "rank_districts.followup_improve", { name: rows[0].name }),
      t(language, "rank_districts.followup_trend"),
    ],
  };
}

// ---------- data_sources ----------
export function handleDataSources({ db, language, t }) {
  const years = db
    .prepare(
      "SELECT year_label, has_district, has_taluka, district_verified, taluka_verified, district_count, unit_count FROM assessment_year ORDER BY year_label",
    )
    .all();
  const lines = years.map((y) => {
    const parts = [];
    const dv = t(
      language,
      y.district_verified ? "data_sources.verified" : "data_sources.unverified",
    );
    const tv = t(
      language,
      y.taluka_verified ? "data_sources.verified" : "data_sources.not_checked",
    );
    parts.push(
      y.has_district
        ? t(language, "data_sources.district_part", {
            count: y.district_count,
            verified: dv,
          })
        : t(language, "data_sources.no_district"),
    );
    parts.push(
      y.has_taluka
        ? t(language, "data_sources.taluka_part", {
            count: y.unit_count,
            verified: tv,
          })
        : t(language, "data_sources.no_taluka"),
    );
    return `${y.year_label}: ${parts.join("; ")}`;
  });
  const answer = t(language, "data_sources.answer", {
    lines: lines.join(" | "),
  });
  return {
    answer,
    facts: [
      {
        key: "years",
        label: "Years available",
        value: years.length,
        unit: "",
        display: String(years.length),
      },
    ],
    sources: [
      {
        label: "CGWB / INGRES",
        year: "2017–2025",
        dataset: "assessment_year",
        verified: true,
      },
    ],
    slots: {},
    followUps: [
      t(language, "data_sources.followup_counts"),
      t(language, "data_sources.followup_status"),
    ],
  };
}

// ---------- help ----------
export function handleHelp({ language, t }) {
  const examples = [
    t(language, "unknown.example.oe"),
    t(language, "help.example.status"),
    t(language, "help.example.counts"),
    t(language, "help.example.compare"),
    t(language, "help.example.explain"),
  ];
  return {
    answer: t(language, "help.answer", {
      examples: examples.map((e) => `"${e}"`).join(", "),
    }),
    facts: [],
    sources: [],
    slots: {},
    followUps: examples,
  };
}

// ---------- general_options ----------
export function handleGeneralOptions({ language, notes, t }) {
  const arr = (notes || []).filter((n) => {
    if (!n || typeof n !== "object" || n.reviewed !== true) return false;
    const req = [
      "id",
      "topic",
      "text",
      "source_title",
      "source_url",
      "source_date",
    ];
    for (const k of req) {
      if (typeof n[k] !== "string" || n[k].trim() === "") return false;
    }
    if (/(replace with exact page title|TO_VERIFY)/i.test(n.source_title))
      return false;
    if (/(replace with exact page title|TO_VERIFY)/i.test(n.source_date))
      return false;
    return true;
  });
  if (arr.length === 0) {
    return {
      answer: t(language, "general_options.none"),
      facts: [],
      sources: [],
      slots: {},
      followUps: [
        t(language, "general_options.followup_improve"),
        t(language, "general_options.followup_sources"),
      ],
    };
  }
  const lines = arr.map(
    (n) => `- ${n.text} (${n.source_title}, ${n.source_date})`,
  );
  return {
    answer:
      `${lines.join(" ")} ` +
      `This is general guidance, not site-specific advice. Consult GSDA or your district groundwater authority.`,
    facts: [],
    sources: arr.map((n) => ({
      label: n.source_title,
      year: n.source_date,
      dataset: n.topic,
      verified: n.reviewed,
    })),
    slots: {},
    followUps: [
      t(language, "general_options.followup_sources"),
      t(language, "general_options.followup_improve"),
    ],
  };
}

// ---------- unknown ----------
export function handleUnknown({ db, ctx, language, t }) {
  const hints = [];
  if (ctx?.district) {
    const r = db
      .prepare("SELECT name FROM assessment_unit WHERE unit_key = ?")
      .get(ctx.district);
    if (r) hints.push(t(language, "unknown.hint_district", { name: r.name }));
  }
  if (ctx?.unit) {
    const r = db
      .prepare("SELECT name FROM assessment_unit WHERE unit_key = ?")
      .get(ctx.unit);
    if (r) hints.push(t(language, "unknown.hint_unit", { name: r.name }));
  }
  const examples = [
    t(language, "unknown.example.oe"),
    t(language, "help.example.status"),
    t(language, "help.example.counts"),
    t(language, "help.example.explain"),
  ];
  return {
    answer: t(language, "unknown.answer", {
      hints: hints.length ? `${hints.join(" ")} ` : "",
      examples: examples.map((e) => `"${e}"`).join(", "),
    }),
    facts: [],
    sources: [],
    slots: {},
    followUps: examples,
  };
}
