#!/usr/bin/env python3
"""Checks for the working note of Step 3 (spectral genus zero: the critical catenoid and its covers).

G1-G5 exact (sympy), G6-G9 computed (mpmath, 30 digits).
Run:  python3 verify_genus0.py     (exit code 0 iff every check passes)
"""
import sys
import sympy as sp
import mpmath as mp

fails = []
def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name + ("   " + info if info else ""))
    if not ok:
        fails.append(name)

t, th, mu = sp.symbols('t theta mu', positive=True)
zeta = t + sp.I*th
# G1: omega = log(cosh(2 mu t)/(2 mu)) solves the Liouville equation, and T = (omega'' + omega'^2)/4 = mu^2
om = sp.log(sp.cosh(2*mu*t)/(2*mu))
check("G1a omega'' = exp(-2 omega)", sp.simplify(sp.diff(om, t, 2) - sp.exp(-2*om)) == 0)
check("G1b T = (omega'' + omega'^2)/4 = mu^2", sp.simplify((sp.diff(om, t, 2) + sp.diff(om, t)**2)/4 - mu**2) == 0)
check("G1c first integral: omega'^2 + exp(-2 omega) = 4 mu^2", sp.simplify(sp.diff(om, t)**2 + sp.exp(-2*om) - 4*mu**2) == 0)
# G2: the pair
f1 = sp.exp(-mu*zeta)/sp.sqrt(2*mu); f2 = sp.exp(mu*zeta)/sp.sqrt(2*mu)
wr = sp.simplify(f1*sp.diff(f2, t) - sp.diff(f1, t)*f2)            # d/dzeta = d/dt on holomorphic functions
D = sp.simplify(sp.Abs(f1)**2 + sp.Abs(f2)**2)
check("G2  Wronskian 1, f'' = mu^2 f, D = cosh(2 mu t)/mu, f1 f2 = 1/(2 mu)",
      wr == 1 and sp.simplify(sp.diff(f1, t, 2) - mu**2*f1) == 0
      and sp.simplify(D - sp.cosh(2*mu*t)/mu) == 0
      and sp.simplify(f1*f2 - 1/(2*mu)) == 0)
# G3: edge condition lambda_t = +-lambda^2 with lambda = cosh(s)/(2 mu), s = 2 mu t
s = sp.symbols('s', real=True)
lam = sp.cosh(s)/(2*mu)                                             # as a function of s; d/dt = 2 mu d/ds
check("G3  lambda_t -+ lambda^2 = (4 mu^2 sinh s -+ cosh^2 s)/(4 mu^2)",
      sp.simplify(2*mu*sp.diff(lam, s) - lam**2 - (4*mu**2*sp.sinh(s) - sp.cosh(s)**2)/(4*mu**2)) == 0
      and sp.simplify(2*mu*sp.diff(lam, s) + lam**2 - (4*mu**2*sp.sinh(s) + sp.cosh(s)**2)/(4*mu**2)) == 0)
# G4: heights of the centres.  X3 = t/(2 mu) = s/(4 mu^2), e1_3 = X3_t/lambda = 1/cosh s
x = sp.symbols('x', positive=True)
four_mu2 = sp.cosh(x)**2/sp.sinh(x)                                 # at an edge |s| = x
h = lambda z: z - sp.cosh(z)/sp.sinh(z)
c_up = x/four_mu2 - 1/sp.cosh(x)                                    # X - e1 at s = x
c_low = -x/four_mu2 + 1/sp.cosh(x)                                  # X + e1 at s = -x
check("G4  c_up = h(x)/(4 mu^2), c_low = -h(x)/(4 mu^2)",
      sp.simplify(c_up - h(x)/four_mu2) == 0 and sp.simplify(c_low + h(x)/four_mu2) == 0)
check("G4b the centre is on the axis: r - tanh s = 0 for r = lambda/(2 mu), e1_r = tanh s, at an edge",
      sp.simplify((sp.cosh(x)/four_mu2) - sp.tanh(x)) == 0)
# G5: sinh x sinh y = 1  =>  coth x = cosh y
a = sp.symbols('a', positive=True)                                  # a = sinh x, sinh y = 1/a
coth_x = sp.sqrt(1 + a**2)/a; cosh_y = sp.sqrt(1 + 1/a**2)
check("G5  sinh x sinh y = 1 gives coth x = cosh y (and symmetrically)", sp.simplify(coth_x - cosh_y) == 0)
check("G5b cosh^2 s/sinh s = sinh s + 1/sinh s", sp.simplify((1 + a**2)/a - (a + 1/a)) == 0)

# ---- computed
mp.mp.dps = 30
sig = mp.findroot(lambda z: z - mp.coth(z), 1.2)
Tcc = mp.cosh(sig)**2/mp.sinh(sig)/4
check("G6  sigma* = coth sigma*; 2 T_cc = cosh^2/(2 sinh) at sigma* is the 1.0858 of the working note of Step 5 and the working note of Step 6",
      abs(sig - mp.coth(sig)) < mp.mpf(10)**-25 and abs(2*Tcc - mp.mpf('1.0858')) < 5e-5,
      f"sigma* = {mp.nstr(sig, 15)}, T_cc = {mp.nstr(Tcc, 12)}, 2 T_cc = {mp.nstr(2*Tcc, 8)}")
check("G7  sinh sigma* > 1: sigma* is the larger root", mp.sinh(sig) > 1, f"sinh sigma* = {mp.nstr(mp.sinh(sig), 8)}")
worst = None; sym_zero = []
for k in range(400):
    m4 = mp.mpf(2) + mp.mpf(38)*(k + 1)/400                          # 4 mu^2 in (2, 40]
    b = (m4 + mp.sqrt(m4*m4 - 4))/2                                  # sinh s2; sinh s1 = 1/b
    s2 = mp.asinh(b); s1 = mp.asinh(1/b)
    assert abs(mp.cosh(s1)**2/mp.sinh(s1) - m4) < 1e-20 and abs(mp.cosh(s2)**2/mp.sinh(s2) - m4) < 1e-20
    hh = lambda z: z - mp.coth(z)
    mixed = -(hh(s1) + hh(s2))/m4                                    # c_low(-s1) - c_up(s2) = c_low(-s2) - c_up(s1)
    formula = (mp.cosh(s1) + mp.cosh(s2) - s1 - s2)/m4
    assert abs(mixed - formula) < 1e-20
    worst = mixed if worst is None else min(worst, mixed)
    sym_zero.append((m4, hh(s1), hh(s2)))
check("G8  mixed bands: the two centres differ by (cosh s1 + cosh s2 - s1 - s2)/(4 mu^2) > 0 (400 values of 4 mu^2 in (2, 40])",
      worst > 0, f"smallest difference {mp.nstr(worst, 6)}")
chg = [i for i in range(len(sym_zero) - 1) if sym_zero[i][2]*sym_zero[i + 1][2] < 0]
check("G9  symmetric bands: h(s1) < 0 throughout, h(s2) changes sign once, at 4 mu^2 = 4 T_cc",
      all(z[1] < 0 for z in sym_zero) and len(chg) == 1 and sym_zero[chg[0]][0] < 4*Tcc < sym_zero[chg[0] + 1][0],
      f"sign change between 4 mu^2 = {mp.nstr(sym_zero[chg[0]][0], 6)} and {mp.nstr(sym_zero[chg[0] + 1][0], 6)}; 4 T_cc = {mp.nstr(4*Tcc, 8)}" if chg else "")

print()
print("ALL PASS" if not fails else "FAILED: " + ", ".join(fails))
sys.exit(1 if fails else 0)
