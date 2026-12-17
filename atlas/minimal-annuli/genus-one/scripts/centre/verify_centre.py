#!/usr/bin/env python3
"""Checks for the working note of Step 6 (the centre of the sphere of a curvature line moves monotonically).

Part 1 (exact, sympy): the identities of Lemma D and Lemma M for a real Bloch pair (c f1, f2/c), general cubic:
   E := N'' - 4 T N = 2(|F'|^2 - T |F|^2),  E' = -2 T' N,  a = E/(2T'),  b = -(N' E + T' N^2)/(4 T'),
   the centre X + a e1 + b nu has constant first coordinate, and its height c satisfies  c' = -K a^2.
Part 2 (computed, from scratch): integrate f'' = T f and the Weierstrass integral with RK4 in the complex plane,
   fit a sphere to each curve t = const by least squares, and compare the centres with the formulas.
   Nothing of Part 1 is used in Part 2 except to state what is compared.

Run:  python3 verify_centre.py     (exit code 0 iff every check passes)
"""
import sys, math, cmath

fails = []
def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name + ("   " + info if info else ""))
    if not ok:
        fails.append(name)

# ---------------------------------------------------------------- Part 1: exact
import sympy as sp
y, w, p, K, Ts, q1 = sp.symbols('y w p K Tstar q1')
q = y**2/(K**2*p)                                    # f1^2 = p, f2^2 = q, f1 f2 = Pi = -y/K
Qy = 2*y**3 + 4*Ts*y**2 + q1*y + K**2                # Q as a polynomial in y = T - T*; sum of roots = T*
dw = sp.diff(Qy, y)/2                                # T''
def d(F):                                            # d/dt on the real axis: f1'/f1 = (w+K)/(2y), f2'/f2 = (w-K)/(2y)
    return sp.diff(F, y)*w + sp.diff(F, w)*dw + sp.diff(F, p)*p*(w + K)/y
def zero(expr):                                      # expr = 0 modulo w^2 = Q(T)
    num = sp.numer(sp.together(expr))
    return sp.rem(sp.expand(num), w**2 - Qy, w) == 0
T = y + Ts
N, M, Pi = p + q, p - q, -y/K
al, be = (w + K)/(2*y), (w - K)/(2*y)
check("Z0  Wronskian f1 f2' - f1' f2 = 1", sp.simplify(Pi*(be - al) - 1) == 0)
check("Z0b q' = q (w-K)/y  (consistency of d)", zero(d(q) - q*(w - K)/y))
N1 = d(N); N2 = d(N1)
E = N2 - 4*T*N
check("Z1  E = N'' - 4TN = 2(|F'|^2 - T|F|^2)", zero(E - 2*(p*al**2 + q*be**2 - T*N)))
check("Z2  E' = -2 T' N", zero(d(E) + 2*w*N))
a = E/(2*w)
b = -(N1*E + w*N**2)/(4*w)
check("Z3  sphere condition at theta = 0: lambda^2 + a lambda_t + b = 0, lambda = N/2", zero(N**2/4 + a*N1/2 + b))
e1 = (-M/N, 2*Pi/N); nu = (2*Pi/N, M/N)              # (first, third) coordinates in the mirror plane
check("Z4  e1, nu orthonormal", zero(e1[0]**2 + e1[1]**2 - 1) and zero(e1[0]*nu[0] + e1[1]*nu[1]) and zero(nu[0]**2 + nu[1]**2 - 1))
C1p = (N/2)*e1[0] + d(a*e1[0] + b*nu[0])             # X' = (N/2) e1
C3p = (N/2)*e1[1] + d(a*e1[1] + b*nu[1])
check("Z5  the centre does not move horizontally: C_1' = 0", zero(C1p))
check("Z6  c' = -K a^2", zero(C3p + K*a**2))
check("Z7  c' = -K E^2/(4 T'^2)", zero(C3p*4*Qy + K*E**2))
check("Z7c control: the test rejects c' = +K a^2 and c' = -K a", (not zero(C3p - K*a**2)) and (not zero(C3p + K*a)))
R2 = a**2 + b**2
# Lemma D
check("Z9  E (T - T*) = N' T' - N Q'(T)/2", zero(E*y - (N1*w - N*sp.diff(Qy, y)/2)))
check("Z9b N'^2 - 2 N N'' + 4 T N^2 = -4", zero(N1**2 - 2*N*N2 + 4*T*N**2 + 4))
Vy, vth = sp.symbols('Vy vth')                        # V - T* and V_theta, with V_theta^2 = -Q(V), V_thth = -Q'(V)/2
QV = Qy.subs(y, Vy)
Xi = 1/(y - Vy)
Dt_ = N + E*Xi
D_t = N1 + d(E)*Xi - E*w*Xi**2
D_tt = N2 + d(d(E))*Xi - 2*d(E)*w*Xi**2 - E*dw*Xi**2 + 2*E*w**2*Xi**3
D_th = E*vth*Xi**2
def liouville(sign):
    D_thth = E*(-sp.diff(QV, Vy)/2*Xi**2 + 2*vth**2*Xi**3)
    L = Dt_*(D_tt + D_thth) - D_t**2 - D_th**2 - 4
    num = sp.expand(sp.expand(sp.numer(sp.together(L))).subs(vth**2, sign*QV))
    assert not num.has(vth)
    return sp.rem(num, w**2 - Qy, w) == 0
