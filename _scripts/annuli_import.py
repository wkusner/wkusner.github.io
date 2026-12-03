#!/usr/bin/env python3
"""Closed free boundary minimal annuli of TR-2026-1: table rows and entry pages with a 3D mesh.

Reads _data/atlas/annuli_params.json (the parameters of each annulus) and computes the surface with the
code of TR-2026-1 (computations.zip in the personal-communication repository, unpacked):

  genus one:  families/E/ext_geom.grid  (the Hill equation f'' = T f with elliptic T, integrated in the strip)
  genus two:  families/G2/g2core.Strip2.X  (the closed theta-function form), start points in families/G2, G3

One theta-period is computed; the others follow by the rotation that carries the line theta = 0 to theta = P,
which is fitted to the computed points and checked.  The sphere is fitted to the edges and checked.

  python3 _scripts/annuli_import.py --families <TR-2026-1 computations>/families [--only id,id] [--reuse]

The --families path is put on sys.path first. --reuse keeps the 3D scene and the checks of existing pages and
rewrites only their text (statuses, labels, provenance), so pages built from stored meshes need no recomputation.
"""
import argparse, csv, json, math, pathlib, sys, time
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("--families", required=True, help="the families/ folder of TR-2026-1's computations.zip")
ap.add_argument("--rows", type=int, default=240, help="about how many theta rows per annulus")
ap.add_argument("--only", default="", help="comma-separated ids to (re)compute; the others keep their pages")
ap.add_argument("--g2-meshes", default="", help="folder of stored genus-two meshes (V, t, theta), named by the entry's mesh key")
ap.add_argument("--reuse", action="store_true", help="keep the scene and checks of existing pages; rewrite the text only")
a = ap.parse_args()
FAM = pathlib.Path(a.families).expanduser().resolve()
sys.path[:0] = [str(FAM / "E"), str(FAM / "G2")]

ROOT = pathlib.Path(".")
spec = json.loads((ROOT / "_data/atlas/annuli_params.json").read_text())
OUT = ROOT / "_atlas_entities/annuli"
OUT.mkdir(parents=True, exist_ok=True)


def sphere_fit(P):
    A = np.c_[2 * P, np.ones(len(P))]; b = (P * P).sum(1)
    x, *_ = np.linalg.lstsq(A, b, rcond=None); c = x[:3]
    return c, math.sqrt(x[3] + c @ c)


def kabsch(A, B):
    ca, cb = A.mean(0), B.mean(0); H = (A - ca).T @ (B - cb); U, S, Vt = np.linalg.svd(H)
    d = np.sign(np.linalg.det(Vt.T @ U.T)); R = Vt.T @ np.diag([1, 1, d]) @ U.T
    return R, cb - R @ ca


def frame_of(X):
    """centre of the fitted sphere, and the rigid motion carrying the row theta = 0 to the row theta = P"""
    c, Rad = sphere_fit(np.r_[X[:, 0], X[:, -1]])
    Rot, s = kabsch(X[0] - c, X[-1] - c)
    return c, Rad, Rot, s


def close_up(X, n, frame=None):
    """X: one period (rows theta in [0, P], columns t). Centre on the fitted sphere, then add n - 1 rotated copies."""
    c, Rad, Rot, s = frame or frame_of(X)
    X = X - c
    fit = float(np.abs((Rot @ X[0].T).T + s - X[-1]).max())
    pieces, Y = [X[:-1]], X
    for _ in range(1, n):
        Y = np.einsum("ij,abj->abi", Rot, Y) + s; pieces.append(Y[:-1])
    last = (np.einsum("ij,abj->abi", Rot, Y) + s)[:1]
    full = np.concatenate(pieces + [last], axis=0)
    checks = dict(radius=float(Rad), period_rotation_fit=fit, closing=float(np.abs(full[-1] - full[0]).max()),
                  edges_on_sphere=float(max(abs(np.linalg.norm(full[:, 0], axis=1) - 1).max(),
                                            abs(np.linalg.norm(full[:, -1], axis=1) - 1).max())),
                  rotation_angle_deg=float(math.degrees(math.acos(max(-1, min(1, (np.trace(Rot) - 1) / 2))))))
    return full, checks


