import json
import re
import sys
import argparse
import pandas as pd
from pathlib import Path
from datetime import datetime

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "raw" / "blocks"
CONFIG_DIR = BASE_DIR / "config"
CLEAN_DIR = BASE_DIR / "clean"
REPORTS_DIR = BASE_DIR / "reports"

CLEAN_DIR.mkdir(exist_ok=True)
REPORTS_DIR.mkdir(exist_ok=True)

def load_configs():
    with open(CONFIG_DIR / "block_sources.json", "r", encoding="utf-8") as f:
        sources = json.load(f)
    with open(CONFIG_DIR / "expected_counts.json", "r", encoding="utf-8") as f:
        expected_counts = json.load(f)
    names_df = pd.read_csv(CONFIG_DIR / "district_names.csv")
    names_df.columns = names_df.columns.str.strip()
    try:
        fixes = pd.read_csv(CONFIG_DIR / "unit_name_fixes.csv")
        fixes.columns = fixes.columns.str.strip()
    except FileNotFoundError:
        fixes = pd.DataFrame(columns=["district", "source_unit_name", "display_name", "confirmed"])
    return sources, expected_counts, names_df, fixes

def normalize_category(cat):
    c = str(cat).strip().lower().replace("_", "-")
    if "semi" in c: return "Semi-Critical"
    if "over" in c: return "Over-Exploited"
    if "critical" in c: return "Critical"
    if "safe" in c: return "Safe"
    if "saline" in c or "salinity" in c: return "Saline"
    return None

def parse_txt_file(filepath, names_df, fixes_df, year_verified, log_issues):
    # Sort districts by length descending for longest-prefix matching
    districts = names_df["source_name"].tolist()
    districts.sort(key=len, reverse=True)

    rows = []
    
    with open(filepath, "r", encoding="utf-8") as f:
        lines = f.readlines()

    for line in lines:
        line = line.strip()
        if not line: continue
        
        # Skip header lines like "Sl. No State District..." or "GWRA - 2025"
        if "Sl. No" in line or "GWRA" in line or "State District" in line:
            continue
            
        tokens = line.split()
        
        # NEW: catch short lines that mention Maharashtra but fail the token check
        if len(tokens) < 5:
            if "maharashtra" in line.lower():
                log_issues.append(f"[HARD ERROR] {filepath.name}: Line too short to parse: {line}")
            continue
        
        serial = tokens[0]
        state = tokens[1]
        
        if "maharashtra" not in state.lower(): continue
        
        category = tokens[-1]
        
        middle_text = " ".join(tokens[2:-1])
        
        matched_district = None
        for d in districts:
            if middle_text.startswith(d):
                matched_district = d
                break
        
        if not matched_district:
            log_issues.append(f"[HARD ERROR] {filepath.name}: Could not match district in line: {line}")
            continue
        
        unit = middle_text[len(matched_district):].strip()
        if not unit:
            log_issues.append(f"[HARD ERROR] {filepath.name}: Empty unit name for district {matched_district}")
            continue
            
        rows.append([serial, state, matched_district, unit, category])

    if not rows:
        log_issues.append(f"[HARD ERROR] {filepath.name}: No Maharashtra rows extracted.")
        return None

    data = []
    seen_keys = set()

    for r in rows:
        serial = r[0].strip()
        district_source = r[2].strip()
        unit_source = r[3].strip()
        cat_raw = r[4].strip()
        
        cat = normalize_category(cat_raw)
        if not cat:
            log_issues.append(f"[HARD ERROR] {filepath.name}: Unknown category '{cat_raw}'")
            continue

        # 1. Define district display name FIRST
        d_row = names_df[names_df["source_name"] == district_source]
        district_id = d_row.iloc[0]["district_id"] if not d_row.empty else district_source.lower().replace(" ", "-")
        district_display = d_row.iloc[0]["district_name"] if not d_row.empty else district_source

        # 2. Apply name fix using district_display
        fix = fixes_df[(fixes_df["district"] == district_display) & (fixes_df["source_unit_name"] == unit_source) & (fixes_df["confirmed"].str.lower() == "yes")]
        unit_display = fix.iloc[0]["display_name"] if not fix.empty else unit_source

        # 3. Title-case all-caps names
        if unit_display.isupper():
            unit_display = unit_display.title()

        unit_key = f"{district_id}-{re.sub(r'[^a-z0-9]+', '-', unit_display.lower()).strip('-')}"

        if unit_key in seen_keys:
            log_issues.append(f"[HARD ERROR] {filepath.name}: Duplicate unit_key '{unit_key}'")
            continue
        seen_keys.add(unit_key)

        data.append({
            "district_source_name": district_source,
            "district_id": district_id,
            "district_name": district_display,
            "unit_source_name": unit_source,
            "unit_name": unit_display,
            "unit_key": unit_key,
            "category": cat,
            "serial_in_source": serial
        })

    return data

