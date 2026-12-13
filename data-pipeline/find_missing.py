# Run from the data-pipeline folder:  python find_missing.py 2020 2023
import sys
from pathlib import Path

for year in sys.argv[1:]:
    path = Path("raw/blocks") / f"blocks_{year}.txt"
    lines = [l.strip() for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]
    mh = [l for l in lines if "maharashtra" in l.lower()]
    print(f"\n=== {year}: {len(mh)} lines mention Maharashtra")
    serials = []
    for l in mh:
        t = l.split()
        if len(t) < 5 or t[1].lower() != "maharashtra" or not t[0].isdigit():
            print("  ODD LINE (the extraction script skips these):", l)
        if t and t[0].isdigit():
            serials.append(int(t[0]))
    serials.sort()
    gaps = [(a, b) for a, b in zip(serials, serials[1:]) if b - a != 1]
    dups = sorted({s for s in serials if serials.count(s) > 1})
    print("  first / last serial:", serials[0] if serials else None, "/", serials[-1] if serials else None)
    print("  gaps (serial -> next serial):", gaps if gaps else "none")
    print("  duplicate serials:", dups if dups else "none")