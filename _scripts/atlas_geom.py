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