EDGE_ROWS = 60      # rows per period for the boundary curves when the mesh is coarser


def area_of(D, P, n):
    """area = half the edge length; on the edges |X_theta| = D/2 (periodic trapezoid rule over one period)"""
    h = P / (len(D) - 1)
    L = h * (D[:-1, 0] + D[:-1, -1]).sum() / 2
    return n * L / 2


def genus_one(p, n, per, nt=17):
    if p.get("d2", 1.0) < 1e-3:          # near the soliton point the double-precision ODE loses the period: use 30 digits
        X, D, P = genus_one_mp(p, per, nt)
        edges = None
    else:
        from ext_geom import grid
        G = grid(p["r1"], p["S2"], p["P2"], 0.0, -p["S"], p["S"], nt=nt, nth=per + 1)
        X, D, P = G["X"], G["D"], G["P"]
        edges = grid(p["r1"], p["S2"], p["P2"], 0.0, -p["S"], p["S"], nt=2, nth=EDGE_ROWS + 1)["X"] if per < EDGE_ROWS else None
    frame = frame_of(X)                  # the rows of the mesh fix the rotation (two edge points per row would not)
    full, checks = close_up(X, n, frame)
    checks["area"] = float(area_of(D, P, n))
    E = close_up(edges, n, frame)[0] if edges is not None else full[:, [0, -1]]
    return full, checks, E


def genus_one_mp(p, per, nt, dps=30):
    """the same surface with mp_core's Taylor integrator: 0 -> t_j along the real axis, then up the line t = t_j"""
    import mpmath as mp
    import mp_core
    mp.mp.dps = dps
    C = mp_core.Curve(p["r1"], p["S2"], p["P2"]); y0 = C.y0(0)
    from core_B import Cv
    P = Cv(p["r1"], p["S2"], p["P2"]).P
    X = np.zeros((per + 1, nt, 3)); D = np.zeros((per + 1, nt))
    for j, t in enumerate(np.linspace(-p["S"], p["S"], nt)):
        y = mp_core.taylor_seg(y0, C.a, C.b, 0, mp.mpf(t))
        X[0, j] = [float(v) for v in mp_core.X_of(y)]; D[0, j] = float(mp_core.D_of(y))
        for k in range(1, per + 1):
            y = mp_core.taylor_seg(y, C.a, C.b, mp.mpc(t, P * (k - 1) / per), mp.mpc(t, P * k / per))
            X[k, j] = [float(v) for v in mp_core.X_of(y)]; D[k, j] = float(mp_core.D_of(y))
    return X, D, P


G2SRC = {"18/11": "G2/s4_18-11_rot_40.json", "23/14": "G3/sol_23-14.json", "41/25": "G2/s4_eps0.6_rot41-25_40.json"}


def genus_two(key, n, per, nt=15):
    import mpmath as mp
    mp.mp.dps = 20
    from g2core import Strip2
    d = json.loads((FAM / G2SRC[key]).read_text())
    g = Strip2([mp.mpf(x) for x in d["lams"]]); S = float(mp.mpf(d["S"]))
    P = float(mp.mpf(d["P"])) if "P" in d else float(1 / abs(mp.im(g.U[0])))   # i P U = (1, 2)
    def sample(rows, ts):
        X = np.zeros((rows + 1, len(ts), 3))
        for i, th in enumerate(np.linspace(0, P, rows + 1)):
            for j, t in enumerate(ts):
                X[i, j] = [float(v) for v in g.X(mp.mpc(t, th))[0]]
        return X
    X = sample(per, np.linspace(-S, S, nt))
    edges = sample(EDGE_ROWS, [-S, S])
    frame = frame_of(X)
    full, checks = close_up(X, n, frame)
    return full, checks, close_up(edges, n, frame)[0]


