"""Catenoid end of the inner band: delta_cat/q_cat = nu^2 - 1, so rot -> sqrt(q_cat/(q_cat+delta_cat)) = 1/nu.

Lemma N (proved here, exact): let sigma tanh sigma = 1, s = sinh sigma, q = (s + 1/s)/2 (= q_cat), and let A > 0
satisfy the end conditions of Theorem S (iii), S0(A, C_cat) = e^{-C_cat}, M0(A, C_cat) = 0 (the working note of Step 4 Lemma L(b)):
    sqrt(2/beta) asinh sqrt(rho) = sigma / sqrt(2q),  beta = delta + q,  rho = (s + 1/a)/(a - 1/a),  a = e^{2A},
    delta = (a + 1/a)/2.
Put nu^2 = 1 + delta/q (so beta = nu^2 q), y = nu sigma, u = coth(y/2). Then asinh sqrt(rho) = y/2, rho = 1/(u^2 - 1),
and the resultant in a of the two polynomial relations factors, mod s^2 = 1/(sigma^2 - 1), as
    [nu sigma u^2 + (sigma^2 - nu^2 sigma^2 - 2) u + nu sigma] * [nu sigma u^2 + (nu^2 sigma^2 - sigma^2 + 2) u + nu sigma].
The second factor is positive (u > 0, nu > 1). The first is y*F(-nu^2)*(u^2-1)/(2) in the form of TR N6
(sinh y = 2u/(u^2-1), cosh y = (u^2+1)/(u^2-1)), so F(-nu^2) = 0. F has one zero on z < 0: with
H(y) = y F(-(y/sigma)^2) = (sigma^2 - 2 - y^2) sinh y + 2 y cosh y, H(0) = 0, H' = (sigma^2 - y^2) cosh y.
So nu is TR's nu, and rot -> K/(delta sqrt(2 beta)) = sqrt(q/(q+delta)) = 1/nu.
"""
import sympy as sp
import mpmath as mp

ok = []
a, nu, u, sig, s, y = sp.symbols('a nu u sigma s y', positive=True)
q = (s + 1/s)/2
delta = (a + 1/a)/2
rho = (s + 1/a)/(a - 1/a)
e1 = sp.numer(sp.together(delta - q*(nu**2 - 1)))
e2 = sp.numer(sp.together(rho - 1/(u**2 - 1)))
R = sp.expand(sp.resultant(e1, e2, a))
Rr = sp.rem(sp.Poly(R, s), sp.Poly(s**2 - 1/(sig**2 - 1), s)).as_expr()
f1 = nu*sig*u**2 + (sig**2 - nu**2*sig**2 - 2)*u + nu*sig
f2 = nu*sig*u**2 + (nu**2*sig**2 - sig**2 + 2)*u + nu*sig
ok.append(("N1 resultant = c * f1 * f2", sp.simplify(sp.factor(Rr) / sp.expand(f1*f2)).free_symbols <= {sig}))
# f1 is the dispersion relation: with sinh y = 2u/(u^2-1), cosh y = (u^2+1)/(u^2-1), y = nu sigma
F = ((1 - nu**2)*sig**2 - 2)*(2*u/(u**2 - 1))/(nu*sig) + 2*(u**2 + 1)/(u**2 - 1)
ok.append(("N2 F(-nu^2) = 2 f1 / (nu sigma (u^2-1))", sp.simplify(F - 2*f1/(nu*sig*(u**2 - 1))) == 0))
H = (sig**2 - 2 - y**2)*sp.sinh(y) + 2*y*sp.cosh(y)
ok.append(("N3 H' = (sigma^2 - y^2) cosh y", sp.simplify(sp.diff(H, y) - (sig**2 - y**2)*sp.cosh(y)) == 0))
# rot limit at a double root r1 = r2: K/((r1-T*) sqrt(2 (r1-r3))) with r1-T* = delta, r1-r3 = delta+q, K^2 = 2 delta^2 q
d_, q_ = sp.symbols('delta q', positive=True)
ok.append(("N4 K/(delta sqrt(2(delta+q))) = sqrt(q/(q+delta))",
           sp.simplify(sp.sqrt(2*d_**2*q_)/(d_*sp.sqrt(2*(d_ + q_))) - sp.sqrt(q_/(q_ + d_))) == 0))

# Computed: 40 digits
mp.mp.dps = 50
S = mp.findroot(lambda x: x*mp.tanh(x) - 1, 1.2)
sS = mp.sinh(S); Cc = mp.log(sS)/2; qc = mp.cosh(2*Cc)
def S0(A):
    beta = mp.cosh(2*A) + qc
    rho_ = (mp.e**(2*Cc) + mp.e**(-2*A))/(2*mp.sinh(2*A))
    return mp.sqrt(2/beta)*mp.asinh(mp.sqrt(rho_)) - mp.e**(-Cc)
Ac = mp.findroot(S0, 0.41)
dc = mp.cosh(2*Ac)
Fz = lambda z: ((z + 1)*S**2 - 2)*mp.sinh(mp.sqrt(-z)*S)/(mp.sqrt(-z)*S) + 2*mp.cosh(mp.sqrt(-z)*S)
nu_ = mp.sqrt(-mp.findroot(Fz, -2.25))
lhs = mp.sqrt(qc/(qc + dc))
ok.append(("C1 sqrt(q_cat/(q_cat+delta_cat)) = 1/nu (40 digits)", abs(lhs - 1/nu_) < mp.mpf(10)**-40))
ok.append(("C2 M0 = 0 at the end: S0 = sigma/sqrt(2q)", abs(mp.e**(-Cc) - S/mp.sqrt(2*qc)) < mp.mpf(10)**-40))
for name, v in ok:
    print(("ok  " if v else "FAIL"), name)
print("delta_cat =", mp.nstr(dc, 20), " 1/nu =", mp.nstr(1/nu_, 20))
assert all(v for _, v in ok)
