#!/usr/bin/env python3
"""Solved cases of the Tammes problem (N = 2..14 and 24): table rows and entry pages.

Configurations: closed forms where there is one (N = 2, 3, 4, 5, 6, 8, 11, 12, 24); otherwise the best of
many local maximizations of the least angle (N = 7, 9, 10, 13, 14), kept in _data/atlas/tammes_configs.json
and checked here against the angles in the literature.  For each N this script computes the contacts, a
positive stress (the weights of the balance condition), the rattlers, a Schlegel drawing of the contact
graph, and checks the minimal polynomial of r_max from [KKLS18, Table 2] against the configuration.

Writes _data/atlas/tammes.csv and _atlas_entities/tammes/solved-nNN.md.
Run from the repository root:  python3 _scripts/tammes_solved.py
"""
import json, math, pathlib
import numpy as np
import sys
import sympy as sp
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from atlas_geom import stress, schlegel, sym_order, exact_gram, polish_mp, fmt_in_c, label_values

phi = (1 + 5 ** 0.5) / 2
ROOT = pathlib.Path(".")
NUMERIC = json.loads((ROOT / "_data/atlas/tammes_configs.json").read_text())


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def icosahedron():
    P = []
    for s1 in (1, -1):
        for s2 in (1, -1):
            P += [[0, s1, s2 * phi], [s1, s2 * phi, 0], [s2 * phi, 0, s1]]
    return [unit(p) for p in P]


def snub_cube():
    """one chirality: even permutations of (±1, ±1/t, ±t) with an even number of plus signs,
    odd permutations with an odd number; t the tribonacci constant (t^3 = t^2 + t + 1)"""
    t = 1.839286755214161
    base = (1.0, 1 / t, t)
    P = []
    for perms, parity in (([(0, 1, 2), (1, 2, 0), (2, 0, 1)], 0), ([(1, 0, 2), (0, 2, 1), (2, 1, 0)], 1)):
        for p in perms:
            for signs in np.ndindex(2, 2, 2):
                s = [(-1) ** k for k in signs]
                if sum(1 for k in s if k > 0) % 2 == parity:
                    P.append(unit([s[i] * base[p[i]] for i in range(3)]))
    return P


def square_antiprism():
    # top square at angles k*90°, bottom square at 45° + k*90°, heights ±z; equal edges: side = slant
    # side: |p0 - p1|^2 = 2 (1 - z^2) (1 - cos 90°) ; slant: 2 - 2 (z * (-z) + (1 - z^2) cos 45°)
    f = lambda z: 2 * (1 - z * z) - (2 + 2 * z * z - 2 * (1 - z * z) * math.cos(math.pi / 4))
    lo, hi = 0.0, 0.9
    for _ in range(200):
        mid = (lo + hi) / 2
        (lo, hi) = (mid, hi) if f(lo) * f(mid) > 0 else (lo, mid)
    z = (lo + hi) / 2; rho = math.sqrt(1 - z * z)
    return [unit([rho * math.cos(k * math.pi / 2), rho * math.sin(k * math.pi / 2), z]) for k in range(4)] + \
           [unit([rho * math.cos(math.pi / 4 + k * math.pi / 2), rho * math.sin(math.pi / 4 + k * math.pi / 2), -z]) for k in range(4)]


X_EXACT = {
    2: [[0, 0, 1], [0, 0, -1]],
    3: [[1, 0, 0], [-0.5, 3 ** 0.5 / 2, 0], [-0.5, -(3 ** 0.5) / 2, 0]],
    4: [unit(v) for v in ([1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1])],
    5: [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-0.5, 3 ** 0.5 / 2, 0], [-0.5, -(3 ** 0.5) / 2, 0]],
    6: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
    8: square_antiprism(),
    12: icosahedron(),
    24: snub_cube(),
}
X_EXACT[11] = [p for p in icosahedron() if not (abs(p[0]) < 1e-12 and p[1] > 0 and p[2] > 0)]
assert len(X_EXACT[11]) == 11 and len(X_EXACT[24]) == 24

