#!/usr/bin/env python3
"""Copy a public snapshot of one atlas family from a checkout of the (private) data atlas into the website.

Writes the table (_data/atlas/<key>.json) and one entry page per row (_atlas_entities/<key>/nNN.md).
Only what is listed here moves from the private atlas to the public site: for each N, the best
configuration, its values and their levels, the worst caps, the Gram matrix, first-order data and
provenance. The atlas's own notes are not copied. Editorial content (summary, tags, linked ideas,
reference chain) lives in _data/atlas/entity_meta.yml and notes in _data/atlas/notes.yml; this
script never touches those. Run it at release time.

  python3 _scripts/atlas_import.py --atlas <data atlas checkout> \
      --path sphere/d3/cap_discrepancy_sup --N 1-27 --key discrepancy
"""
import argparse, json, pathlib, shutil, subprocess
from decimal import Decimal, ROUND_HALF_EVEN, ROUND_FLOOR, ROUND_CEILING

Q6 = Decimal("0.000001")


def nrange(s):
    out = set()
    for part in s.split(","):
        a, _, b = part.partition("-")
        out |= set(range(int(a), int(b or a) + 1))
    return out


def show_value(v):
    """(table text, exact text, long text) for one value description."""
    if isinstance(v, dict) and "interval" in v:
        lo = Decimal(v["interval"][0]).quantize(Q6, rounding=ROUND_FLOOR)
        hi = Decimal(v["interval"][1]).quantize(Q6, rounding=ROUND_CEILING)
        return (str(lo) if lo == hi else f"[{lo}, {hi}]"), "", f"[{v['interval'][0]}, {v['interval'][1]}]"
    if isinstance(v, dict):
        dec = Decimal(v["decimal"]).quantize(Q6, rounding=ROUND_HALF_EVEN)
        deg = len(v["minpoly"]) - 1
        exact = v.get("closed_form") or f"algebraic of degree {deg}"
        long = v.get("closed_form") or f"{v['decimal'][:32]}…, a root of a polynomial of degree {deg}"
        return v.get("closed_form") or str(dec), exact, long
    return f"{v:.6f}", "", repr(v)


def first(lst):
    return lst[0]["value"] if lst else None


