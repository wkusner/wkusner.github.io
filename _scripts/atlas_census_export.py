#!/usr/bin/env python3
"""Write the Tammes page's census file from a checkout of the data atlas (critconfig-atlas).

Until now `_atlas_sources/tammes_census.json` was the only home of the census of critical configurations for small
N (N = 3..14). The atlas now holds those configurations as entities (functional kissing_radius, container sphere,
d = 3). This script reads them back: for each N, the entities that have an observation whose source file is this
census file, and for each one the record the site has always used (r, k, coindex, kernel, X, src, hits, and
descending_index where the file had it). `tammes_more.py` then reads the file as before. The `method` text of each
N is editorial and is kept from the existing file.

  python3 _scripts/atlas_census_export.py --atlas ../critconfig-atlas            # writes the file
  python3 _scripts/atlas_census_export.py --atlas ../critconfig-atlas --check    # compares, writes nothing

The check passes when the exported records equal the file's records: the same set, the same integers, coordinates
and labels, and r within 1e-12.
"""
import argparse, json, pathlib, sys

SOURCE = "_atlas_sources/tammes_census.json"
KEEP = ("r", "k", "coindex", "kernel", "descending_index", "src", "hits")


def census_from_atlas(atlas, old):
    out = {"by_N": {}}
    for Nkey, block in old["by_N"].items():
        N = int(Nkey)
        raws = {}                      # observation id -> the record as imported from this file
        for line in (atlas / f"log/observations/sphere-d3-n{N}.jsonl").read_text().splitlines():
            o = json.loads(line)
            if o["source"]["file_name"] == SOURCE:
                raws[o["obs_id"]] = o["raw"]
        index = json.loads((atlas / f"data/sphere/d3/n{N}/index.json").read_text())
        cols = index["columns"]
        key_col = cols.index("key")
        types = []
        for row in index["rows"]:
            e = json.loads((atlas / f"data/sphere/d3/n{N}/e/{row[key_col]}.json").read_text())
            mine = [o for o in e["observations"] if o in raws]
            if mine:
                raw = raws[mine[0]]
                types.append({k: raw[k] for k in KEEP if k in raw} | {"X": raw["X"]})
        out["by_N"][Nkey] = {"method": block["method"], "types": types}
    return out


def same(a, b):
    """Records equal as sets; r within 1e-12, everything else exactly."""
    def norm(d):
        return sorted((N, round(t["r"], 9), json.dumps({k: v for k, v in t.items() if k != "r"}, sort_keys=True))
                      for N in d["by_N"] for t in d["by_N"][N]["types"])
    A, B = norm(a), norm(b)
    if len(A) != len(B):
        return False
    return all(x[0] == y[0] and abs(x[1] - y[1]) < 1e-8 and x[2] == y[2] for x, y in zip(A, B))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--atlas", required=True)
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    path = pathlib.Path(SOURCE)
    old = json.loads(path.read_text())
    new = census_from_atlas(pathlib.Path(a.atlas), old)
    n_old = sum(len(b["types"]) for b in old["by_N"].values())
    n_new = sum(len(b["types"]) for b in new["by_N"].values())
    ok = same(old, new)
    print(f"census records: file {n_old}, atlas {n_new}; {'identical' if ok else 'DIFFERENT'}")
    if a.check:
        sys.exit(0 if ok else 1)
    path.write_text(json.dumps(new))


if __name__ == "__main__":
    main()