check("Z10 Lemma D: N + E/(T - V) satisfies D (D_tt + D_thth) - D_t^2 - D_th^2 = 4 when V_th^2 = -Q(V)", liouville(-1))
check("Z10c control: not when V_th^2 = +Q(V)", not liouville(+1))
check("Z8  (R^2)' = -a (N + 2 K a (c - X3)) with c - X3 = a e1_3 + b nu_3",
      zero(d(R2) + a*(N + 2*K*a*(a*e1[1] + b*nu[1]))))

# ---------------------------------------------------------------- Part 2: from scratch
def run(r1, r2, r3, p0, t0, t_end, nlines, label, theta_max=0.9, nth=360, sub=20):
    """Cubic Q = 2(T-r1)(T-r2)(T-r3) (r2, r3 real or conjugate), T(0) = r1 on the real axis, pair scaled by p0 = f1(0)^2."""
    Tst = (r1 + r2 + r3).real
    Kq = (2*(Tst - r1)*(Tst - r2)*(Tst - r3)).real
    assert Kq > 0
    Kc = math.sqrt(Kq)
    s1 = (r1 + r2 + r3); s2 = r1*r2 + r1*r3 + r2*r3
    def dQ2(Tv):                                     # Q'(T)/2
        return 3*Tv*Tv - 2*s1*Tv + s2
    def rhs(S, dr):
        Tv, Tp, f1, g1, f2, g2 = S[:6]
        Xz = (0.25*(f2*f2 - f1*f1), 0.25j*(f1*f1 + f2*f2), 0.5*f1*f2)
        return [Tp*dr, dQ2(Tv)*dr, g1*dr, Tv*f1*dr, g2*dr, Tv*f2*dr] + [2*(xz*dr).real for xz in Xz]
    def rk4(S, dr, h):
        k1 = rhs(S, dr); k2 = rhs([s + 0.5*h*k for s, k in zip(S, k1)], dr)
        k3 = rhs([s + 0.5*h*k for s, k in zip(S, k2)], dr); k4 = rhs([s + h*k for s, k in zip(S, k3)], dr)
        return [s + h*(x1 + 2*x2 + 2*x3 + x4)/6 for s, x1, x2, x3, x4 in zip(S, k1, k2, k3, k4)]
    y0 = r1.real - Tst
    f1 = math.sqrt(p0); f2 = -y0/(Kc*f1)
    S = [complex(r1.real), 0j, complex(f1), complex(f1*Kc/(2*y0)), complex(f2), complex(-f2*Kc/(2*y0)), 0.0, 0.0, 0.0]
    wr = S[2]*S[5] - S[3]*S[4]
    assert abs(wr - 1) < 1e-12
    hl = (t_end - t0)/(nlines - 1)
    # march along the real axis to t0, then line by line
    n0 = max(1, int(round(t0/hl*sub)))
    for _ in range(n0):
        S = rk4(S, 1.0, t0/n0)
    rows = []
    for k in range(nlines):
        if k:
            for _ in range(sub):
                S = rk4(S, 1.0, hl/sub)
        # the curve t = const
        L = list(S); pts = [L[6:9]]
        h = theta_max/nth
        for _ in range(nth):
            L = rk4(L, 1j, h); pts.append(L[6:9])
        # least squares sphere: |X|^2 = 2 C.X + d
        import numpy as np
        P = np.array(pts); A = np.hstack([2*P, np.ones((len(P), 1))]); rhs_ = (P*P).sum(1)
        sol, res, rk, sv = np.linalg.lstsq(A, rhs_, rcond=None)
        C = sol[:3]; R = math.sqrt(sol[3] + C @ C)
        fit = float(np.max(np.abs(np.sqrt(((P - C)**2).sum(1)) - R)))
        Tv, Tp, f1, g1, f2, g2 = [z.real for z in S[:6]]
        Nn = f1*f1 + f2*f2; Mm = f1*f1 - f2*f2; Pp = f1*f2
        e1v = np.array([-Mm/Nn, 0.0, 2*Pp/Nn]); X0 = np.array(S[6:9])
        a_geo = float((C - X0) @ e1v)                 # tangential offset of the centre, measured on the surface
        E_ = 2*(g1*g1 + g2*g2 - Tv*Nn)
        rows.append(dict(t=t0 + k*hl, C=C, R=R, fit=fit, a=a_geo, a_formula=E_/(2*Tp), Tp=Tp, Pi_err=abs(Pp + (Tv - Tst)/Kc)))
    import numpy as np
    C1 = np.array([r['C'][0] for r in rows]); C2 = np.array([r['C'][1] for r in rows]); c = np.array([r['C'][2] for r in rows])
    a = np.array([r['a'] for r in rows]); af = np.array([r['a_formula'] for r in rows])
    check(f"N1 {label}: the curves t = const lie on spheres", max(r['fit'] for r in rows) < 2e-8, f"max deviation {max(r['fit'] for r in rows):.1e}")
    check(f"N2 {label}: Bloch relation f1 f2 = -(T - T*)/K along the axis", max(r['Pi_err'] for r in rows) < 1e-9)
    check(f"N3 {label}: the centres lie on one vertical line", np.ptp(C1) < 2e-7 and np.ptp(C2) < 2e-7, f"spread {max(np.ptp(C1), np.ptp(C2)):.1e}")
    check(f"N4 {label}: a = E/(2T') (centre offset measured vs formula)", float(np.max(np.abs(a - af))) < 2e-7*max(1, float(np.max(np.abs(a)))), f"max diff {float(np.max(np.abs(a - af))):.1e}")
    # Simpson: c(t_end) - c(t0) = -K int a^2
    g = a*a
    simp = hl/3*(g[0] + g[-1] + 4*g[1:-1:2].sum() + 2*g[2:-1:2].sum())
    diff = (c[-1] - c[0]) + Kc*simp
    check(f"N5 {label}: c(t_end) - c(t0) = -K int a^2 dt", abs(diff) < 3e-7*max(1, abs(c[-1] - c[0])), f"c diff {c[-1]-c[0]:+.6f}, residual {diff:.1e}")
    dc = np.diff(c)
    check(f"N6 {label}: c strictly decreasing on the interval (K > 0)", bool(np.all(dc < 0)))
    return rows