LABELS = {"exact (test-verified)": "exact (TR-2026-2, Thm. 3)", "proved (manuscript)": "proved by hand (TR-2026-2, Thm. 2)"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--atlas", required=True, help="path to a checkout of the data atlas")
    ap.add_argument("--capdisc-commit", default="0b85c3f", help="the public capdisc commit the export matches")
    ap.add_argument("--path", required=True, help="container path, e.g. sphere/d3/cap_discrepancy_sup")
    ap.add_argument("--N", required=True, help="which N to publish, e.g. 1-27")
    ap.add_argument("--key", required=True, help="atlas page key, e.g. discrepancy")
    a = ap.parse_args()

    root = pathlib.Path(a.atlas)
    commit = subprocess.run(["git", "-C", str(root), "rev-parse", "HEAD"],
                            capture_output=True, text=True, check=True).stdout.strip()[:7]
    index = json.loads((root / "data/index.json").read_text())
    cont = next(c for c in index["containers"]
                if all(r["path"].startswith(a.path.rstrip("/") + "/") for r in c["N"]))
    want = nrange(a.N)
    outdir = pathlib.Path("_atlas_entities") / a.key
    if outdir.exists():
        shutil.rmtree(outdir)
    outdir.mkdir(parents=True)

    rows = []
    for r in cont["N"]:
        N = r["N"]
        if N not in want:
            continue
        key = r["best"]["key"]
        e = json.loads((root / "data" / r["path"] / "e" / f"{key}.json").read_text())
        best = max(e["value"], key=lambda d: d["status"]["level"])
        shown, exact, _ = show_value(best["value"])
        st = best["status"]
        slug = f"n{N:02d}"
        url = f"/atlas/{a.key}/{slug}/"
        bv = best["value"]
        if isinstance(bv, dict) and "interval" in bv:
            dec = (float(bv["interval"][0]) + float(bv["interval"][1])) / 2
        elif isinstance(bv, dict):
            dec = float(bv["decimal"][:20])
        else:
            dec = float(bv)
        rows.append({"N": N, "value": shown, "decimal": round(dec, 12), "exact": exact, "level": st["level"],
                     "label": LABELS.get(st.get("label", ""), st.get("label", "")), "proof": "hand proof: TR-2026-2, Theorem 2, written out on the Discrepancy page" if st.get("label") == "proved (manuscript)" else (st.get("proof") or {}).get("reference", ""),
                     "entities": r["entities"], "strata": r["strata"], "key": key, "url": url})

        values = []
        for d in sorted(e["value"], key=lambda d: d["status"]["level"]):
            _, _, long = show_value(d["value"])
            v = d["value"]
            values.append({"level": d["status"]["level"], "label": LABELS.get(d["status"].get("label", ""), d["status"].get("label", "")),
                           "text": long,
                           "minpoly": v.get("minpoly") if isinstance(v, dict) and len(v.get("minpoly", [])) > 2 else None})

        X = [[round(c, 6) for c in p] for p in first(e["X"])]
        G = [[round(c, 4) for c in row] for row in first(e["gram"])]
        gexact = next((g for g in e["gram"] if g["status"].get("level", 0) >= 3), None)
        gex, gex_note = None, None
        if gexact:
            gv = gexact["value"]
            m = gv.get("matrix") if isinstance(gv, dict) else gv
            checks = ", ".join(c.get("kernel", "") for c in (gv.get("cross_checks") or [])) if isinstance(gv, dict) else ""
            if m and sum(len(str(x)) for row in m for x in row) < 900:
                gex = m
            else:
                gex_note = ("An exact Gram matrix with entries in Q(D) is verified (" + LABELS.get(gexact["status"].get("label", ""), gexact["status"].get("label", "")) + ")"
                            + (f"; cross-checked: {checks}" if checks else "")
                            + (f"; file {gv['ref']['file']} in the Discrepancy repository, branch capdisc" if isinstance(gv, dict) and gv.get("ref") else "") + ".")
        act = e["active"][0]["value"]
        wts = (first(e.get("weights", [])) or {}).get("maxmin", {})
        caps = []
        for h in act["hyperedges"]:
            br = h["branches"][0]
            if "cap" not in h:  # a point cap: the closed cap {x_i}, of area 0
                i = int(br.split(":")[1])
                p = first(e["X"])[i]
                h = dict(h, boundary=[i], cap={"height": 1.0, "angular_radius_deg": 0.0, "center": p})
            c = h["cap"]
            caps.append({"boundary": h["boundary"], "branch": br.split(":")[0], "count": h.get("count"),
                         "t": round(c["height"], 6), "radius_deg": round(c["angular_radius_deg"], 4),
                         "weight": round(wts[br], 6) if br in wts else None,
                         "w": [round(x, 9) for x in c["center"]]})
        tags = e["tags"]
        fo = first(e.get("first_order", [])) or {}
        props = []
        def prop(name, val, src):
            if val is None:
                return
            stt = src["status"] if src else {}
            props.append({"name": name, "value": val, "level": stt.get("level"), "label": LABELS.get(stt.get("label", ""), stt.get("label", ""))})
        for name, k in [("local type", "local_type"), ("rank among critical configurations", "global"),
                        ("first-order index", "index"), ("co-index (first order)", "coindex"),
                        ("nullity", "nullity"), ("dimension of the critical set", "stratum_dim")]:
            if tags.get(k):
                prop(name, tags[k][0]["value"], tags[k][0])
        if fo:
            prop("active gradients: rank / dimension mod rotations", f"{fo.get('rank')} / {fo.get('dim_quotient')}", e["first_order"][0])
            prop("sharp (positive spanning)", "yes" if fo.get("sharp") else "no", e["first_order"][0])
        w0 = first(e.get("weights", []))
        if w0:
            prop("balance weights: dimension of the weight space", w0.get("dim"), e["weights"][0])
        props.append({"name": "worst caps (2N − 2 for a sharp minimum)", "value": f"{len(caps)} ({2 * N - 2})",
                      "level": None, "label": "count"})
        props.append({"name": "critical configurations / families found for this N",
                      "value": f"{r['entities']} / {r['strata']}", "level": 0, "label": "numerical"})

        exp = (e.get("search", {}).get("records") or [{}])[0].get("exported_by", {})
        fm = {
            "layout": "atlas-entity", "atlas": a.key, "eid": f"{a.key}/{slug}", "N": N,
            "title": f"N = {N}", "permalink": url, "key": key, "level": st["level"],
            "value": shown, "values": values,
            "proof_reference": (st.get("proof") or {}).get("reference", ""),
            "properties": props, "coordinates": X, "gram": G, "gram_exact": gex, "gram_exact_note": gex_note, "caps": caps,
            "scene": {"points": first(e["X"]), "labels": True,
                      "caps": [{"w": c["w"], "t": c["t"], "kind": c["branch"]} for c in caps],
                      "alt": f"{N} points on the sphere with their worst caps; drag to rotate"},
            "scene_note": "red: upper worst caps; blue: lower worst caps; red and blue dashes: one circle bounds both" if caps else "",
            "provenance": {"source": "data-snapshot", "commit": a.capdisc_commit, "atlas_version": index.get("version"),
                           "key": key, "exported_by": exp.get("pipeline", "")},
            "prev": f"/atlas/{a.key}/n{N - 1:02d}/" if N - 1 in want else None,
            "next": f"/atlas/{a.key}/n{N + 1:02d}/" if N + 1 in want else None,
        }
        text = "---\n# generated by _scripts/atlas_import.py; do not edit. Edit _data/atlas/entity_meta.yml and notes.yml.\n"
        text += "".join(f"{k}: {json.dumps(v, ensure_ascii=False)}\n" for k, v in fm.items())
        text += "---\n"
        (outdir / f"{slug}.md").write_text(text)

    out = {"source": "Discrepancy repository, branch capdisc (atlas export)", "commit": a.capdisc_commit, "atlas_version": index.get("version"),
           "functional": cont["functional"]["id"], "value_name": cont["functional"].get("value_name"),
           "definition": cont["functional"].get("definition"), "rows": rows}
    pathlib.Path(f"_data/atlas/{a.key}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print(f"wrote {len(rows)} rows and entry pages from the data atlas")


if __name__ == "__main__":
    main()
