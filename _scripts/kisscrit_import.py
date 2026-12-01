#!/usr/bin/env python3
"""Copy the N = 12 critical configurations above r = 1 from a kisscrit checkout into the website.

Writes the table _data/atlas/kissing_n12.csv and one entry page per type, _atlas_entities/tammes/n12-*.md.
Reads data/n12_above1.json (double precision: X, contacts, stress, co-index) and
data/exact/critical-configs-n12.json (exact data in Q(c)). A type is level 3 when kisscrit's exact data
hold a minimal polynomial for it, otherwise level 1 (high-precision values only, as kisscrit's README says).
Editorial content lives in _data/atlas/entity_meta.yml (default: tammes/n12-default) and notes.yml.

  python3 _scripts/kisscrit_import.py --kisscrit ../kisscrit
"""
import argparse, csv, json, math, pathlib, subprocess, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from atlas_geom import schlegel

ap = argparse.ArgumentParser()
ap.add_argument("--kisscrit", required=True)
ap.add_argument("--out", default="_data/atlas/kissing_n12.csv")
a = ap.parse_args()
root = pathlib.Path(a.kisscrit)
types = json.loads((root / "data/n12_above1.json").read_text())["types"]
exact = json.loads((root / "data/exact/critical-configs-n12.json").read_text())["configs"]
try:
    commit = subprocess.run(["git", "-C", str(root), "rev-parse", "--short", "HEAD"],
                            capture_output=True, text=True, check=True).stdout.strip()
except Exception:
    commit = "v0.1.0"

ex = []
for lab, e in exact.items():
    ex.append((float(str(e["r_numerical"]).split()[0]), lab, e))

# each exact entry goes to the nearest type, if within 1e-11 (two types differ by 3e-10)
nearest = {}
for r, lab, e in ex:
    i = min(range(len(types)), key=lambda i: abs(types[i]["r"] - r))
    if abs(types[i]["r"] - r) < 1e-11:
        nearest[i] = (lab, e)

outdir = pathlib.Path("_atlas_entities/tammes")
outdir.mkdir(parents=True, exist_ok=True)
for f in outdir.glob("n12-*.md"):
    f.unlink()

order = sorted(range(len(types)), key=lambda i: -types[i]["r"])
slugs = []
for i in order:
    lab = nearest.get(i, ("", None))[0]
    slugs.append("n12-" + (lab.lower() if lab and not lab.startswith("1.0") else f"at-{types[i]['r']:.10f}".replace(".", "-")))