# case III cubics (one real root, complex pair), band interval inside (0, omega_r); nlines odd for Simpson.
# (With 61 lines the Simpson error of N5 was 1e-4, a^2 ~ t^-2 near the planar line t = 0; 241 lines, tolerance unchanged.)
run(-1.0, 0.8 + 0.6j, 0.8 - 0.6j, 1.0, 0.15, 1.05, 241, "III-a")
run(-1.0, 0.8 + 0.6j, 0.8 - 0.6j, 2.3, 0.15, 1.05, 241, "III-a, pair scaled")
run(-0.4, 0.5 + 1.5j, 0.5 - 1.5j, 0.6, 0.10, 0.80, 241, "III-b")
run(-2.0, 1.2 + 0.2j, 1.2 - 0.2j, 1.4, 0.10, 0.70, 241, "III-c")
# three real roots: T(0) = r1 is the largest root (the line t = 0 is a plane); c is monotone on each side and has a pole at t = 0
run(1.5, 1.0, 0.2, 1.3, 0.10, 0.60, 241, "II-type, right of the planar line")
rows = run(1.5, 1.0, 0.2, 1.3, 0.02, 0.10, 161, "II-type, near the planar line")
check("N7 near the planar line t = 0 the centre runs off: |c(0.02)| > 4 |c(0.10)|", abs(rows[0]['C'][2]) > 4*abs(rows[-1]['C'][2]),
      f"c(0.02) = {rows[0]['C'][2]:+.3f}, c(0.10) = {rows[-1]['C'][2]:+.3f}")

