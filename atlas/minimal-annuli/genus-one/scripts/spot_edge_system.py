"""Spot check for the working note of Step 2, Corollary K (Computed, not part of the proof).

Counts the real solutions (tau, W, N) of the edge system
    (E1) N^4 - 16 tau N^2 + 16 W N + 16 = 0,   (E2) W N^2 - 2 T''(tau) N + 4 (tau - T*) W = 0,   W^2 = Q(tau)
for given real cubics Q = 2 (T - r1)(T - r2)(T - r3), by exact elimination (W from (E1), tau by a resultant) and
real root isolation in N.  Expected: none if K^2 = Q(T*) < 0; sixteen, eight of them with N > 0, in cases I and II
when all |T* - r_j| > 1 (the eight sign choices of the chart, and their images under (N, W) -> (-N, -W)).

Run: python3 spot_edge_system.py   (about 1 s)
"""
import sys
import sympy as sp

t, W, N = sp.symbols('tau W N')


def count(roots):
    r = [sp.Rational(x) for x in roots]
    Ts = sum(r)
    Q = 2*(t - r[0])*(t - r[1])*(t - r[2])
    T2 = sp.diff(Q, t)/2
    E1 = N**4 - 16*t*N**2 + 16*W*N + 16
    E2 = W*N**2 - 2*T2*N + 4*(t - Ts)*W
    Wsol = sp.solve(E1, W)[0]                               # (E1) is linear in W; N = 0 is not a solution of (E1)
    A = sp.numer(sp.together(E2.subs(W, Wsol)))
    B = sp.numer(sp.together((W**2 - Q).subs(W, Wsol)))
    res = sp.resultant(A, B, t)
    sols = []
    for f, _ in sp.factor_list(res)[1]:
        for n0 in sp.Poly(f, N).real_roots():
            n0 = sp.N(n0, 40)
            if abs(n0) < sp.Float(10)**-30:
                continue
            for t0 in sp.Poly(A.subs(N, n0), t).nroots(n=30):
                if abs(sp.im(t0)) > sp.Float(10)**-18:
                    continue
                t0 = sp.re(t0)
                if abs(B.subs({N: n0, t: t0})) < sp.Float(10)**-12*(1 + abs(n0))**8:
                    w0 = Wsol.subs({N: n0, t: t0})
                    key = (round(float(t0), 8), round(float(w0), 8), round(float(n0), 8))
                    if key not in sols:
                        sols.append(key)
    return Q.subs(t, Ts), sols


H = sp.Rational(1, 2)
cases = [((3, -1, -3*H), "T* between r2 and r1", 0, 0),
         ((5, H, -2), "T* between r2 and r1", 0, 0),
         ((1, -3, -4), "T* below r3", 0, 0),
         ((-2, -5*H, -6), "T* below r3", 0, 0),
         ((2, 1, -4), "case I, delta = 3, p = 2, q = 3", 16, 8),
         ((5, 2, 1), "case II, d = (3, 6, 7)", 16, 8)]
ok = True
for roots, what, n_all, n_pos in cases:
    K2, sols = count(roots)
    pos = sum(1 for s in sols if s[2] > 0)
    good = (len(sols) == n_all and pos == n_pos and ((K2 < 0) == (n_all == 0)))
    ok = ok and good
    print(("ok   " if good else "FAIL ") + f"roots {roots}, T* = {sum(roots)}, K^2 = {K2}: {what}: "
          f"{len(sols)} real solutions, {pos} with N > 0")
print("\nAS EXPECTED" if ok else "\nUNEXPECTED COUNT")
sys.exit(0 if ok else 1)
