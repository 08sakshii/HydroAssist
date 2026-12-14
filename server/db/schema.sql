CREATE TABLE assessment_year (
  year_label        TEXT PRIMARY KEY CHECK (year_label GLOB 'GWRA-[0-9][0-9][0-9][0-9]'),
  has_district      INTEGER NOT NULL DEFAULT 0 CHECK (has_district IN (0,1)),
  has_taluka        INTEGER NOT NULL DEFAULT 0 CHECK (has_taluka IN (0,1)),
  district_verified INTEGER NOT NULL DEFAULT 0 CHECK (district_verified IN (0,1)),
  taluka_verified   INTEGER NOT NULL DEFAULT 0 CHECK (taluka_verified IN (0,1)),
  district_count    INTEGER,
  unit_count        INTEGER,
  note              TEXT
);
CREATE TABLE data_source (
  id            INTEGER PRIMARY KEY,
  file_name     TEXT NOT NULL,
  sha256        TEXT NOT NULL CHECK (length(sha256) = 64),
  source        TEXT NOT NULL,
  source_url    TEXT,
  downloaded_on TEXT,
  notes         TEXT,
  UNIQUE (file_name, sha256)
);
CREATE TABLE assessment_unit (
  id          INTEGER PRIMARY KEY,
  unit_key    TEXT NOT NULL UNIQUE,
  unit_level  TEXT NOT NULL CHECK (unit_level IN ('district','taluka')),
  name        TEXT NOT NULL,
  source_name TEXT NOT NULL,
  parent_id   INTEGER REFERENCES assessment_unit(id),
  CHECK ((unit_level = 'district' AND parent_id IS NULL)
      OR (unit_level = 'taluka'   AND parent_id IS NOT NULL))
);
CREATE TABLE district_assessment (
  unit_id    INTEGER NOT NULL REFERENCES assessment_unit(id),
  year_label TEXT    NOT NULL REFERENCES assessment_year(year_label),
  source_id  INTEGER NOT NULL REFERENCES data_source(id),
  recharge_monsoon_rainfall_ham    REAL NOT NULL,
  recharge_monsoon_other_ham       REAL NOT NULL,
  recharge_nonmonsoon_rainfall_ham REAL NOT NULL,
  recharge_nonmonsoon_other_ham    REAL NOT NULL,
  recharge_total_ham               REAL NOT NULL,
  natural_discharges_ham           REAL NOT NULL,
  extractable_ham                  REAL NOT NULL,
  extraction_irrigation_ham        REAL NOT NULL,
  extraction_industrial_ham        REAL NOT NULL,
  extraction_domestic_ham          REAL NOT NULL,
  extraction_total_ham             REAL NOT NULL,
  domestic_allocation_ham          REAL NOT NULL,
  net_availability_future_ham      REAL NOT NULL,
  stage_pct_reported  REAL NOT NULL,
  stage_pct_computed  REAL NOT NULL,
  category_by_stage   TEXT NOT NULL
    CHECK (category_by_stage IN ('Safe','Semi-Critical','Critical','Over-Exploited')),
  allocation_target_year INTEGER,
  verified   INTEGER NOT NULL CHECK (verified IN (0,1)),
  PRIMARY KEY (unit_id, year_label)
);
CREATE TABLE unit_category (
  unit_id    INTEGER NOT NULL REFERENCES assessment_unit(id),
  year_label TEXT    NOT NULL REFERENCES assessment_year(year_label),
  source_id  INTEGER NOT NULL REFERENCES data_source(id),
  category   TEXT NOT NULL
    CHECK (category IN ('Safe','Semi-Critical','Critical','Over-Exploited','Saline')),
  serial_in_source INTEGER,
  verified   INTEGER NOT NULL CHECK (verified IN (0,1)),
  PRIMARY KEY (unit_id, year_label)
);
CREATE TABLE expected_state_total (
  year_label      TEXT PRIMARY KEY REFERENCES assessment_year(year_label),
  recharge_bcm    REAL NOT NULL,
  extractable_bcm REAL NOT NULL,
  extraction_bcm  REAL NOT NULL,
  stage_pct       REAL NOT NULL,
  source_note     TEXT
);
CREATE TABLE expected_unit_counts (
  year_label TEXT NOT NULL REFERENCES assessment_year(year_label),
  category   TEXT NOT NULL
    CHECK (category IN ('Safe','Semi-Critical','Critical','Over-Exploited','Saline')),
  n          INTEGER NOT NULL,
  PRIMARY KEY (year_label, category)
);
CREATE INDEX idx_unit_parent        ON assessment_unit(parent_id);
CREATE INDEX idx_unit_category_year ON unit_category(year_label, category);
CREATE INDEX idx_district_year      ON district_assessment(year_label);