# ---------------------------------------------------------------- Part 3: the line through a real critical point (the working note of Step 6, Lemma V)
import mpmath as mp
def vertical(r1, r2, r3, theta1, label, nsteps=4000):
    """g(theta) = T(i theta), T(0) = r1, T'(0) = 0: RK4 along the imaginary direction up to theta1."""
    s1 = (r1 + r2 + r3); s2 = r1*r2 + r1*r3 + r2*r3
    def rhs(S):                                      # d/dtheta of (T, T') is i (T', Q'(T)/2)
        return [1j*S[1], 1j*(3*S[0]*S[0] - 2*s1*S[0] + s2)]
    S = [complex(r1), 0j]; h = theta1/nsteps; gmin = gmax = r1.real; imax = 0.0
    for _ in range(nsteps):
        k1 = rhs(S); k2 = rhs([x + 0.5*h*k for x, k in zip(S, k1)])
        k3 = rhs([x + 0.5*h*k for x, k in zip(S, k2)]); k4 = rhs([x + h*k for x, k in zip(S, k3)])
        S = [x + h*(p1 + 2*p2 + 2*p3 + p4)/6 for x, p1, p2, p3, p4 in zip(S, k1, k2, k3, k4)]
        gmin = min(gmin, S[0].real); gmax = max(gmax, S[0].real); imax = max(imax, abs(S[0].imag))
    return S[0].real, gmin, gmax, imax
mp.mp.dps = 20
for (r1, r2, lab) in [(-1.0, 0.8 + 0.6j, "III-a"), (-0.4, 0.5 + 1.5j, "III-b"), (-2.0, 1.2 + 0.2j, "III-c")]:
    r3 = r2.conjugate()
    mQ = lambda x: -2*(x - r1)*((x - r2.real)**2 + r2.imag**2)          # -Q(x) > 0 for x < r1
    th_star = float(mp.quad(lambda x: 1/mp.sqrt(mQ(x)), [-mp.inf, r1 - 1, r1]))
    th1 = 0.6*th_star
    g1, gmin, gmax, imax = vertical(r1, r2, r3, th1, lab)
    th_back = float(mp.quad(lambda x: 1/mp.sqrt(mQ(x)), [g1, (g1 + r1)/2, r1]))
    check(f"N8 {lab}: on the line t = 0, T is real and decreases from r1; theta(T) = int dT/sqrt(-Q); finite pole distance",
          imax < 1e-9 and gmax <= r1 + 1e-12 and g1 < r1 and abs(th_back - th1) < 1e-8 and th_star < 1e3,
          f"theta* = {th_star:.6f}, T(0.6 theta*) = {g1:.6f}, inverse residual {abs(th_back - th1):.1e}")
g1, gmin, gmax, imax = vertical(1.5, 1.0, 0.2, 40.0, "II-type", nsteps=40000)
check("N9 control, three real roots (1.5, 1.0, 0.2): on the line t = 0, T stays in [r2, r1] (no pole)",
      imax < 1e-7 and gmin > 1.0 - 1e-6 and gmax < 1.5 + 1e-9, f"range [{gmin:.6f}, {gmax:.6f}] over theta in [0, 40]")

print()
print("ALL PASS" if not fails else "FAILED: " + ", ".join(fails))
sys.exit(1 if fails else 0)