def check_todo_gate(sources, allow_unverified):
    missing = [s["file"] for s in sources if s["assessment_year_label"] == "TODO" or s["downloaded_on"] == "TODO"]
    if missing and not allow_unverified:
        print("\n[ERROR] block_sources.json contains TODO values for:")
        for m in missing:
            print(f" - {m}")
        print("\nFill in the labels and dates, or run with --allow-unverified.")
        sys.exit(1)
    return not missing

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--allow-unverified", action="store_true")
    args = parser.parse_args()

    sources, expected_counts, names_df, fixes = load_configs()
    year_verified = check_todo_gate(sources, args.allow_unverified)
    
    all_data = []
    counts_data = []
    issues = []

    for src in sources:
        filepath = RAW_DIR / src["file"]
        if not filepath.exists():
            issues.append(f"[WARN] Missing file: {filepath.name}")
            continue

        print(f"Processing {filepath.name}...")
        year = src["assessment_year_label"]
        
        parsed_data = parse_txt_file(filepath, names_df, fixes, year_verified, issues)
        
        if parsed_data:
            for row in parsed_data:
                row["year_label"] = year
                row["source_file"] = filepath.name
                row["year_verified"] = year_verified
            all_data.extend(parsed_data)

    if not all_data:
        print("\n[ERROR] No data processed. See issues above.")
        sys.exit(1)

    df = pd.DataFrame(all_data)
    
    out_cols = ["year_label", "source_file", "year_verified", "serial_in_source", 
                "district_source_name", "district_id", "district_name", 
                "unit_source_name", "unit_name", "unit_key", "category"]
    df[out_cols].to_csv(CLEAN_DIR / "taluka_categories.csv", index=False)

    # --- Unit Category Counts ---
    for year in sorted(df["year_label"].unique()):
        y_df = df[df["year_label"] == year]
        counts = y_df["category"].value_counts().to_dict()
        
        total = len(y_df)
        row = {"year": year, "total": total}
        for c in ["Safe", "Semi-Critical", "Critical", "Over-Exploited", "Saline"]:
            row[c] = counts.get(c, 0)
            
        if year in expected_counts:
            exp = expected_counts[year]
            status = "PASS" if all(row[c] == exp[c] for c in exp if c != "total") else "FAIL"
            row["status"] = status
            if status == "FAIL":
                issues.append(f"[HARD ERROR] {year} counts mismatch! Expected: {exp}, Got: {row}")
        else:
            row["status"] = "UNCHECKED"
            
        counts_data.append(row)

    pd.DataFrame(counts_data).to_csv(CLEAN_DIR / "unit_category_counts.csv", index=False)

    # --- Unit Changes (units present in only some years) ---
    units_by_year = df.groupby("unit_key")["year_label"].apply(set).to_dict()
    all_years = set(df["year_label"].unique())
    changes = []
    for key, years_present in units_by_year.items():
        if len(years_present) < len(all_years):
            changes.append({
                "unit_key": key,
                "years_present": ",".join(sorted(years_present)),
                "years_missing": ",".join(sorted(all_years - years_present))
            })
    pd.DataFrame(changes).to_csv(CLEAN_DIR / "unit_changes.csv", index=False)

    # --- Report ---
    report_md = f"# Taluka Blocks Extraction Report\n\nRun Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n"
    report_md += "## Counts & Validation\n"
    report_md += pd.DataFrame(counts_data).to_markdown(index=False)
    
    report_md += "\n\n## Unit Changes (Units missing from some years)\n"
    if changes:
        report_md += pd.DataFrame(changes).to_markdown(index=False)
    else:
        report_md += "- None. All units appear in every year.\n"
    
    report_md += "\n\n## Issues / Warnings\n"
    if issues:
        for i in issues:
            report_md += f"- {i}\n"
    else:
        report_md += "- No issues found.\n"

    with open(REPORTS_DIR / "taluka_extraction_report.md", "w", encoding="utf-8") as f:
        f.write(report_md)

    print(f"\n✅ Extraction complete! Saved {len(df)} units.")
    print(f"   Unit changes: {len(changes)} units are missing from at least one year.")
    print("Check reports/taluka_extraction_report.md for validation results.")

if __name__ == "__main__":
    main()