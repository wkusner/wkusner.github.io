"""Exact checks (sympy) for Step 5, written independently of verify_case2.py.
S1  parabola through O, (x+,W+), (x-,W-) passes through (d1+1, +4 cosh a cosh b cosh c);  q = e^{-b-c}/cosh a
S2  parabola through O, (x+,W+), (x-,-W-) passes through (d1-1, -4 sinh a sinh b sinh c);  q = e^{-b-c}/sinh a
S3  the cubic G(u) of each parabola has exactly these three roots (factorisation)
S4  diagonal b = c: [(sqrt x - sqrt d1)/(sqrt x + sqrt d1)]^2 (K - c2)/(K + c2) = (e^{-2a} + sqrt(1 + e^{-4a}))^2, identically in v
    (so atanh(c2/K) - log|...| = -asinh(e^{-2a}) on the diagonal);  sqrt(2x) - c1 = e^a d2 on the diagonal
S5  y^2 - K^2 = (2 d1/x)(x - d1)(d1 x - alpha beta) for y = d1 w/x   (Lemma I (c))
S6  c1 - c1' = W/x and x x' = alpha beta for the translate (a,-b,-c)
S7  T2(3): d1^2/(d1-u) - (d1-u) = u(2 d1 - u)/(d1-u);  alpha beta/u - d1 - d1^2/(u-d1) = alpha beta/u - d1 u/(u-d1)
S8  limit of T1:  lbar = PQ/R^2 with P = cosh(a+b), Q = cosh(b-a), R^2 = d1 d2 = P^2+Q^2-1;  d1 + d2 = 2PQ"""
import sympy as sp
e, s, r, u = sp.symbols('e s r u', positive=True)
ch = lambda v: (v + 1/v)/2
sh = lambda v: (v - 1/v)/2
d1, d2, d3 = ch(e**2), ch(s**2), ch(r**2); al, be = d2 - d1, d3 - d1
def cand(e, s, r):
    pi_, p1, p2, p3 = e*s*r, e/(s*r), s/(e*r), r/(e*s)
    x = 2*s*r*sh(e*r)*sh(e*s); W = 4*e*s*r*sh(e*s)*sh(e*r)*sh(s*r)
    return x, W, (pi_ - p1 - p2 - p3)/2, (1/pi_ - 1/p1 - 1/p2 - 1/p3)/2
xp, Wp, c1p, c2p = cand(e, s, r); xm, Wm, c1m, c2m = cand(1/e, s, r)
ok = lambda name, ex: print(("ok   " if sp.simplify(ex) == 0 else "FAIL ") + name)
ok("S0 W^2 = 2x(x+al)(x+be) at both candidates", (Wp**2 - 2*xp*(xp + al)*(xp + be))**2 + (Wm**2 - 2*xm*(xm + al)*(xm + be))**2)
for name, sgn, u3, w3, qcl in (("S1", +1, d1 + 1, 4*ch(e)*ch(s)*ch(r), 1/(s*r*ch(e))), ("S2", -1, d1 - 1, -4*sh(e)*sh(s)*sh(r), 1/(s*r*sh(e)))):
    p, q = sp.symbols('p q')
    solq = sp.solve([Wp - xp*(p + q*xp), sgn*Wm - xm*(p + q*xm)], [p, q], dict=True)[0]
    pv, qv = sp.simplify(solq[p]), sp.simplify(solq[q])
    ok(name + " third point on the parabola (with its sign)", u3*(pv + qv*u3) - w3)
    ok(name + " q closed form", qv - qcl)
    G = 2*(u + al)*(u + be) - u*(pv + qv*u)**2
    ok(name[:1] + "3 G(u) = -q^2 (u - x+)(u - x-)(u - u3)  [" + name + "]", G + qv**2*(u - xp)*(u - xm)*(u - u3))
    ok(name + " c1(+a) %s c1(-a) - 2/q = -|w3|" % ("+" if sgn > 0 else "-"), c1p + sgn*c1m - 2/qv + sgn*w3)
# S4 diagonal
D = sp.symbols('D', positive=True)                # D = sqrt(2 d1) = sqrt(e^2 + e^-2)
xd, Wd, c1d, c2d = cand(e, s, s)
sqx = (e*s**2 - 1/e)/sp.sqrt(2)
ok("S4a sqrt(x) = (e^{a+2v} - e^{-a})/sqrt2 on the diagonal", sqx**2 - xd)
Kd = ch(s**2)*D
lhs = ((e*s**2 - 1/e - D)/(e*s**2 - 1/e + D))**2*(Kd - c2d)/(Kd + c2d)
rhs = (1/e**2 + D/e)**2
num = sp.numer(sp.together(lhs - rhs))
rem = sp.rem(sp.expand(num), D**2 - (e**2 + e**-2), D)
ok("S4b diagonal log identity (mod D^2 = e^2 + e^-2)", rem)
ok("S4c sqrt(2x) - c1 = e^a d2 on the diagonal", sp.sqrt(2)*sqx - c1d - e*ch(s**2))
# S5
A_, B_, d_, x_ = sp.symbols('alpha beta d x', positive=True)
w2 = 2*x_*(x_ + A_)*(x_ + B_); K2 = 2*d_*(d_ + A_)*(d_ + B_)
ok("S5 y^2 - K^2 = (2 d1/x)(x - d1)(d1 x - alpha beta)", d_**2*w2/x_**2 - K2 - 2*d_/x_*(x_ - d_)*(d_*x_ - A_*B_))
xt, Wt, c1t, c2t = cand(e, 1/s, 1/r)
ok("S6 x x' = alpha beta, c1 - c1' = W/x, W' = -alpha beta W/x^2", (xp*xt - al*be)**2 + (c1p - c1t - Wp/xp)**2 + (Wt + al*be*Wp/xp**2)**2)
ok("S7a", d_**2/(d_ - u) - (d_ - u) - u*(2*d_ - u)/(d_ - u))
ok("S7b", (A_*B_/u - d_ - d_**2/(u - d_)) - (A_*B_/u - d_*u/(u - d_)))
P = ch(e*s); Q = ch(s/e)
ok("S8 d1 d2 = P^2 + Q^2 - 1, d1 + d2 = 2PQ", (d1*d2 - (P**2 + Q**2 - 1))**2 + (d1 + d2 - 2*P*Q)**2)
