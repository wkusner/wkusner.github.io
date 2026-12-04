#!/usr/bin/env python3
"""Build _data/atlas/{energies,energies_critical,energies_others}.csv from the census output.
Input: _data/atlas/energies_raw/ (output of energies_census.py; thomson_published.txt is the
Wikipedia Thomson table, N <= 32, read 2026-12-03)."""
import csv, collections, pathlib
raw = pathlib.Path("_data/atlas/energies_raw"); out = pathlib.Path("_data/atlas")
def load(n):
    return list(csv.DictReader(open(raw / n)))
pub = {}
for l in open(raw / "thomson_published.txt", encoding="utf-8"):
    n, e, g = l.split(); pub[int(n)] = (float(e), g)
th, lg, r2 = load("thomson.csv"), load("log.csv"), load("riesz2.csv")
def by(rows):
    d = collections.defaultdict(list)
    for r in rows: d[int(r["N"])].append(r)
    return d
T, L, R = by(th), by(lg), by(r2)
def nul(r, N): return int(r.get("nullity", 3)) - (2 if N == 2 else 3)   # zero modes beyond rotations
def mins(d, N): return sorted(float(r["energy"]) for r in d[N] if r["index"] == "0")
def nd(d, N): return [r for r in d[N] if nul(r, N) == 0]
def nm(d, N):
    k = len([r for r in nd(d, N) if r["index"] == "0"])
    f = [r for r in d[N] if nul(r, N) > 0 and r["index"] == "0"]
    return str(k) + (" + a flat family (%d classes, equal energy)" % len(f) if f else "")
def sad(d, N):
    c = collections.Counter(int(r["index"]) for r in nd(d, N) if r["index"] != "0")
    g = len([r for r in d[N] if nul(r, N) > 0 and r["index"] != "0"])
    s = ", ".join(f"{k}:{c[k]}" for k in sorted(c)) if c else ("none found" if N <= 14 else "not searched")
    return s + (" (+%d degenerate)" % g if g else "")
with open(out / "energies.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["N", "energy", "published", "difference", "symmetry", "minima", "saddles", "status", "source"])
    for N in range(2, 33):
        m = min(float(r["energy"]) for r in nd(T, N) if r["index"] == "0"); p, g = pub[N]
        w.writerow([N, "%.9f" % m, "%.9f" % p, "%+.1e" % (m - p), g, nm(T, N), sad(T, N), "computed", "Wikipedia"])
with open(out / "energies_critical.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["N", "index", "energy", "extra zero modes", "hits"])
    for N in range(3, 15):
        for r in T[N]: w.writerow([N, r["index"], "%.9f" % float(r["energy"]), nul(r, N), r["hits"]])
with open(out / "energies_others.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["N", "log_min", "log_minima", "log_saddles", "s2_min", "s2_minima", "s2_saddles"])
    for N in range(2, 33):
        a, b = mins(L, N), mins(R, N)
        w.writerow([N, "%.9f" % a[0], nm(L, N), sad(L, N), "%.9f" % b[0], nm(R, N), sad(R, N)])