# (N, configuration, sources, theta in the literature (degrees, for the check), cos theta exact, r_max minimal polynomial [KKLS18, Table 2])
X = sp.symbols("X")
CASES = {
    2: ("antipodal pair", "", ["trivial"], 180.0, "−1", None),
    3: ("equilateral triangle", "on a great circle", ["FT43"], 120.0, "−1/2", X**2 - 6*X - 3),
    4: ("regular tetrahedron", "", ["FT43"], 109.4712206, "−1/3", X**2 - 4*X - 2),
    5: ("triangular bipyramid", "not unique: any two antipodal points with three points on their equator, no two closer than 90°", ["SvdW51"], 90.0, "0", X**2 - 2*X - 1),
    6: ("regular octahedron", "", ["FT43"], 90.0, "0", X**2 - 2*X - 1),
    7: ("", "unique and rigid [Dan86]", ["SvdW51", "Dan86"], 77.8695421, None, X**6 - 6*X**5 - 3*X**4 + 8*X**3 + 12*X**2 + 6*X + 1),
    8: ("square antiprism", "unique and rigid [Dan86]", ["SvdW51"], 74.8584922, "(2√2 − 1)/7", X**4 - 8*X**3 + 4*X**2 + 8*X + 2),
    9: ("", "unique and rigid [Dan86]", ["SvdW51", "Dan86"], 70.5287794, "1/3", 2*X**2 - 2*X - 1),
    10: ("", "unique and rigid [Dan86]", ["Dan86", "Har86"], 66.1468220, None, 4*X**6 - 30*X**5 + 17*X**4 + 24*X**3 - 4*X**2 - 6*X - 1),
    11: ("regular icosahedron minus one vertex", "unique [Dan86]", ["Dan86", "Bor83"], 63.4349488, "1/√5", X**4 - 6*X**3 + X**2 + 4*X + 1),
    12: ("regular icosahedron", "unique and rigid [Dan86]", ["FT43"], 63.4349488, "1/√5", X**4 - 6*X**3 + X**2 + 4*X + 1),
    13: ("", "unique up to isometry [MT12]", ["MT12"], 57.1367031, None, None),
    14: ("", "", ["MT15"], 55.6705700, None, None),
    24: ("snub cube", "", ["Rob61"], 43.6907671, None, X**6 - 10*X**5 + 23*X**4 + 20*X**3 - 5*X**2 - 6*X - 1),
}
SLUG = {N: f"solved-n{N:02d}" for N in CASES}
C_IDENTIFIED = {14: [4, -2, 3, 0, -1]}     # 4c⁴ − 2c³ + 3c² − 1 = 0: PSLQ (mpmath.findpoly) at 80 digits on the polished configuration


def config(N):
    if N in X_EXACT:
        return np.array([unit(p) for p in X_EXACT[N]])
    return np.array([unit(p) for p in NUMERIC[str(N)]["X"]])


def orient(Xm):
    """rotate so the axis of the most distinct principal moment is z (a symmetry axis when there is one)"""
    M = Xm.T @ Xm
    w, V = np.linalg.eigh(M)
    gaps = [min(abs(w[k] - w[j]) for j in range(3) if j != k) for k in range(3)]
    k = int(np.argmax(gaps)); order = [j for j in range(3) if j != k] + [k]
    R = V[:, order]
    if np.linalg.det(R) < 0:
        R[:, 0] *= -1
    return Xm @ R


def contacts_of(Xm, tol=1e-8):
    N = len(Xm); G = Xm @ Xm.T; I, J = np.triu_indices(N, 1)
    c = G[I, J].max()
    E = [(int(i), int(j)) for i, j in zip(I, J) if G[i, j] > c - tol]
    return c, E


SUP = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")


def fmt_poly(p, var):
    """integer polynomial as 'a r⁶ − b r⁵ + … = 0' in the variable name var"""
    P = sp.Poly(p, p.free_symbols.pop() if p.free_symbols else X)
    _, P = P.primitive() if P.LC() > 0 else (-P).primitive()
    terms = []
    for (k,), a in sorted(P.terms(), key=lambda t: -t[0][0]):
        a = int(a); mag = abs(a)
        mon = "" if k == 0 else var + (str(k).translate(SUP) if k > 1 else "")
        body = str(mag) if k == 0 else (("" if mag == 1 else str(mag)) + mon)
        terms.append(("−" if a < 0 else "+", body))
    out = ("−" if terms[0][0] == "−" else "") + terms[0][1]
    for sg, body in terms[1:]:
        out += f" {sg} {body}"
    return out + " = 0"


