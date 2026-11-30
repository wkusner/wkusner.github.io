#!/usr/bin/env python3
"""Copy a public snapshot of one atlas family from a critconfig-atlas checkout into _data/atlas/.

The website never reads critconfig-atlas directly: this script is the one step that moves data
from the private atlas to the public site, and it copies only what is listed here (the best
configuration per N, its value and the level of its best description). Run it at release time.

  python3 _scripts/atlas_import.py --atlas ../critconfig-atlas \
      --path sphere/d3/cap_discrepancy_sup --N 1-27 --out _data/atlas/discrepancy.json
"""
import argparse, json, pathlib, subprocess
from decimal import Decimal, ROUND_HALF_EVEN, ROUND_FLOOR, ROUND_CEILING

def nrange(s):
    out = set()
    for part in s.split(","):
        a, _, b = part.partition("-")
        out |= set(range(int(a), int(b or a) + 1))
    return out

ap = argparse.ArgumentParser()
ap.add_argument("--atlas", required=True, help="path to a critconfig-atlas checkout")
ap.add_argument("--path", required=True, help="container path, e.g. sphere/d3/cap_discrepancy_sup")
ap.add_argument("--N", required=True, help="which N to publish, e.g. 1-27 or 1-4,12")
ap.add_argument("--out", required=True)
a = ap.parse_args()

root = pathlib.Path(a.atlas)
commit = subprocess.run(["git", "-C", str(root), "rev-parse", "HEAD"],
                        capture_output=True, text=True, check=True).stdout.strip()
index = json.loads((root / "data/index.json").read_text())
cont = next(c for c in index["containers"]
            if all(r["path"].startswith(a.path.rstrip("/") + "/") for r in c["N"]))
want = nrange(a.N)

rows = []
for r in cont["N"]:
    if r["N"] not in want:
        continue
    key = r["best"]["key"]
    ent = json.loads((root / "data" / r["path"] / "e" / f"{key}.json").read_text())
    # the description of the value with the highest level; ties keep the first
    best = max(ent["value"], key=lambda d: d["status"]["level"])
    st = best["status"]
    proof = st.get("proof") or {}
    v = best["value"]
    q = Decimal("0.000001")
    if isinstance(v, dict) and "interval" in v:  # an enclosure: round outward
        lo = Decimal(v["interval"][0]).quantize(q, rounding=ROUND_FLOOR)
        hi = Decimal(v["interval"][1]).quantize(q, rounding=ROUND_CEILING)
        shown, exact = (str(lo) if lo == hi else f"[{lo}, {hi}]"), ""
    elif isinstance(v, dict):  # exact: an algebraic number
        dec = Decimal(v["decimal"]).quantize(q, rounding=ROUND_HALF_EVEN)
        exact = v.get("closed_form") or f'algebraic of degree {len(v["minpoly"]) - 1}'
        shown = v.get("closed_form") or str(dec)
    else:
        shown, exact = f"{v:.6f}", ""
    rows.append({
        "N": r["N"],
        "value": shown,
        "exact": exact,
        "level": st["level"],
        "label": st.get("label", ""),
        "proof": proof.get("reference", ""),
        "entities": r["entities"],
        "strata": r["strata"],
        "key": key,
    })

out = {"source": "critconfig-atlas", "commit": commit[:7], "atlas_version": index.get("version"),
       "functional": cont["functional"]["id"], "value_name": cont["functional"].get("value_name"),
       "definition": cont["functional"].get("definition"), "rows": rows}
pathlib.Path(a.out).write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
print(f"wrote {len(rows)} rows from critconfig-atlas {commit[:7]} to {a.out}")
