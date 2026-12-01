"""Shared geometry for atlas entry pages: positive stresses of contact graphs, Schlegel drawings, symmetry order."""
import math
import numpy as np
from scipy.optimize import linprog
from scipy.spatial import ConvexHull


def stress(Xm, E):
    """weights w_e >= 0, sum 1, with sum_j w_ij (x_j - <x_i,x_j> x_i) = 0 at every point.
    Returns w (maximizing the least weight), the dimension of the space of self-stresses, and whether w > 0."""
    N = len(Xm); A = np.zeros((3 * N, len(E)))
    for e, (i, j) in enumerate(E):
        A[3 * i:3 * i + 3, e] = Xm[j] - (Xm[i] @ Xm[j]) * Xm[i]
        A[3 * j:3 * j + 3, e] = Xm[i] - (Xm[i] @ Xm[j]) * Xm[j]
    sv = np.linalg.svd(A, compute_uv=False)
    rank = int((sv > 1e-9 * sv[0]).sum()) if len(sv) else 0
    dim = len(E) - rank
    m = len(E)
    # variables (w_1..w_m, t): maximize t, A w = 0, sum w = 1, w_e >= t
    c = np.r_[np.zeros(m), -1.0]
    Aeq = np.r_[np.c_[A, np.zeros(3 * N)], [np.r_[np.ones(m), 0.0]]]
    beq = np.r_[np.zeros(3 * N), 1.0]
    Aub = np.c_[-np.eye(m), np.ones(m)]
    r = linprog(c, A_ub=Aub, b_ub=np.zeros(m), A_eq=Aeq, b_eq=beq, bounds=[(0, None)] * m + [(None, None)], method="highs")
    w = np.clip(r.x[:m], 0, None) if r.status == 0 else np.zeros(m)
    return w, dim, bool(r.status == 0 and r.x[-1] > 1e-9)


