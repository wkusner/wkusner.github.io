#!/usr/bin/env python3
"""Copy the sealed ledger of Personal Communications into _data/ledger.csv.

The ledger's home is personal-communication/sealed/LEDGER.md; the website shows it on
/communications/ and cites seals from the Atlas. Run after every seal:

  python3 _scripts/ledger_import.py --ledger ../personal-communication/sealed/LEDGER.md

It also copies the hashes of the notes and reports (personal-communication/HASHES.json, written by
tools/stamp_reports.py there) into _data/report_hashes.json, which /communications/ shows under each entry.
"""
import argparse, csv, pathlib, re

ap = argparse.ArgumentParser()
ap.add_argument("--ledger", required=True)
ap.add_argument("--out", default="_data/ledger.csv")
a = ap.parse_args()

rows = []
for line in pathlib.Path(a.ledger).read_text().splitlines():
    m = re.match(r"\|\s*(S-\d{4}-\d+[a-z]?)\s*\|\s*(\d{4}-\d{2}-\d{2})\s*\|\s*`([0-9a-f]{64})`\s*\|\s*(.*?)\s*\|\s*$", line)
    if m:
        sid, date, h, ots = m.groups()
        rows.append({"id": sid, "anchor": sid.lower(), "sealed": date, "sha256": h,
                     "ots": "pending" if "pending" in ots.lower() else f"{sid}.sha256.ots"})
with open(a.out, "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=["id", "anchor", "sealed", "sha256", "ots"], lineterminator="\n")
    w.writeheader(); w.writerows(rows)
print(f"wrote {len(rows)} seals to {a.out}")
hashes = pathlib.Path(a.ledger).resolve().parent.parent / "HASHES.json"
if hashes.exists():
    pathlib.Path("_data/report_hashes.json").write_text(hashes.read_text())
    print(f"copied {hashes} to _data/report_hashes.json")
