#!/usr/bin/env python3
"""Checks for the working note of Step 2a (an edge makes the cubic real).  Exact unless marked.

Part A: identities on an upper edge, in the differential ring of phi = exp(omega) > 0 (phi generic).
Part B: the commuting operator of a genus-one potential and its polynomial R, modulo u'^2 = Qo(u).
Part C: the constant case (the catenoid), where every object is explicit.
Controls: perturbed statements must fail.

  python3 verify_realq.py
"""
import sys
import sympy as sp
from math import comb

th = sp.symbols("theta", real=True)
RES = []


def report(name, ok, kind="exact"):
    RES.append(ok)
    print(f"  [{'pass' if ok else 'FAIL'}] {name} ({kind})")


# ---------------------------------------------------------------- operators: lists [a0, a1, ...] = sum a_k d^k
def compose(X, Y, d):
    out = [0] * (len(X) + len(Y) - 1)
    for i, a in enumerate(X):
        if a == 0:
            continue
        for j, b in enumerate(Y):
            if b == 0:
                continue
            bm = b
            for m in range(i + 1):
                out[i - m + j] += comb(i, m) * a * bm
                bm = d(bm)
    return out


def add(X, Y, s=1):
    n = max(len(X), len(Y))
    X = list(X) + [0] * (n - len(X))
    Y = list(Y) + [0] * (n - len(Y))
    return [x + s * y for x, y in zip(X, Y)]


def is_zero(X, simp):
    return all(simp(c) == 0 for c in X)


# ---------------------------------------------------------------- Part A
print("Part A: the edge, phi generic")
phi = sp.Function("phi")(th)
dA = lambda f: sp.diff(f, th)
simpA = lambda e: sp.simplify(sp.together(sp.expand(e)))
l = sp.log(phi)
R0 = (phi**2 + phi**-2 - 2 * dA(dA(l)) - dA(l) ** 2) / 4
T = R0 - sp.I * dA(phi)                # Lemma 0 of the working note of Step 2: T on an upper edge
u = -T                                 # f_zeta_zeta = T f reads f'' = u f, ' = d/d theta
ub = -(R0 + sp.I * dA(phi))            # the conjugate potential (phi real)
wp = dA(phi) / (2 * phi) + sp.I * phi / 2 + sp.I / (2 * phi)
wm = dA(phi) / (2 * phi) + sp.I * phi / 2 - sp.I / (2 * phi)
wh = wm - dA(phi) / phi

report("A1  w+' + w+^2 = u - 1/2", simpA(dA(wp) + wp**2 - (u - sp.Rational(1, 2))) == 0)
report("A2  w-' + w-^2 = u + 1/2", simpA(dA(wm) + wm**2 - (u + sp.Rational(1, 2))) == 0)
report("A3  phi = i/(w+ - w-), w+ + w- = phi'/phi + i phi",
       simpA(wp - wm - sp.I / phi) == 0 and simpA(wp + wm - dA(phi) / phi - sp.I * phi) == 0)
u1 = u - 2 * dA(wp)
report("A4  wh' + wh^2 = u1 + 1/2, u1 = u - 2 w+'", simpA(dA(wh) + wh**2 - (u1 + sp.Rational(1, 2))) == 0)
report("A5  u - 2 w+' - 2 wh' = conj(u) = u - 2 i phi'", simpA(u1 - 2 * dA(wh) - ub) == 0 and simpA(ub - u + 2 * sp.I * dA(phi)) == 0)

H = [u, 0, -1]
Hb = [ub, 0, -1]
B1 = [-wp, 1]
B2 = [-wh, 1]
B1s = [wp, 1]
B2s = [wh, 1]
A = compose(B2, B1, dA)
As = compose(B1s, B2s, dA)
half = sp.Rational(1, 2)
report("A6  H - 1/2 = -(d + w+)(d - w+)", is_zero(add(add(H, [half], -1), compose(B1s, B1, dA)), simpA))
report("A7  conj(H) A = A H", is_zero(add(compose(Hb, A, dA), compose(A, H, dA), -1), simpA))
report("A8  H A# = A# conj(H)", is_zero(add(compose(H, As, dA), compose(As, Hb, dA), -1), simpA))
Hm, Hp = add(H, [half], -1), add(H, [half])
Hbm, Hbp = add(Hb, [half], -1), add(Hb, [half])
report("A9  A# A = (H - 1/2)(H + 1/2)", is_zero(add(compose(As, A, dA), compose(Hm, Hp, dA), -1), simpA))
report("A10 A A# = (conj(H) - 1/2)(conj(H) + 1/2)", is_zero(add(compose(A, As, dA), compose(Hbm, Hbp, dA), -1), simpA))
report("A11 A = d^2 - i phi d + ..., the map (I1) of TR-2026-1 at first order", simpA(A[1] + sp.I * phi) == 0 and A[2] == 1)
# control: the energies +-1/2 are forced
wq = dA(phi) / (2 * phi) + sp.I * phi / 2 + sp.I * sp.Rational(1, 3) / phi
report("A1c control: kappa = 1/3 does not give a Riccati solution of u - kappa",
       simpA(dA(wq) + wq**2 - (u - sp.Rational(1, 3))) != 0, "control")
