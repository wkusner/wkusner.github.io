#!/usr/bin/env python3
"""End-to-end exact check of Theorem Q's chain on genuine genus-one edges.

phi satisfies the edge quartic phi'^2 = q(phi) = -prod (phi - phi_i), prod phi_i = 1 (the working note of Step 2 Remark 2).
Work in the ring Q(i)(X)[Y]/(Y^2 - q(X)), X = phi, Y = phi', with D = Y d/dX + (q'(X)/2) d/dY.
 1. u = -(R0 - i phi') satisfies u'^2 = 2u^3 - c u^2 + 2 d u - e for constants c, d, e; report them (real?).
 2. P~ = A P A#  equals  b(Hb) Pb  with b = x^2 - 1/4 exactly (Remark 4, with the sign fixed: b is monic).
 3. also a(Hb) = 0 component: P~ - (Hb^2 - 1/4) Pb = 0 as an operator of order 7.
Two choices of phi_i: four real; a real pair and a complex pair (quartic with real coefficients).
"""
import sympy as sp

X, Y, x = sp.symbols("X Y x")
I = sp.I


def setup(phis):
    q = sp.expand(-sp.prod([X - p for p in phis]))
    dq = sp.diff(q, X)

    def red(f):
        f = sp.together(sp.expand(f))
        n, dn = sp.fraction(f)
        n = sp.rem(sp.expand(n), Y**2 - q, Y)
        dn = sp.expand(dn)
        # denominators here are powers of X only (phi^-k); keep as is
        return sp.cancel(n / dn)

    def D(f):
        return red(sp.diff(f, X) * Y + sp.diff(f, Y) * dq / 2)

    return q, red, D


def compose(Xo, Yo, D, red):
    out = [0] * (len(Xo) + len(Yo) - 1)
    for i, a in enumerate(Xo):
        if a == 0:
            continue
        for j, b in enumerate(Yo):
            if b == 0:
                continue
            bm = b
            for m in range(i + 1):
                out[i - m + j] += sp.binomial(i, m) * a * bm
                bm = D(bm)
    return [red(o) for o in out]


def add(A_, B_, s=1):
    n = max(len(A_), len(B_))
    A_ = list(A_) + [0] * (n - len(A_)); B_ = list(B_) + [0] * (n - len(B_))
    return [a + s * b for a, b in zip(A_, B_)]


def run(phis):
    q, red, D = setup(phis)
    p, pp = X, Y
    l1 = Y / X                      # l' = phi'/phi
    l2 = D(l1)                      # l''
    R0 = red((p**2 + p**-2 - 2 * l2 - l1**2) / 4)
    u = red(-(R0 - I * pp))
    ub = red(-(R0 + I * pp))
    du = D(u)
    c, d, e = sp.symbols("c d e")
    expr = red(du**2 - (2 * u**3 - c * u**2 + 2 * d * u - e))
    num = sp.numer(sp.together(expr))
    eqs = sp.Poly(sp.expand(num), X, Y).coeffs()
    sol = sp.solve(eqs, [c, d, e], dict=True)
    print("  phi_i =", phis)
    print("  cubic: ", sol)
    assert len(sol) == 1
    c0, d0, e0 = [sp.nsimplify(sol[0][s]) for s in (c, d, e)]
    real = all(sp.im(v) == 0 for v in (c0, d0, e0))
    # operators
    H = [u, 0, -1]
    Hb = [ub, 0, -1]
    P = [red(-sp.Rational(3, 4) * du), red(-sp.Rational(3, 2) * u + c0 / 4), 0, 1]
    Pb = [red(-sp.Rational(3, 4) * D(ub)), red(-sp.Rational(3, 2) * ub + sp.conjugate(c0) / 4), 0, 1]
    wp = red(pp / (2 * p) + I * p / 2 + I / (2 * p))
    wm = red(pp / (2 * p) + I * p / 2 - I / (2 * p))
    wh = red(wm - pp / p)
    A = compose([-wh, 1], [-wp, 1], D, red)
    As = compose([wp, 1], [wh, 1], D, red)
    Pt = compose(compose(A, P, D, red), As, D, red)
    Hb2 = compose(Hb, Hb, D, red)
    bH = add(Hb2, [sp.Rational(-1, 4)])
    rhs = compose(bH, Pb, D, red)
    diff = [sp.simplify(red(a_ - b_)) for a_, b_ in zip(*[list(v) + [0] * (8 - len(v)) for v in (Pt, rhs)])]
    print("  order of P~:", len(Pt) - 1, " leading:", sp.simplify(Pt[-1]))
    good = all(dd_ == 0 for dd_ in diff)
    print(f"  Q real: {real};  P~ = (Hb^2 - 1/4) Pb exactly: {good}")
    # control: with the opposite sign
    rhs2 = compose(add([sp.Rational(1, 4)], Hb2, -1), Pb, D, red)
    bad = any(sp.simplify(red(a_ - b_)) != 0 for a_, b_ in zip(*[list(v) + [0] * (8 - len(v)) for v in (Pt, rhs2)]))
    print(f"  control: P~ = -(Hb^2 - 1/4) Pb fails: {bad}")
    return real and good and bad


ok = []
R = sp.Rational
ok.append(run([R(2), R(3), R(1, 2), R(1, 3)]))
ok.append(run([R(2), R(1, 2), R(3, 5) + I * R(4, 5), R(3, 5) - I * R(4, 5)]))
print("ALL PASS" if all(ok) else "SOME FAIL")
