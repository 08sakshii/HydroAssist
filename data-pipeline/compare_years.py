# Run from the data-pipeline folder:  python compare_years.py 2022 2023
import sys
import pandas as pd

y1, y2 = sys.argv[1], sys.argv[2]
df = pd.read_csv("clean/taluka_categories.csv", dtype=str)
a = set(df[df["year_label"] == y1]["unit_key"])
b = set(df[df["year_label"] == y2]["unit_key"])
print(f"In {y1} but not in {y2}:", sorted(a - b) or "none")
print(f"In {y2} but not in {y1}:", sorted(b - a) or "none")