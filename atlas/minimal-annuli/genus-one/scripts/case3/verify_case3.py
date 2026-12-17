"""Checks for the working note of Step 6 (one real root r1 and a pair r2 = conj(r3), T* > r1).  Part 1 exact (sympy); part 2 computed
(mpmath, 40 digits; not part of the proofs).

Notation.  d1 = T* - r1 = cosh 2a >= 1,  d2 = T* - r2 = cosh 2(p + iq),  d3 = conj(d2),  p > 0,  0 < q < pi/2.
u = T - r1 >= 0 on the real axis,  w^2 = 2u(u^2 + s1 u + s2),  s1 = 2 Re(d2) - 2 d1,  s2 = |d2 - d1|^2,  K^2 = 2 d1 |d2|^2.
Candidates (eps a, eps' beta, eps' conj(beta)), beta = p + iq:
    phi_inf = e^{eps a + 2 eps' p},  phi_1 = e^{eps a - 2 eps' p},  phi_2 = e^{-eps a + 2 i eps' q},  phi_3 = conj(phi_2).

Part 1.
  Y1  phi_inf - phi_1 = 2 e^{eps a} sinh(2 eps' p)          (so sign W = eps', as W = (phi_inf - phi_1)|phi_inf - phi_2|^2/2)
  Y2  x(a, beta) x(a, -beta) = s2                              (the two candidates are exchanged by u -> s2/u, t -> omega_r - t)
  Y3  c1^2 + c2^2 = K^2 and W^2 = w(x)^2                        (the chart of the working note of Step 5 with b, c complex conjugate)
Part 2.
  N1  Lemma A (ii), (iii) of the working note of Step 5 at six cubics with a complex pair; A_+ > 0, B_- > 0
  N2  the three type 2 quantities:  2M_- + J_w < 0,  M_+ + M_- + J_w < 0  (signs), and G1 = 2M_+ + J_w = B_- - A_+
  N3  duality  dG2 = Lambda_a G1_a da + (G1_p dp + G1_q dq)/(2 d1) + (Im d2/|d2|^2)(G1_q dp - G1_p dq)  at two points
  N4  on the zero set of G1 (ten points, three values of d1): G2 < 0, and G2 decreases along the curve as stated
  N5  at the catenoid end (Im d2 -> 0, |Re d2| < 1):  G2 -> -2|F(s2)|,  F(s) = (s tanh s - 1)/cosh s,
      4 mu^2 sinh s2 = cosh^2 s2 (larger root),  mu^2 = d1/2
Run: python3 verify_case3.py   (about one minute)
"""
import sys
import sympy as sp
import mpmath as mp

ok = True


def check(name, expr):
    global ok
    z = sp.simplify(sp.together(sp.expand(expr)))
    good = (z == 0)
    ok = ok and good
    print(("ok   " if good else "FAIL ") + name + ("" if good else f"   -> {z}"))


def check_num(name, value, tol=None, positive=None):
    global ok
    if positive is None:
        good = abs(value) <= tol
        msg = f"|.| = {mp.nstr(abs(value), 3)}"
    else:
        good = (value > 0) if positive else (value < 0)
        msg = f"value {mp.nstr(value, 8)}"
    ok = ok and good
    print(("ok   " if good else "FAIL ") + name + "   " + msg)


# =================================================================== part 1: exact
E, P = sp.symbols('E P', positive=True)            # E = e^a, P = e^{2p}
c, s = sp.symbols('c s', real=True)                # c = cos 2q, s = sin 2q, c^2 + s^2 = 1


def red(expr):
    """Reduce modulo c^2 + s^2 = 1."""
    num, den = sp.fraction(sp.together(sp.expand(expr)))
    return sp.rem(sp.expand(num), s**2 - (1 - c**2), s)


def cand(E_, P_):
    """(phi_inf, phi_1, Re phi_2, Im phi_2) for the candidate with e^a = E_, e^{2p} = P_ (signs by inversion)."""
    return E_*P_, E_/P_, c/E_, s/E_


def data(E_, P_, sgn=1):
    fi, f1, re2, im2 = cand(E_, P_)
    im2 = sgn*im2                                   # eps' = -1 conjugates phi_2 (2 i eps' q)
    mod2 = (fi - re2)**2 + im2**2                   # |phi_inf - phi_2|^2
    x = mod2/2
    W = (fi - f1)*mod2/2
    c1 = (fi - f1 - 2*re2)/2
    inv2 = re2/(re2**2 + im2**2)                    # Re(1/phi_2)
    c2 = (1/fi - 1/f1 - 2*inv2)/2
    return x, W, c1, c2


d1s = (E**2 + E**-2)/2
Xs = (P + 1/P)*c/2                                  # Re d2
Ys = (P - 1/P)*s/2                                  # Im d2
s1s = 2*Xs - 2*d1s
s2s = (Xs - d1s)**2 + Ys**2
K2s = 2*d1s*(Xs**2 + Ys**2)
xp, Wp, c1p, c2p = data(E, P)
xm, Wm, c1m, c2m = data(E, 1/P, sgn=-1)             # (a, -beta, -conj beta)
fi, f1, _, _ = cand(E, P)
check("Y1  phi_inf - phi_1 = E (P - 1/P) = 2 e^a sinh 2p", fi - f1 - E*(P - 1/P))
check("Y2  x(a, beta) x(a, -beta) = s2", red(xp*xm - s2s))
check("Y3a c1^2 + c2^2 = K^2 at (a, beta)", red(c1p**2 + c2p**2 - K2s))
check("Y3b W^2 = 2x(x^2 + s1 x + s2) at (a, beta)", red(Wp**2 - 2*xp*(xp**2 + s1s*xp + s2s)))
check("Y3c the same at (-a, beta)", red(data(1/E, P)[1]**2 - 2*data(1/E, P)[0]*(data(1/E, P)[0]**2 + s1s*data(1/E, P)[0] + s2s)))
check("Y3d W(a, -beta) = E (1/P - P) x(a, -beta): negative for p > 0, so (a, -beta) has W < 0",
      Wm - E*(1/P - P)*xm)