def schlegel(Xm, E):
    """straight-line drawing of the contact graph: central projection through the largest face of the convex hull"""
    N = len(Xm)
    if N <= 3:
        ang = np.linspace(0, 2 * np.pi, N, endpoint=False) + np.pi / 2
        return [[round(float(np.cos(a)), 4), round(float(np.sin(a)), 4)] for a in ang] if N == 3 else [[0, 0.8], [0, -0.8]], None
    if np.linalg.svd(Xm, compute_uv=False)[2] < 1e-9:      # all points on one great circle: draw them in its plane
        _, _, Vt = np.linalg.svd(Xm); P = Xm @ Vt[:2].T; P /= np.abs(P).max()
        return [[round(float(x), 4), round(float(y), 4)] for x, y in P], None
    hull = ConvexHull(Xm)
    faces = {}
    for simplex, eq in zip(hull.simplices, hull.equations):
        key = tuple(np.round(eq, 7))
        faces.setdefault(key, set()).update(int(v) for v in simplex)
    best = max(faces.items(), key=lambda kv: (len(kv[1]), -kv[0][3]))
    u = np.array(best[0][:3]); h = -best[0][3]
    lim = math.inf
    for key in faces:
        n = np.array(key[:3]); hg = -key[3]
        if key == best[0]:
            continue
        d = n @ u
        if d > 1e-9:
            lim = min(lim, hg / d)
    rho = h + 0.5 * (min(lim, 3.0) - h)
    a = np.cross(u, [1, 0, 0] if abs(u[0]) < 0.9 else [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(u, a)
    P = []
    for v in Xm:
        t = rho / (rho - v @ u)
        y = rho * u + t * (v - rho * u)
        P.append([y @ a, y @ b])
    P = np.array(P); P -= P.mean(0); P /= np.abs(P).max()
    return [[round(float(x), 4), round(float(y), 4)] for x, y in P], sorted(best[1])


def sym_order(Xm, tol=1e-6):
    """number of orthogonal maps (rotations and reflections) that permute the points"""
    N = len(Xm)
    if N < 3:
        return "∞"
    base = None
    for a in range(N):
        for b in range(a + 1, N):
            for c in range(b + 1, N):
                if abs(np.linalg.det(Xm[[a, b, c]])) > 1e-3:
                    base = (a, b, c); break
            if base: break
        if base: break
    if base is None:
        return 4 * N if N >= 3 else "∞"         # points on a great circle: a regular polygon, D_N × Z_2
    a, b, c = base; G = Xm @ Xm.T; B = Xm[[a, b, c]].T; Binv = np.linalg.inv(B); count = 0
    for i in range(N):
        for j in range(N):
            if abs(G[i, j] - G[a, b]) > tol: continue
            for k in range(N):
                if abs(G[i, k] - G[a, c]) > tol or abs(G[j, k] - G[b, c]) > tol: continue
                M = Xm[[i, j, k]].T @ Binv
                if np.abs(M.T @ M - np.eye(3)).max() > 1e-6: continue
                Y = Xm @ M.T
                if np.abs(Y @ Xm.T - 1).min(axis=1).max() < 1e-6 and all(np.abs(Y @ Xm.T - 1).min(axis=0) < 1e-6):
                    count += 1
    return count


# ---------------------------------------------------------------- exact Gram matrices
def polish_mp(Xm, E, dps=60, iters=40):
    """Gauss-Newton at dps digits on |x_i|^2 = 1 and <x_i, x_j> = c for the contacts E (c free).
    Gauge: rotate so x_0 is the north pole and x_1 lies in the xz-plane, then hold x_0 fixed and x_1's y = 0.
    Returns (X, c) as mpmath matrices/numbers, or None if the contact system is not locally rigid or does not converge."""
    import mpmath as mp
    mp.mp.dps = dps
    X = np.asarray(Xm, float)
    a = X[0]; b = X[1] - (X[1] @ a) * a; b /= np.linalg.norm(b); R = np.array([b, np.cross(a, b), a])
    X = X @ R.T
    N = len(X)
    P = [[mp.mpf(float(v)) for v in p] for p in X]
    P[0] = [mp.mpf(0), mp.mpf(0), mp.mpf(1)]; P[1][1] = mp.mpf(0)
    c = mp.mpf(float(np.mean([X[i] @ X[j] for i, j in E])))
    idx = [(1, 0), (1, 2)] + [(i, k) for i in range(2, N) for k in range(3)]
    def F():
        out = [sum(P[i][k] ** 2 for k in range(3)) - 1 for i in range(1, N)]
        out += [sum(P[i][k] * P[j][k] for k in range(3)) - c for i, j in E]
        return out
    for _ in range(iters):
        f = F(); m = len(f); n = len(idx) + 1
        J = mp.zeros(m, n)
        for r, i in enumerate(range(1, N)):
            for col, (pi, k) in enumerate(idx):
                if pi == i: J[r, col] = 2 * P[i][k]
        for r0, (i, j) in enumerate(E):
            r = N - 1 + r0
            for col, (pi, k) in enumerate(idx):
                if pi == i: J[r, col] += P[j][k]
                if pi == j: J[r, col] += P[i][k]
            J[r, n - 1] = -1
        JT = J.T; A = JT * J; g = JT * mp.matrix(f)
        try:
            d = mp.lu_solve(A, -g)
        except ZeroDivisionError:
            return None
        for col, (pi, k) in enumerate(idx):
            P[pi][k] += d[col]
        c += d[n - 1]
        if mp.norm(d) < mp.mpf(10) ** (-dps + 8):
            break
    res = max(abs(v) for v in F())
    if res > mp.mpf(10) ** (-dps + 10):
        return None
    # rigidity check: the Jacobian must have full column rank (smallest singular value not tiny)
    sv = mp.svd_r(J, compute_uv=False)
    if min(sv) < mp.mpf(10) ** (-dps // 3):
        return None
    return P, c


def identify(g, c, cpoly_coeffs, dps=60):
    """g as a rational polynomial in c of degree < deg(cpoly), or a rational number; returns sympy expression or None"""
    import mpmath as mp, sympy as sp
    mp.mp.dps = dps
    C = sp.symbols("c")
    q = sp.nsimplify(sp.Float(mp.nstr(g, dps - 5), dps - 5), rational=True, tolerance=mp.mpf(10) ** (-dps + 15))
    if abs(sp.N(q, dps) - sp.Float(mp.nstr(g, dps - 5), dps - 5)) < 10 ** (-(dps - 15)) and sp.denom(q) < 10 ** 6:
        return sp.Rational(q)
    d = len(cpoly_coeffs) - 1
    if d < 2:
        return None
    rel = mp.pslq([g] + [c ** k for k in range(d)], maxcoeff=10 ** 8, maxsteps=10 ** 5)
    if not rel or rel[0] == 0:
        return None
    expr = -sum(sp.Rational(rel[k + 1], rel[0]) * C ** k for k in range(d))
    val = sum(mp.mpf(rel[k + 1]) * c ** k for k in range(d)) / (-rel[0])
    return expr if abs(val - g) < mp.mpf(10) ** (-dps + 15) else None


def exact_gram(Xm, E, cpoly_coeffs, nicer=None, dps=60):
    """Exact Gram matrix in Q(c): (labels matrix, legend [{label, expr, value}]) or None.
    nicer: optional function mapping a sympy expression in c to a nicer string (e.g. with surds)."""
    import mpmath as mp, sympy as sp
    pol = polish_mp(Xm, E, dps)
    if pol is None:
        return None
    P, c = pol
    N = len(P)
    G = [[sum(P[i][k] * P[j][k] for k in range(3)) for j in range(N)] for i in range(N)]
    vals = []
    lab = [[None] * N for _ in range(N)]
    for i in range(N):
        for j in range(N):
            for v_idx, (v, _) in enumerate(vals):
                if abs(G[i][j] - v) < mp.mpf(10) ** (-dps + 15):
                    lab[i][j] = v_idx; break
            else:
                vals.append((G[i][j], None)); lab[i][j] = len(vals) - 1
    legend = []
    for v, _ in vals:
        e = identify(v, c, cpoly_coeffs, dps)
        if e is None:
            return None
        s = nicer(e) if nicer else str(e)
        legend.append(dict(expr=s, value=float(v)))
    return label_values(legend, lab, float(c))


def label_values(legend, lab, c):
    """name the distinct Gram values: 1, c (the contact value), then g1, g2, ... in decreasing order"""
    order = sorted(range(len(legend)), key=lambda k: -legend[k]["value"])
    names, n = {}, 0
    for k in order:
        v = legend[k]["value"]
        if abs(v - 1) < 1e-12: names[k] = "1"
        elif abs(v - c) < 1e-12: names[k] = "c"
        else:
            n += 1; names[k] = f"g{n}"
    N = len(lab)
    labels = [[names[lab[i][j]] for j in range(N)] for i in range(N)]
    return labels, [dict(label=names[k], **legend[k]) for k in order]


SUP = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")


def fmt_in_c(e):
    """a rational polynomial in c as '(a c² + b c + d)/q' with unicode minus and superscripts"""
    import sympy as sp
    C = sp.symbols("c")
    e = sp.nsimplify(e)
    if e.is_Rational:
        return str(e).replace("-", "−")
    num, den = sp.fraction(sp.together(e))
    P = sp.Poly(sp.expand(num), C)
    terms = []
    for (k,), a in sorted(P.terms(), key=lambda t: -t[0][0]):
        a = int(a); mag = abs(a)
        mon = "" if k == 0 else "c" + (str(k).translate(SUP) if k > 1 else "")
        body = str(mag) if k == 0 else (("" if mag == 1 else str(mag)) + mon)
        terms.append(("−" if a < 0 else "+", body))
    out = ("−" if terms[0][0] == "−" else "") + terms[0][1]
    for sg, body in terms[1:]:
        out += f" {sg} {body}"
    den = int(den)
    if den != 1:
        out = f"({out})/{den}" if len(terms) > 1 else f"{out}/{den}"
    return out