rows = []
for pos, i in enumerate(order):
    t = types[i]
    lab, e = nearest.get(i, ("", None))
    name = lab if lab and not lab.startswith("1.0") else ""
    slug = slugs[pos]
    url = f"/atlas/tammes/{slug}/"
    deg = e["c"]["degree"] if e else ""
    level = 3 if e else 1
    rows.append({"r": f'{t["r"]:.10f}', "label": name, "contacts": t["k"], "coindex": t["coindex"],
                 "symmetry": t["sym"], "degree": deg, "level": level, "url": url})

    theta = math.acos(t["c"])
    values = [{"level": 0, "label": "double precision", "text": f"r = {t['r']!r}, c = cos θ = {t['c']!r}, θ = {math.degrees(theta):.10f}°"}]
    if e:
        values.append({"level": 3, "label": "exact (verified in Q(c))",
                       "text": f"c is a root of an irreducible polynomial of degree {e['c']['degree']}; r of degree {e['r']['degree']}",
                       "minpoly": e["c"]["minpoly"]})
    else:
        values.append({"level": 1, "label": "high precision", "text": "high-precision values in kisscrit; no exact minimal polynomial yet"})
    props = [
        {"name": "contacts", "value": t["k"], "level": 0, "label": "numerical"},
        {"name": "co-index (directions in which r increases)", "value": t["coindex"], "level": 3 if e else 0,
         "label": "exact" if e else "numerical"},
        {"name": "kernel dimension, modulo rotations", "value": t["kernel"], "level": 0, "label": "numerical"},
        {"name": "dimension of the stress space", "value": t["sdim"], "level": 0, "label": "numerical"},
        {"name": "symmetry order (proper)", "value": f'{t["sym"]} ({t["sym_proper"]})', "level": 0, "label": "numerical"},
    ]
    if e:
        mo = e.get("motions", {})
        sy = e.get("symmetry", {})
        props += [
            {"name": "symmetry group", "value": sy.get("name", ""), "level": 3, "label": "exact"},
            {"name": "rigidity rank / flex dimension mod rotations", "value": f"{mo.get('rigidity_rank')} / {mo.get('flex_dim_mod_rotations')}", "level": 3, "label": "exact"},
            {"name": "descending index", "value": mo.get("descending_index"), "level": 3, "label": "exact"},
            {"name": "nondegenerate", "value": "yes" if mo.get("nondegenerate") else "no", "level": 3, "label": "exact"},
        ]
    X = t["X"]
    G = [[round(sum(X[p][k] * X[q][k] for k in range(3)), 4) for q in range(12)] for p in range(12)]
    if t["k"] == 30:                                 # DOD: the stored stress is one extreme ray; the uniform weight is a positive stress
        t = dict(t, sigma=[1 / 30] * 30)
    contacts = [{"pair": list(pq), "sigma": round(s, 6)} for pq, s in zip(t["pairs"], t["sigma"])]
    stressed = {i for pq, s in zip(t["pairs"], t["sigma"]) if s > 1e-9 for i in pq}
    rattlers = [i for i in range(12) if i not in stressed]
    nodes, face = schlegel(np.array(X, float), [tuple(pq) for pq in t["pairs"]])
    fm = {
        "layout": "atlas-entity", "atlas": "tammes", "eid": f"tammes/{slug}", "meta_default": "tammes/n12-default",
        "title": f"N = 12, r = {t['r']:.10f}" + (f" ({name})" if name else ""),
        "permalink": url, "level": level, "value_name": "r", "value": f"{t['r']:.10f}",
        "values": values, "properties": props,
        "coordinates": [[round(c, 6) for c in p] for p in X], "gram": G, "contacts": contacts,
        "scene": {"points": X, "labels": True, "pointCaps": theta / 2, "arcs": t["pairs"],
                  "arcWeights": [float(s) for s in t["sigma"]], "rattlers": rattlers,
                  "alt": "12 points on the sphere with caps of radius θ/2 and the contact graph; drag to rotate"},
        "scene_note": "caps of angular radius θ/2 about each point; contact arcs drawn with width proportional to their stress",
        "graph": {"nodes": nodes, "edges": [[p, q, round(float(s), 6)] for (p, q), s in zip(t["pairs"], t["sigma"])],
                  "rattlers": rattlers, "outer": face,
                  "note": "Schlegel drawing: central projection through the largest face of the convex hull, so contact arcs "
                          "become straight segments; width proportional to stress (the kisscrit stresses, summing to 1)"},
        "stress_note": "stresses from kisscrit (data/n12_above1.json), normalized to sum 1",
        "provenance": {"source": "kisscrit", "text": f"From kisscrit v0.1.0 (doi:10.5281/zenodo.23603269): data/n12_above1.json"
                       + (", data/exact/critical-configs-n12.json (entry " + lab + ")" if e else "") + "."},
        "prev": f"/atlas/tammes/{slugs[pos - 1]}/" if pos > 0 else None,
        "next": f"/atlas/tammes/{slugs[pos + 1]}/" if pos + 1 < len(order) else None,
    }
    text = "---\n# generated by _scripts/kisscrit_import.py; do not edit. Edit _data/atlas/entity_meta.yml and notes.yml.\n"
    text += "".join(f"{k}: {json.dumps(v, ensure_ascii=False)}\n" for k, v in fm.items()) + "---\n"
    (outdir / f"{slug}.md").write_text(text)

with open(a.out, "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
    w.writeheader(); w.writerows(rows)
print(f"wrote {len(rows)} rows and entry pages to {a.out} and {outdir}")