report("A7c control: conj(H) A = A H fails with w- in place of wh",
       not is_zero(add(compose(Hb, compose([-wm, 1], B1, dA), dA), compose(compose([-wm, 1], B1, dA), H, dA), -1), simpA), "control")

# ---------------------------------------------------------------- Part B
print("Part B: the genus-one operator, modulo u'^2 = Qo(u)")
U, V, c, d_, e, x, al = sp.symbols("u v c d e x alpha")
Qo = 2 * U**3 - c * U**2 + 2 * d_ * U - e        # u = -T, T_zeta^2 = Q(T) = 2T^3 + cT^2 + 2dT + e:  u'^2 = -Q(-u)
dQo = sp.diff(Qo, U)


def dB(f):
    f = sp.sympify(f)
    return sp.expand(sp.diff(f, U) * V + sp.diff(f, V) * dQo / 2)


def simpB(f):
    f = sp.expand(f)
    p = sp.Poly(f, V)
    out = 0
    for (k,), co in p.terms():
        out += co * Qo ** (k // 2) * V ** (k % 2)
    return sp.expand(out)


HB = [U, 0, -1]
PB = [-sp.Rational(3, 4) * V, -sp.Rational(3, 2) * U + al, 0, 1]
comm = add(compose(PB, HB, dB), compose(HB, PB, dB), -1)
sol_al = sp.solve([simpB(cc) for cc in comm if simpB(cc) != 0], al, dict=True)
report("B1  [P, H] = 0 for P = d^3 - (3/2) u d - (3/4) u' + (c/4) d, and only for that alpha",
       len(sol_al) == 1 and sp.simplify(sol_al[0][al] - c / 4) == 0)
PB = [cc.subs(al, c / 4) if hasattr(cc, "subs") else cc for cc in PB]
P2 = compose(PB, PB, dB)
a2, a1, a0 = sp.symbols("a2 a1 a0")
H2 = compose(HB, HB, dB)
H3 = compose(H2, HB, dB)
tot = add(add(add(add(P2, H3), [a2 * t for t in H2]), [a1 * t for t in HB]), [a0])
eqs = [simpB(t) for t in tot]
unk = sp.solve([q for q in eqs if q != 0], [a2, a1, a0], dict=True)
ok = len(unk) == 1 and all(simpB(t.subs(unk[0])) == 0 for t in eqs)
report("B2  P^2 = -R(H), R(x) = x^3 + a2 x^2 + a1 x + a0 with constant a_j", ok)
R = x**3 + unk[0][a2] * x**2 + unk[0][a1] * x + unk[0][a0]
print("      R(x) =", sp.collect(sp.expand(R), x))
r1, r2, r3 = sp.symbols("r1 r2 r3")
subs_r = {c: -2 * (r1 + r2 + r3), d_: r1 * r2 + r1 * r3 + r2 * r3, e: -2 * r1 * r2 * r3}
R1 = sp.Rational(1, 8) * (2 * x + r1 + r2) * (2 * x + r1 + r3) * (2 * x + r2 + r3)
report("B3  R is R_1 of TR-2026-1 Prop. 5: (1/8) prod (2x + r_i + r_j), roots (r_k - T*)/2",
       sp.expand(R.subs(subs_r) - R1) == 0)
co = sp.Poly(R, x).all_coeffs()
tri = (sp.diff(co[1], c) != 0 and co[1].free_symbols <= {c}
       and sp.diff(co[2], d_) != 0 and co[2].free_symbols <= {c, d_} and sp.diff(co[2], d_).free_symbols == set()
       and sp.diff(co[3], e) != 0 and sp.diff(co[3], e).free_symbols == set())
report("B4  (c, d, e) -> (a2, a1, a0) is triangular with rational coefficients: R real iff Q real", tri)
print("      a2 =", co[1], "; a1 =", co[2], "; a0 =", co[3])
# control
PBc = [-sp.Rational(3, 4) * V, -sp.Rational(3, 2) * U, 0, 1]
commc = add(compose(PBc, HB, dB), compose(HB, PBc, dB), -1)
report("B1c control: alpha = 0 does not commute", any(simpB(cc) != 0 for cc in commc), "control")

# ---------------------------------------------------------------- Part C
print("Part C: constant potential (the catenoid edge)")
p0, X = sp.symbols("phi0 X", positive=True)
u0 = -(p0**2 + p0**-2) / 4
wpc = sp.I * p0 / 2 + sp.I / (2 * p0)
wmc = sp.I * p0 / 2 - sp.I / (2 * p0)
report("C1  w+-^2 = u0 -+ 1/2 at constant phi", sp.simplify(wpc**2 - (u0 - half)) == 0 and sp.simplify(wmc**2 - (u0 + half)) == 0)
# A d A# = d (d^2 - w+^2)(d^2 - w-^2) and d^2 = u0 - H:  (u0 - H - w+^2)(u0 - H - w-^2) = (H - 1/2)(H + 1/2)
report("C2  A P A# = (H^2 - 1/4) P for P = d: b(x) = x^2 - 1/4",
       sp.expand((u0 - X - wpc**2) * (u0 - X - wmc**2) - (X - half) * (X + half)) == 0)

print("ALL PASS" if all(RES) else "SOME CHECK FAILED")
sys.exit(0 if all(RES) else 1)