def main():
    outdir = ROOT / "_atlas_entities/tammes"
    outdir.mkdir(parents=True, exist_ok=True)
    for f in outdir.glob("solved-*.md"):
        f.unlink()
    rows = []
    Ns = sorted(CASES)
    for pos, N in enumerate(Ns):
        name, note, src, th_lit, c_exact, rpoly = CASES[N]
        Xm = orient(config(N))
        c, E = contacts_of(Xm)
        theta = math.degrees(math.acos(max(-1.0, min(1.0, c))))
        assert abs(theta - th_lit) < 5e-7, (N, theta, th_lit)
        s = math.sin(math.radians(theta) / 2); r = s / (1 - s) if s < 1 - 1e-12 else math.inf
        w, sdim, positive = stress(Xm, E) if E and N > 2 else (np.ones(len(E)), 0, True)
        deg = [0] * N
        stressed = [0] * N
        for (i, j), we in zip(E, w):
            deg[i] += 1; deg[j] += 1
            if we > 1e-9:
                stressed[i] += 1; stressed[j] += 1
        rattlers = [i for i in range(N) if stressed[i] == 0]
        values = []
        exact_note = ""
        if rpoly is not None:
            val = float(rpoly.subs(X, r))
            dval = float(sp.diff(rpoly, X).subs(X, r))
            assert abs(val / dval) < 1e-9, (N, val)
            assert sp.Poly(rpoly, X).is_irreducible
            # minimal polynomial of cos theta from that of r: c = 1 - 2 r^2/(1 + r)^2
            C = sp.symbols("C")
            res = sp.resultant(sp.Poly(rpoly, X).as_expr(), sp.expand((1 + X) ** 2 * (1 - C) - 2 * X ** 2), X)
            facs = [f for f, _ in sp.factor_list(res, C)[1]]
            cpoly = min(facs, key=lambda f: abs(float(f.subs(C, c))))
            cstr = fmt_poly(sp.expand(cpoly), "c")
            text = f"r = r_max: {fmt_poly(rpoly, 'r')}"
            if c_exact:
                text = f"c = cos θ = {c_exact};  " + text
            else:
                text = f"c = cos θ: {cstr};  " + text
            values.append({"level": 3, "label": "exact (closed form); r-polynomial as in [KKLS18, Table 2]", "text": text} if c_exact else
                          {"level": 1, "label": "cited [KKLS18, Table 2]; consistent here to 10⁻⁹", "text": text})
            exact_note = f"minimal polynomial of r_max from [KKLS18, Table 2], checked against this configuration to 10⁻⁹"
        elif c_exact:
            values.append({"level": 3, "label": "exact", "text": f"c = cos θ = {c_exact}"})
        rtxt = f"{r:.10f}" if math.isfinite(r) else "∞ (no bound)"
        values.append({"level": 0, "label": "double precision", "text": f"θ = {theta:.10f}°,  c = {c:.12f},  r_max = {rtxt}"})
        # exact (or identified) Gram matrix
        cco = None
        if rpoly is not None:
            cco = [int(v) for v in sp.Poly(sp.expand(cpoly), cpoly.free_symbols.pop()).primitive()[1].all_coeffs()]
        elif N in C_IDENTIFIED:
            cco = C_IDENTIFIED[N]
        gx = None
        if N <= 6 or N == 9:
            G0 = Xm @ Xm.T; vals = sorted({round(float(v), 9) for v in G0.ravel()}, reverse=True)
            leg = [dict(expr=str(sp.nsimplify(v, tolerance=1e-9, rational=True)).replace("-", "−"), value=v) for v in vals]
            lab = [[min(range(len(vals)), key=lambda k: abs(vals[k] - G0[i, j])) for j in range(N)] for i in range(N)]
            gx = label_values(leg, lab, c)
            gnote = "Gram matrix with rational entries, read off the closed form."
        elif cco is not None:
            gx = exact_gram(Xm, E, cco[::-1] if False else cco, nicer=fmt_in_c)
            gnote = ("Entries in Q(c), found by PSLQ at 60 digits after Newton refinement of the contact equations; "
                     "identified, not verified exactly." + (" The polynomial of c is itself identified (PSLQ at 80 digits)." if N in C_IDENTIFIED else ""))
        if N in C_IDENTIFIED:
            values.insert(-1, {"level": 1, "label": "identified (80 digits)", "text": "c = cos θ: " + fmt_poly(sum(int(a) * sp.Symbol('c') ** k for k, a in enumerate(reversed(C_IDENTIFIED[N]))), "c")})
        pol = polish_mp(Xm, E, dps=50) if N >= 7 else None
        if pol is not None:
            import mpmath as mp
            values.insert(-1, {"level": 1, "label": "high precision", "text": f"c = cos θ = {mp.nstr(pol[1], 40)} (Newton on the contact equations, 50 digits)"})
        slug = SLUG[N]; url = f"/atlas/tammes/{slug}/"
        nodes, face = schlegel(Xm, E)
        props = [
            {"name": "contacts", "value": len(E), "level": 0, "label": "computed"},
            {"name": "contact degrees", "value": ", ".join(f"{d}×{deg.count(d)}" for d in sorted(set(deg), reverse=True)), "level": 0, "label": "computed"},
            {"name": "rattlers (points with no stress)", "value": (("point " if len(rattlers) == 1 else "points ") + ", ".join(map(str, rattlers))) if rattlers else "none", "level": 0, "label": "computed"},
            {"name": "self-stresses (dimension)", "value": sdim, "level": 0, "label": "computed"},
            {"name": "positive stress on every contact", "value": "yes" if positive else "no", "level": 0, "label": "computed"},
            {"name": "symmetry group order (with reflections)", "value": sym_order(Xm), "level": 0, "label": "computed"},
            {"name": "optimal configurations", "value": note or "—", "level": None, "label": "cited"},
        ]
        rows.append({"N": N, "min_angle_deg": f"{theta:.7f}", "kissing_radius": f"{r:.10f}" if math.isfinite(r) else "∞", "contacts": len(E),
                     "configuration": (name or "—") + (" (not unique)" if N == 5 else ""),
                     "status": "cited", "source": ", ".join(src), "url": url})
        fm = {
            "layout": "atlas-entity", "atlas": "tammes", "eid": f"tammes/{slug}", "title": f"Tammes, N = {N}",
            "subtitle": name, "permalink": url, "level": 3 if c_exact else 1,
            "value_name": "θ", "value": f"{theta:.4f}°",
            "values": values, "gram_exact_note": exact_note,
            "properties": props,
            "coordinates": [[round(float(x), 10) for x in p] for p in Xm],
            "gram": [[round(float(x), 4) for x in row] for row in (Xm @ Xm.T)],
            "gram_exact": gx[0] if gx else None, "gram_values": gx[1] if gx else None,
            "gram_values_note": gnote if gx else "",
            "contacts": [{"pair": [i, j], "sigma": round(float(we), 6)} for (i, j), we in zip(E, w)],
            "stress_note": ("stress unique up to scale" if sdim == 1 else
                            f"self-stresses form a {sdim}-dimensional space; shown: the one with the largest least weight") if N > 2 else "",
            "scene": {"points": [[float(x) for x in p] for p in Xm], "labels": True, "pointCaps": math.radians(theta) / 2,
                      "arcs": [[i, j] for i, j in E], "arcWeights": [float(we) for we in w], "rattlers": rattlers,
                      "alt": f"{N} points with caps of radius θ/2 and their contact graph"},
            "scene_note": "caps of angular radius θ/2 about each point; contact arcs drawn with width proportional to their stress",
            "graph": {"nodes": nodes, "edges": [[i, j, round(float(we), 6)] for (i, j), we in zip(E, w)], "rattlers": rattlers,
                      "outer": face, "note": ("Schlegel drawing: central projection through the largest face of the convex hull, "
                                              "so contact arcs become straight segments; width proportional to stress")},
            "provenance": {"source": "_scripts/tammes_solved.py", "configs": "closed form" if N in X_EXACT else "_data/atlas/tammes_configs.json"},
            "prev": f"/atlas/tammes/{SLUG[Ns[pos - 1]]}/" if pos > 0 else None,
            "next": f"/atlas/tammes/{SLUG[Ns[pos + 1]]}/" if pos + 1 < len(Ns) else None,
        }
        text = "---\n# generated by _scripts/tammes_solved.py; do not edit. Edit _data/atlas/entity_meta.yml and notes.yml.\n"
        text += "".join(f"{k}: {json.dumps(v, ensure_ascii=False)}\n" for k, v in fm.items())
        text += "---\n"
        (outdir / f"{slug}.md").write_text(text)
        print(f"N={N:2d} θ={theta:.7f} contacts={len(E):2d} stress dim={sdim} positive={positive} rattlers={rattlers}")
    import csv
    with open(ROOT / "_data/atlas/tammes.csv", "w", newline="") as fh:
        wr = csv.DictWriter(fh, fieldnames=list(rows[0]), lineterminator="\n")
        wr.writeheader(); wr.writerows(rows)


if __name__ == "__main__":
    main()
