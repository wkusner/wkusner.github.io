#!/usr/bin/env python3
"""Critical points of Riesz and logarithmic energies of N points on S^2.

E_s(X) = sum_{i<j} |x_i - x_j|^(-s)   (s = 1 is Thomson's problem),
E_log(X) = -sum_{i<j} log|x_i - x_j|.

Method: random starts, short gradient relaxation, then damped Newton iteration on the
gradient of E restricted to the product of spheres (tangent coordinates, pseudo-inverse
of the Riemannian Hessian, which has a 3-dimensional kernel from rotations). Newton
converges to any nearby critical point, so saddles are found as well as minima. The
Morse index is the number of negative eigenvalues of the Riemannian Hessian; the
nullity (zero eigenvalues, tolerance 1e-6 of the largest) is reported; it is 3 (rotations) at a
nondegenerate point, and larger at a degenerate one (index then is only a lower bound).
Double precision (level 0); the census is not claimed complete.

usage: energies_census.py s N_MAX STARTS OUT.csv   (s = 'log' or a number)
"""
import sys, csv
import numpy as np
from scipy.optimize import minimize

def make(s):
    if s == "log":
        F  = lambda u: -0.5 * np.log(u)
        F1 = lambda u: -0.5 / u
        F2 = lambda u: 0.5 / u**2
    else:
        h = s / 2.0
        F  = lambda u: u ** (-h)
        F1 = lambda u: -h * u ** (-h - 1)
        F2 = lambda u: h * (h + 1) * u ** (-h - 2)
    return F, F1, F2

def energy_grad(X, fn):
    F, F1, _ = fn
    N = len(X)
    D = X[:, None, :] - X[None, :, :]
    U = (D ** 2).sum(-1)
    np.fill_diagonal(U, 1.0)
    f = F(U); np.fill_diagonal(f, 0.0)
    f1 = F1(U); np.fill_diagonal(f1, 0.0)
    E = 0.5 * f.sum()
    G = 2 * (f1[:, :, None] * D).sum(1)
    return E, G

def riem(X, fn):
    """gradient (2N) and Riemannian Hessian (2N x 2N) in tangent coordinates."""
    F, F1, F2 = fn
    N = len(X)
    D = X[:, None, :] - X[None, :, :]
    U = (D ** 2).sum(-1)
    np.fill_diagonal(U, 1.0)
    f1 = F1(U); np.fill_diagonal(f1, 0.0)
    f2 = F2(U); np.fill_diagonal(f2, 0.0)
    G = 2 * (f1[:, :, None] * D).sum(1)
    H = np.zeros((3 * N, 3 * N))
    I3 = np.eye(3)
    for i in range(N):
        for j in range(N):
            if i == j:
                continue
            blk = -(2 * f1[i, j] * I3 + 4 * f2[i, j] * np.outer(D[i, j], D[i, j]))
            H[3*i:3*i+3, 3*j:3*j+3] += blk
            H[3*i:3*i+3, 3*i:3*i+3] -= blk
    # tangent bases
    B = np.zeros((3 * N, 2 * N))
    for i in range(N):
        x = X[i]
        a = np.array([1.0, 0, 0]) if abs(x[0]) < 0.9 else np.array([0, 1.0, 0])
        e1 = a - x * (a @ x); e1 /= np.linalg.norm(e1)
        e2 = np.cross(x, e1)
        B[3*i:3*i+3, 2*i] = e1
        B[3*i:3*i+3, 2*i+1] = e2
    lam = (X * G).sum(1)
    Hc = H - np.kron(np.diag(lam), I3)
    return B.T @ G.ravel(), B.T @ Hc @ B, B

def relax(X, fn, iters):
    N = len(X)
    def fg(v):
        Y = v.reshape(N, 3)
        r = np.linalg.norm(Y, axis=1, keepdims=True)
        Z = Y / r
        E, G = energy_grad(Z, fn)
        # chain rule through normalisation
        Gt = (G - (G * Z).sum(1, keepdims=True) * Z) / r
        return E, Gt.ravel()
    res = minimize(fg, X.ravel(), jac=True, method="L-BFGS-B",
                   options=dict(maxiter=iters, gtol=1e-12, ftol=1e-15))
    Y = res.x.reshape(N, 3)
    return Y / np.linalg.norm(Y, axis=1, keepdims=True)

def newton(X, fn, maxit=60, tol=1e-11, cap=0.3):
    N = len(X)
    for _ in range(maxit):
        g, Hr, B = riem(X, fn)
        gn = np.linalg.norm(g)
        if gn < tol:
            return X, True
        w, V = np.linalg.eigh(Hr)
        keep = np.abs(w) > 1e-7 * max(1.0, np.abs(w).max())
        step = -(V[:, keep] * (1 / w[keep])) @ (V[:, keep].T @ g)
        m = np.abs(step).max()
        if m > cap:
            step *= cap / m
        Y = X + (B @ step).reshape(N, 3)
        X = Y / np.linalg.norm(Y, axis=1, keepdims=True)
    g, _, _ = riem(X, fn)
    return X, np.linalg.norm(g) < 1e-8

def classify(X, fn):
    g, Hr, B = riem(X, fn)
    w = np.linalg.eigvalsh(Hr)
    scale = max(1.0, np.abs(w).max())
    tol = 1e-6 * scale
    idx = int((w < -tol).sum()); nul = int((np.abs(w) <= tol).sum())
    return idx, nul, np.linalg.norm(g)

def canon(X):
    d = np.linalg.norm(X[:, None] - X[None], axis=-1)
    return np.sort(d[np.triu_indices(len(X), 1)])

def run(s, N, starts, rng, saddles):
    fn = make(s)
    found = []  # (E, idx, nul, X, count)
    for t in range(starts):
        X = rng.normal(size=(N, 3)); X /= np.linalg.norm(X, axis=1, keepdims=True)
        if saddles and t % 2:
            X = relax(X, fn, int(rng.integers(0, 12)))      # partial relaxation
            X, ok = newton(X, fn)
        else:
            X = relax(X, fn, 2000)
            X, ok = newton(X, fn)
        if not ok:
            continue
        E, _ = energy_grad(X, fn)
        idx, nul, gn = classify(X, fn)
        if nul < (2 if N == 2 else 3) or gn > 1e-8:
            continue
        sig = canon(X)
        for rec in found:
            if abs(rec[0] - E) < 1e-7 * max(1, abs(E)) and rec[1] == idx and np.abs(rec[5] - sig).max() < 1e-5:
                rec[4] += 1
                break
        else:
            found.append([E, idx, nul, X, 1, sig])
    found.sort(key=lambda r: (r[1], r[0]))
    return found

if __name__ == "__main__":
    s = sys.argv[1]; s = "log" if s == "log" else float(s)
    nmax = int(sys.argv[2]); starts = int(sys.argv[3]); out = sys.argv[4]
    rng = np.random.default_rng(20261203)
    rows = []
    for N in range(2, nmax + 1):
        saddles = N <= 14
        found = run(s, N, starts if saddles else max(starts // 4, 40), rng, saddles)
        for r in found:
            rows.append(dict(N=N, energy="%.10f" % r[0], index=r[1], nullity=r[2], hits=r[4], saddles_searched=int(saddles)))
        mins = [r for r in found if r[1] == 0]
        print(N, "minimum %.10f" % mins[0][0] if mins else "none", "classes:", len(found), flush=True)
    with open(out, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["N", "energy", "index", "nullity", "hits", "saddles_searched"])
        w.writeheader(); w.writerows(rows)
