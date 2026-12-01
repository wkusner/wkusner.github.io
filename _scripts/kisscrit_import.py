#!/usr/bin/env python3
"""Copy the N = 12 critical configurations above r = 1 from a kisscrit checkout into _data/atlas/kissing_n12.csv.

Reads data/n12_above1.json (double precision) and data/exact/critical-configs-n12.json (exact data in Q(c)).
A type is level 3 when kisscrit's exact data hold a minimal polynomial for it; otherwise level 1
(high-precision values only, as kisscrit's README says).

  python3 _scripts/kisscrit_import.py --kisscrit ../kisscrit
"""
import argparse, csv, json, pathlib

ap = argparse.ArgumentParser()
ap.add_argument("--kisscrit", required=True)
ap.add_argument("--out", default="_data/atlas/kissing_n12.csv")
a = ap.parse_args()
root = pathlib.Path(a.kisscrit)
types = json.loads((root / "data/n12_above1.json").read_text())["types"]
exact = json.loads((root / "data/exact/critical-configs-n12.json").read_text())["configs"]
ex = []
for lab, e in exact.items():
    r = float(str(e["r_numerical"]).split()[0])
    ex.append((r, lab, e["c"]["degree"]))

# each exact entry goes to the nearest type, if within 1e-11 (two types differ by 3e-10)
nearest = {}
for r, lab, deg in ex:
    i = min(range(len(types)), key=lambda i: abs(types[i]["r"] - r))
    if abs(types[i]["r"] - r) < 1e-11:
        nearest[i] = (lab, deg)
rows = []
for i in sorted(range(len(types)), key=lambda i: -types[i]["r"]):
    t = types[i]
    match = nearest.get(i)
    lab, deg = match if match else ("", "")
    if lab.startswith("1.0"):
        lab = ""
    rows.append({"r": f'{t["r"]:.10f}', "label": lab, "contacts": t["k"], "coindex": t["coindex"],
                 "symmetry": t["sym"], "degree": deg, "level": 3 if match else 1})
with open(a.out, "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
    w.writeheader(); w.writerows(rows)
print(f"wrote {len(rows)} rows to {a.out}")