def mesh_from_file(path, rows_target):
    """a stored closed mesh V[t, theta] (theta over the whole annulus, last row = first): subsample for the page,
    keep the edges at higher resolution, recentre on the fitted sphere and check it"""
    z = np.load(path); V = np.asarray(z["V"], float)          # (nt, ntheta, 3)
    X = np.transpose(V, (1, 0, 2))                             # rows theta, columns t
    if np.abs(X[0] - X[-1]).max() > 1e-8:                      # close the loop if the file leaves it open
        X = np.concatenate([X, X[:1]], axis=0)
    c, Rad = sphere_fit(np.r_[X[:, 0], X[:, -1]]); X = X - c
    nth, nt = X.shape[0], X.shape[1]
    rstep = max(1, (nth - 1) // rows_target); cstep = max(1, (nt - 1) // 14)
    rows = list(range(0, nth - 1, rstep)) + [nth - 1]; cols = list(range(0, nt - 1, cstep)) + [nt - 1]
    estep = max(1, (nth - 1) // (4 * rows_target))
    erows = list(range(0, nth - 1, estep)) + [nth - 1]
    checks = dict(radius=float(Rad), closing=float(np.abs(X[-1] - X[0]).max()),
                  edges_on_sphere=float(max(abs(np.linalg.norm(X[:, 0], axis=1) - 1).max(), abs(np.linalg.norm(X[:, -1], axis=1) - 1).max())),
                  period_rotation_fit=0.0, rotation_angle_deg=float("nan"))
    return X[np.ix_(rows, cols)], checks, X[np.ix_(erows, [0, nt - 1])]


def rnd(X, k=3):
    return [[[round(float(v), k) for v in p] for p in row] for row in X]


FAMILY = {
    "cover": ("Critical catenoid, {k}-fold cover", "critical catenoid (cover)"),
    "inner": ("Inner band (FHM), rot = {rot}", "inner band (FHM)"),
    "outer": ("Outer band, rot = {rot}", "outer band"),
    "genus2": ("Genus-two annulus, rot = {rot}", "genus two"),
}
STATUS = {
    "cover": ("cited", "Classical; the k-fold cover has 2k − 1 Steklov eigenvalues below 1, proved in TR-2026-1 (N1)."),
    "inner-proved": ("proved", "Proved (computer-assisted, level 2) in TR-2026-1, (N6): a parametric Krawczyk test on the edge equations and the intermediate value theorem; unrefereed. Also [FHM23, proof of Thm 1.1], where rot = 3/5 is proved with one numerically evaluated sign condition and 4/7, 5/8 \"similarly\"."),
    "inner-proved-tr": ("proved", "Proved (computer-assisted, level 2) in TR-2026-1, (N6): a parametric Krawczyk test on the edge equations and the intermediate value theorem; unrefereed. Not treated in [FHM23]."),
    "inner-similar": ("cited", "Fernández–Hauswirth–Mira prove rot = 3/5 and state that 4/7, 5/8, 5/9 are proved similarly [FHM23, proof of Thm 1.1]; for 5/9 no proof is given here; closure and invariants computed in TR-2026-1 (level 0)."),
    "inner": ("computed", "Closure computed in TR-2026-1 (Table 3) on the traced inner-band branch; that this branch is the curve of Fernández–Hauswirth–Mira is proved near the catenoid, given the dictionary of TR-2026-1, and computed along the rest. They conjecture an annulus at every rational period in (1/2, 0.6662)."),
    "outer": ("computed", "Closure computed in TR-2026-1 (Table 3; level 0). A Krawczyk test in ball arithmetic for a Galerkin truncation, at two truncation orders, passes (level 2, truncated; not a proof); the test is sealed as S-2026-14. TR-2026-1 proves that the outer band contains an annulus for every rational rot > R₀, with R₀ not explicit; whether R₀ lies below this closure is not known."),
    "outer-extra": ("computed", "Closure computed with the code of TR-2026-1 and published here (level 0). TR-2026-1 names it (row 3 and §1) but does not tabulate it. Its Krawczyk test for a Galerkin truncation at two orders (level 2, truncated; not a proof) is sealed as S-2026-14."),
    "genus2-extra": ("computed", "Closure on the genus-two branch x₃ = 2 of TR-2026-1, computed with its code and published here with its invariants (level 0). TR-2026-1 reports closures at 59 fractions on this branch (§6) and tabulates 18/11, 23/14 and 41/25. Its Krawczyk test for the Fourier truncation N_G = 110 (level 2, truncated; not a proof) is sealed as S-2026-13."),
    "genus2": ("proved", "Proved (computer-assisted, level 2) in TR-2026-1, Theorem 7, relative to standard finite-gap theory; unrefereed."),
}


def status_of(e):
    f, r = e["family"], e["rot"]
    if f == "cover": return "cover"
    if f == "inner": return "inner-proved" if r in ("3/5", "4/7", "5/8") else "inner-proved-tr" if r == "7/12" else "inner-similar" if r == "5/9" else "inner"
    if f == "outer": return "outer-extra" if e.get("extra") else "outer"
    return "genus2-extra" if e.get("extra") else "genus2"


def frac(r):
    if "/" in r:
        m, n = r.split("/"); return int(m) / int(n)
    return float(r)


entries = spec["annuli"]
order = {"cover": 0, "inner": 1, "outer": 2, "genus2": 3}
entries.sort(key=lambda e: (order[e["family"]], e.get("k", 0), -frac(e["rot"])))
only = set(x for x in a.only.split(",") if x)
rows = []
slugs = [e["id"] for e in entries]
for pos, e in enumerate(entries):
    slug, f, n, tr = e["id"], e["family"], e["n"], e["tr"]
    url = f"/atlas/minimal-annuli/{slug}/"
    st_key = status_of(e); status, status_text = STATUS[st_key]
    title = FAMILY[f][0].format(k=e.get("k"), rot=e["rot"])
    embedded = "yes" if f == "cover" and e.get("k") == 1 else "no"
    page = OUT / f"{slug}.md"
    checks = {}
    if slug == "cover1" or (only and slug not in only and page.exists()):
        if page.exists():
            m = __import__("re").search(r'^area_computed: (.*)$', page.read_text(), __import__("re").M)
            if m: checks["area"] = json.loads(m.group(1))
        rows.append({"id": ("CC" if slug == "cover1" else f"CC×{e['k']}" if f == "cover" else
                            ("FHM " if f == "inner" else "O " if f == "outer" else "G2 ") + e["rot"]),
                     "family": FAMILY[f][1], "rot": e["rot"], "rot_dec": f"{frac(e['rot']):.6f}", "periods": n,
                     "area": tr.get("area") or (f"{checks['area']:.4f}" if checks.get("area") else ""), "steklov_index": tr.get("I_St", ""), "symmetry": tr.get("sym", ""),
                     "self_crossings": tr.get("cr", ""), "embedded": embedded, "status": status,
                     "source": ("TR-2026-1, row 3 and §1 (not in Table 3); computed here" if f == "outer" else "TR-2026-1, §6 (not in Table 2); computed here") if e.get("extra") else ("FS11, FS16" if f == "cover" else "FHM23; TR-2026-1" if f == "inner" else "TR-2026-1"),
                     "seal": e.get("seal", ""),
                     "url": "/atlas/minimal-annuli/critical-catenoid/" if slug == "cover1" else url})
        continue                                     # cover1: the hand-written critical catenoid page
    t0 = time.time()
    reuse = a.reuse and page.exists() and slug not in only
    if reuse:
        old = {}
        for line in page.read_text().split("\n"):
            if ": " in line and not line.startswith("#"):
                k, v = line.split(": ", 1)
                try:
                    old[k] = json.loads(v)
                except ValueError:
                    pass
        scene = old["scene"]; checks = {}
        names = {"check here: edges on the unit sphere": "edges_on_sphere", "check here: closing after n periods": "closing",
                 "check here: area (half the edge length)": "area", "rotation per period (degrees)": "rotation_angle_deg"}
        for pr in old.get("properties", []):
            if pr["name"] in names:
                checks[names[pr["name"]]] = float(pr["value"])
        if old.get("area_computed"):
            checks["area"] = old["area_computed"]
        if f == "genus2" and e.get("extra"):
            checks["from_mesh"] = True
        if scene.get("surface", {}).get("type") == "grid":
            checks["rows_per_period"] = len(scene["surface"]["X"]) / n
    elif f == "cover":
        scene = {"surface": {"type": "catenoid", "h": 1.1996786402577337, "lambda": 0.460485088250134},
                 "alt": "the critical catenoid; this cover runs around it k times"}
        checks = {}
    else:
        per = max(10, math.ceil(a.rows / n))
        if f == "genus2" and e.get("mesh") and a.g2_meshes and (pathlib.Path(a.g2_meshes) / e["mesh"]).exists():
            X, checks, E = mesh_from_file(pathlib.Path(a.g2_meshes) / e["mesh"], max(240, 12 * n))
        elif f == "genus2":
            per = max(10, min(28, math.ceil(a.rows / n)))
            X, checks, E = genus_two(e["rot"], n, per)
        else:
            X, checks, E = genus_one(e["params"], n, per)
        assert checks["edges_on_sphere"] < 1e-7 and checks["closing"] < 1e-6, (slug, checks)
        checks["rows_per_period"] = len(X) / n
        checks["from_mesh"] = bool(f == "genus2" and e.get("mesh") and a.g2_meshes)
        scene = {"surface": {"type": "grid", "X": rnd(X), "edges": [rnd(E[:, [k]])  for k in (0, 1)]},
                 "alt": f"{title}: drag to rotate; the free boundary in red"}
    p = e["params"]
    extra = bool(e.get("extra"))
    lab = "computed here" if extra else "computed (TR-2026-1)"
    if f == "cover":
        values = [{"level": None, "label": "proved (classical)", "text": f"rot = 1; the {e['k']}-fold cover is the strip over n = {n} period{'s' if n > 1 else ''}"}]
    else:
        if status == "cited": rl, rlab = None, "cited [FHM23]"
        elif f == "genus2" and not extra: rl, rlab = 2, "proved (computer-assisted; TR-2026-1, Theorem 7)"
        elif f == "inner" and status == "proved": rl, rlab = 2, "proved (computer-assisted; TR-2026-1, (N6))"
        else: rl, rlab = 0, lab
        values = [{"level": rl, "label": rlab, "text": f"rot = {e['rot']}, so the strip closes after n = {n} period{'s' if n > 1 else ''} (TR-2026-1, Lemma 13)"}]
    if f != "cover" and tr.get("area"):
        values.append({"level": 0, "label": lab, "text": f"area = {tr['area']} (= half the edge length)"})
    elif f != "cover" and checks.get("area"):
        values.append({"level": 0, "label": "computed here", "text": f"area ≈ {checks['area']:.4f} (= half the edge length; trapezoid rule on the mesh)"})
    else:
        values.append({"level": None, "label": "k times the critical catenoid", "text": f"area = {e['k']} × area of the critical catenoid ≈ {tr['area']}"})
    props = []
    def prop(name, key, label=None, level=0):
        label = label or lab
        if tr.get(key) not in (None, ""):
            props.append({"name": name, "value": tr[key], "level": level, "label": label})
    prop("θ-periods n", "n", "", None)
    if f == "genus2":
        props.append({"name": "numerator m of rot", "value": e["rot"].split("/")[0], "level": None, "label": ""})
    else:
        prop("turning number m of the planar curvature line", "m")
    prop("winding number w", "w")
    prop("Steklov eigenvalues below 1 (with 0)", "I_St", "proved (TR-2026-1, N1)" if f == "cover" else lab, None if f == "cover" else 0)
    prop("symmetry group order (tested)", "sym")
    prop("self-crossings of one boundary curve", "cr")
    prop("crossings of the two boundary curves", "TxB")
    prop("distance to the axis (or 0, number of axis points)", "axis")
    if f == "genus2":
        prop("σ₁", "sigma1"); prop("interior max |X|", "maxX")
    props.append({"name": "embedded", "value": embedded, "level": None,
                  "label": "proved" if f == "cover" else "cited: an embedded one is the critical catenoid [CG26, PZ26, Sou26]"})
    if checks:
        props.append({"name": "check here: edges on the unit sphere", "value": f"{checks['edges_on_sphere']:.1e}", "level": 0, "label": "computed"})
        if not checks.get("from_mesh"):
            props.append({"name": "check here: closing after n periods", "value": f"{checks['closing']:.1e}", "level": 0, "label": "computed"})
        if checks.get("area") and checks.get("rows_per_period", 99) >= 32:
            props.append({"name": "check here: area (half the edge length)", "value": f"{checks['area']:.6f}", "level": 0, "label": "computed"})
        if math.isfinite(checks.get("rotation_angle_deg", float("nan"))):
            props.append({"name": "rotation per period (degrees)", "value": f"{checks['rotation_angle_deg']:.6f}", "level": 0, "label": "computed"})
    if f == "cover":
        par = ("Critical catenoid: $$T\\equiv\\mu^2$$, $$f_{1,2}=e^{\\mp\\mu\\zeta}/\\sqrt{2\\mu}$$, "
               "$$X=\\frac1{4\\mu^2}(\\cosh2\\mu t\\cos2\\mu\\theta,-\\cosh2\\mu t\\sin2\\mu\\theta,2\\mu t)$$, $$\\lvert t\\rvert\\le S_{cc}$$, "
               f"$$\\theta\\in\\mathbb R/({e['k']}\\pi/\\mu)\\mathbb Z$$ [TR-2026-1, row 1].")
    elif f == "genus2":
        par = ("Genus-two potential in Its–Matveev form: $$f_{1,2}=\\pm\\mathcal N e^{\\pm\\Omega\\zeta}\\theta(U\\zeta+W\\pm A)/\\theta(U\\zeta+W)$$, "
               "$$T=-2\\partial^2\\log\\theta(U\\zeta+W)+\\mathrm{const}$$ on the curve $$y^2=\\prod_1^5(\\lambda-\\lambda_i)$$ "
               f"[TR-2026-1, row 13]. $$S={tr['S']}$$, $$P={tr['P']}$$.")
    else:
        par = ("Normal form $$\\zeta=t+i\\theta$$, $$f''=Tf$$, $$f_1f_2'-f_1'f_2=1$$, "
               "$$\\Phi=\\tfrac12(f_2^2-f_1^2,\\,i(f_1^2+f_2^2),\\,2f_1f_2)$$, $$X=\\operatorname{Re}\\int\\Phi\\,d\\zeta$$, "
               "$$T'^2=2(T-r_1)(T^2-S_2T+P_2)$$, $$T(0)=r_1$$, symmetric pair, $$\\lvert t\\rvert\\le S$$ [TR-2026-1, §1]. "
               f"Here $$r_1={p['r1']:.10f}$$, $$S_2={p['S2']:.10f}$$, $$P_2={p['P2']:.10f}$$, $$S={p['S']:.10f}$$, "
               f"$$P={tr['P']}$$.")
        if f == "outer" and 0 <= p["r1"] - 4.8695925175519131 < 1e-6:     # near the soliton end, 10 digits of r1 do not fix rot
            par += (f" Near the soliton end $$r_1^*=4.8695925175519131$$, ten digits do not fix rot: "
                    f"$$r_1-r_1^*={p['r1'] - 4.8695925175519131:.1e}$$, $$r_1={p['r1']:.15f}$$.")
    fm = {
        "layout": "atlas-entity", "atlas": "annuli", "eid": f"annuli/{slug}", "meta_default": f"annuli/{f}",
        "title": title, "permalink": url, "level": 2 if (f == "genus2" and not extra) or (f == "inner" and status == "proved") else None if status in ("cited",) or f == "cover" else 0,
        "status_override": status, "status_text": status_text, "seal": e.get("seal") or None,
        "value_name": "rot", "value": e["rot"], "values": values, "properties": props,
        "parametrization": par, "scene": scene, "area_computed": checks.get("area"),
        "tags_extra": ([{"text": "proved (computer-assisted)"}, {"text": "Krawczyk test in ball arithmetic"}, {"text": "not elliptic (proved)"}]
                       if f == "genus2" and not extra else [{"text": "not tabulated in TR-2026-1"}, {"text": "computed here"}] if extra
                       else [{"text": "proved (computer-assisted)"}, {"text": "parametric Krawczyk test"}] if f == "inner" and status == "proved" else []),
        "scene_note": ("the free boundary curves in red; the inside of the surface is shaded blue-grey"
                       if f != "cover" else f"the critical catenoid; the {e['k']}-fold cover runs around it {e['k']} times"),
        "provenance": {"source": "computed here" if extra else "TR-2026-1",
                       "text": (spec["g2_extra_source"] if f == "genus2" else spec["extra_source"]) if extra else
                       (spec["source_g2"] if f == "genus2" else spec["source"] + ". " + (spec["solver"] if f in ("inner", "outer") else ""))},
        "prev": ("/atlas/minimal-annuli/critical-catenoid/" if slugs[pos - 1] == "cover1" else f"/atlas/minimal-annuli/{slugs[pos - 1]}/") if pos > 0 else None,
        "next": f"/atlas/minimal-annuli/{slugs[pos + 1]}/" if pos + 1 < len(slugs) else None,
    }
    text = "---\n# generated by _scripts/annuli_import.py; do not edit. Edit _data/atlas/entity_meta.yml and notes.yml.\n"
    text += "".join(f"{k}: {json.dumps(v, ensure_ascii=False)}\n" for k, v in fm.items()) + "---\n"
    page.write_text(text)
    rows.append({"id": ("CC" if slug == "cover1" else f"CC×{e['k']}" if f == "cover" else
                        ("FHM " if f == "inner" else "O " if f == "outer" else "G2 ") + e["rot"]),
                 "family": FAMILY[f][1], "rot": e["rot"], "rot_dec": f"{frac(e['rot']):.6f}", "periods": n,
                 "area": tr.get("area") or (f"{checks['area']:.4f}" if checks.get("area") else ""), "steklov_index": tr.get("I_St", ""), "symmetry": tr.get("sym", ""),
                 "self_crossings": tr.get("cr", ""), "embedded": embedded, "status": status,
                 "source": ("TR-2026-1, row 3 and §1 (not in Table 3); computed here" if f == "outer" else "TR-2026-1, §6 (not in Table 2); computed here") if e.get("extra") else ("FS11, FS16" if f == "cover" else "FHM23; TR-2026-1" if f == "inner" else "TR-2026-1"),
                 "seal": e.get("seal", ""),
                 "url": "/atlas/minimal-annuli/critical-catenoid/" if slug == "cover1" else url})
    print(f"{slug:14s} {time.time() - t0:6.1f}s {checks}", flush=True)

with open(ROOT / "_data/atlas/annuli.csv", "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0]), lineterminator="\n")
    w.writeheader(); w.writerows(rows)
print(f"wrote {len(rows)} rows")