# =================================================================== part 2: computed
mp.mp.dps = 40
mpf = mp.mpf
from c3lib import Q3, zero_X, F_end  # noqa: E402


print()
tol = mpf(10)**-28
for pt in [(0.4, 0.7, 0.19), (0.3, 0.98, 0.30), (0.8, 0.66, 0.52), (0.9, 0.39, 0.98), (0.25, 0.67, 1.48), (1.0, 0.3, 0.1)]:
    z = Q3(*pt)
    Mp, Pp = z.master(+1)
    Mm, Pm = z.master(-1)
    Jw, cF, A, B, U, V = z.consts()
    K = z.K
    tag = f"at (a, p, q) = {pt}"
    check_num(f"N1 Lemma A (ii)  M_+ + M_- + J_w + A_+ = 0 {tag}", Mp + Mm + Jw + A, tol)
    check_num(f"N1 Lemma A (ii)  M_+ - M_- - B_- = 0 {tag}", Mp - Mm - B, tol)
    check_num(f"N1 Lemma A (iii) K(Phi_+ + Phi_-) - 2K c_F + U_+ = 0 {tag}", K*(Pp + Pm) - 2*K*cF + U, tol)
    check_num(f"N1 Lemma A (iii) K(Phi_+ - Phi_-) + V_- = 0 {tag}", K*(Pp - Pm) + V, tol)
    check_num(f"N1 A_+ > 0 {tag}", A, positive=True)
    check_num(f"N1 B_- > 0 {tag}", B, positive=True)
    check_num(f"N2 type 2 (-,-): 2M_- + J_w < 0 {tag}", 2*Mm + Jw, positive=False)
    check_num(f"N2 type 2 (+,-): M_+ + M_- + J_w < 0 {tag}", Mp + Mm + Jw, positive=False)
    check_num(f"N2 G1 = 2M_+ + J_w {tag}", z.G12()[0] - (2*Mp + Jw), tol)
    check_num(f"N2 G2 = 2Phi_+ - c_F {tag}", z.G12()[1] - (2*Pp - cF), tol)

# N3: duality by central differences (step 1e-10 at 40 digits)
for pt in [(0.8, 0.66, 0.52), (0.5, 0.9, 1.1)]:
    z = Q3(*pt)
    d1, d2 = z.d1, z.d2
    h = mpf(10)**-10

    def D(i):
        vp, vm = [mpf(v) for v in pt], [mpf(v) for v in pt]
        vp[i] += h
        vm[i] -= h
        gp, gm = Q3(*vp).G12(), Q3(*vm).G12()
        return (gp[0] - gm[0])/(2*h), (gp[1] - gm[1])/(2*h)
    (G1a, G2a), (G1p, G2p), (G1q, G2q) = D(0), D(1), D(2)
    La = -1/(2*d1) + d2.real/abs(d2)**2
    cc = d2.imag/abs(d2)**2
    check_num(f"N3 G2_a = Lambda_a G1_a at {pt}", G2a - La*G1a, mpf(10)**-17)
    check_num(f"N3 G2_p = G1_p/(2 d1) + (Y/|d2|^2) G1_q at {pt}", G2p - (G1p/(2*d1) + cc*G1q), mpf(10)**-17)
    check_num(f"N3 G2_q = G1_q/(2 d1) - (Y/|d2|^2) G1_p at {pt}", G2q - (G1q/(2*d1) - cc*G1p), mpf(10)**-17)

# N4, N5: the zero set of G1 at fixed d1, and its end on the segment Im d2 = 0, |Re d2| < 1
mp.mp.dps = 20


for d1, bracket, Ys in [(2.0, (-0.9, 0.9), (0.003, 0.3, 1.0, 4.0)), (4.0, (-0.9, 0.9), (0.003, 0.6, 2.0)),
                        (1.05, (0.01, 0.9), (0.003, 0.2, 0.8))]:
    prev = None
    for Y in Ys:
        lo, hi = bracket if Y < 0.5 else ((-8, 1.2) if d1 > 1.5 else (0.05, 1.45))
        XM = zero_X(d1, Y, lo, hi)
        g1, g2 = Q3(d1=d1, X=XM, Y=Y).G12()
        check_num(f"N4 on G1 = 0 at d1 = {d1}, Im d2 = {Y}, Re d2 = {mp.nstr(XM, 8)}: G2 < 0", g2, positive=False)
        if prev is not None:
            check_num(f"N4    G2 decreases along the curve (Im d2 from {prev[0]} to {Y})", g2 - prev[1], positive=False)
        else:
            check_num(f"N5 catenoid end at d1 = {d1}: G2 + 2|F(s2)| -> 0 (Im d2 = {Y})", g2 + 2*abs(F_end(d1)), mpf(1)/100)
        prev = (Y, g2)

print("\nALL CHECKS PASS" if ok else "\nSOME CHECK FAILED")
sys.exit(0 if ok else 1)
