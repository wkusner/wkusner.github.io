"""Theorem W1 on the wall r2 = r3 = rho < r1, proved directly (proof card W.W1).

Everything on this wall is elementary.  T = rho + gamma/cos^2(kappa t), gamma = 2 kappa^2,
d1 = T* - r1 = 2 rho = cosh 2a, d2 = T* - rho = cosh 2v, mu = sqrt(rho), K = 2 mu d2.
Bloch pair: f1 = n (mu - kappa tan(kappa z)) e^{-mu z}, f2 = n (mu + kappa tan(kappa z)) e^{mu z}, n^2 = 2/K.

An upper edge at t_e with signs (eps, eta) (E = e^{eps a}, V = e^{eta v}):
    N = 2 E V^2,  kappa tan(kappa t_e) = (E V^2 - 1/E)/2,
    pair (c f1, f2/c) with c^2 = exp(2 mu t_e - sigma_eps),  sigma_eps = asinh(e^{-2 eps a}),
    centre of its sphere at height (t_e - e^{eps a})/(2 mu) above X(0, 0).

Exact checks W1.1-W1.10 (sympy); computed checks N1-N4 (mpmath, 30 digits, from the explicit pair).
"""
import sympy as sp
import mpmath as mp

ok = []
def check(name, cond, extra=""):
    ok.append(bool(cond)); print(("PASS " if cond else "FAIL ") + name + (("   " + extra) if extra else ""))

E, V, D1 = sp.symbols("E V D1", positive=True)
def red(e):            # reduce modulo D1^2 = E^2 + E^-2
    e = sp.expand(sp.together(e))
    num, den = sp.fraction(sp.together(e))
    num = sp.rem(sp.Poly(sp.expand(num), D1), sp.Poly(D1**2*E**2 - E**4 - 1, D1)).as_expr()
    return sp.simplify(num)

d1 = (E**2 + E**-2)/2
d2 = (V**2 + V**-2)/2
phi_inf, phi1, phi2 = E*V**2, E/V**2, 1/E
N = 2*phi_inf
x = sp.Rational(1, 2)*(phi_inf - phi2)**2
W = sp.Rational(1, 2)*(phi_inf - phi1)*(phi_inf - phi2)**2
c1 = sp.Rational(1, 2)*(phi_inf - phi1 - 2*phi2)
c2 = sp.Rational(1, 2)*(1/phi_inf - 1/phi1 - 2/phi2)
Tstar = d1/2 + d2
r1, rho = Tstar - d1, Tstar - d2
gam = r1 - rho
tau = r1 + x
Tn = (E*V**2 - 1/E)/2                     # kappa tan(kappa t_e), signed
K = d2*D1
mu = D1/2
Tsym = sp.Symbol("T")
Q = 2*(Tsym - r1)*(Tsym - rho)**2

# W1.1 the chart data solve the edge system of the wall cubic
check("W1.1a W^2 = Q(tau)", sp.simplify(W**2 - Q.subs(Tsym, tau)) == 0)
check("W1.1b (E1)", sp.simplify(N**4 - 16*tau*N**2 + 16*W*N + 16) == 0)
check("W1.1c (E2)", sp.simplify(W*N**2 - sp.diff(Q, Tsym).subs(Tsym, tau)*N + 4*(tau - Tstar)*W) == 0)
check("W1.1d c1 = 2(tau - T*)/N, c2 = (tau - T*)N/2 - W, c1^2 + c2^2 = 2 d1 d2^2",
      sp.simplify(c1 - 2*(tau - Tstar)/N) == 0 and sp.simplify(c2 - ((tau - Tstar)*N/2 - W)) == 0
      and sp.simplify(c1**2 + c2**2 - 2*d1*d2**2) == 0)
# W1.2 position: gamma tan^2 = x and T'(t_e) = 2 kappa tan * (gamma + x) = W, so sign(tan) = sign(W) = eta
check("W1.2 2 Tn^2 = x and 2 Tn (gamma + x) = W", sp.simplify(2*Tn**2 - x) == 0 and sp.simplify(2*Tn*(gam + x) - W) == 0)
# W1.3 the constant of the pair, through f2 and through f1
A1 = (D1 + E*V**2 - 1/E)**2 - 2*V**2*(K - c2)*(D1 - 1/E)
check("W1.3a 4(mu + Tn)^2 e^{-sigma} = N (K - c2)... in the form (D1 + 2Tn)^2 = 2V^2 (K - c2)(D1 - 1/E),  e^{-sigma} = (D1 - 1/E)/E", red(A1) == 0)
A2 = 2*E*V**2*(K + c2) - (D1 - E*V**2 + 1/E)**2*(D1 - 1/E)/E
check("W1.3b N (K + c2) = 4(mu - Tn)^2 e^{-sigma}  (the same constant through f1)", red(A2) == 0)
check("W1.3c e^{-sigma} e^{sigma} = 1 and sinh sigma = E^-2", red((D1 - 1/E)*(D1 + 1/E)/E**2 - 1) == 0
      and red(((D1 + 1/E)/E - (D1 - 1/E)/E)/2 - E**-2) == 0)
# W1.4 the centre
check("W1.4 c1 - 2 Tn = -E d2  (height = d2 (t_e - E)/K)", sp.simplify(c1 - 2*Tn + E*d2) == 0)
# W1.5 2 mu e^{eps a} = coth sigma_eps
check("W1.5 D1 E = coth sigma", red((D1*E)**2 - (1 + E**-4)/E**-4) == 0)

# W1.6 the explicit pair
z, kap, m = sp.symbols("z kappa mu_", positive=True)
Tz = m**2 + 2*kap**2/sp.cos(kap*z)**2
g1 = (m - kap*sp.tan(kap*z))*sp.exp(-m*z)
g2 = (m + kap*sp.tan(kap*z))*sp.exp(m*z)
Kz = 2*m*(2*m**2 + 2*kap**2)                      # K = 2 mu d2, d2 = 2 rho + gamma
check("W1.6a g'' = T g for both", sp.simplify(sp.diff(g1, z, 2) - Tz*g1) == 0 and sp.simplify(sp.diff(g2, z, 2) - Tz*g2) == 0)
check("W1.6b Wronskian (g1, g2) = K/2 and g1 g2 = -(T - T*)/2",
      sp.simplify(g1*sp.diff(g2, z) - sp.diff(g1, z)*g2 - Kz/2) == 0
      and sp.simplify(g1*g2 + (Tz - (3*m**2 + 2*kap**2))/2) == 0)
check("W1.6c g1(-z) = g2(z)", sp.simplify(g1.subs(z, -z) - g2) == 0)
check("W1.6d X3 = (d2 t - 2 kappa tan(kappa t))/K has X3' = Pi",
      sp.simplify(sp.diff(((2*m**2 + 2*kap**2)*z - 2*kap*sp.tan(kap*z))/Kz, z) + (Tz - (3*m**2 + 2*kap**2))/Kz) == 0)

# W1.7-W1.9 the candidate with a < 0 (write a > 0 for |a|)
a, v = sp.symbols("a v", positive=True)
kap2 = sp.sinh(v + a)*sp.sinh(v - a)              # kappa^2 = gamma/2
Tm = sp.exp(v)*sp.sqrt(sp.sinh(v - a)/sp.sinh(v + a))        # tan(kappa S_-)
lhs = (Tm**2 - 1)/(2*Tm)*sp.sqrt(kap2)            # times kappa
rhs = kap2*sp.exp(-a) - sp.exp(-a)*sp.sinh(2*a)/2
check("W1.7 tan(2 theta_- - pi/2) = kappa e^-a - e^-a sinh 2a/(2 kappa)",
      sp.simplify((lhs - rhs).rewrite(sp.exp)) == 0)
check("W1.8 d/dv log tan(kappa S_-) = 1 + sinh 2a/(2 kappa^2)",
      sp.simplify((sp.diff(sp.log(Tm), v) - 1 - sp.sinh(2*a)/(2*kap2)).rewrite(sp.exp)) == 0)
check("W1.9 2 kappa^2 = cosh 2v - cosh 2a and tan^2(kappa S_-) = x_-/gamma",
      sp.simplify((2*kap2 - sp.cosh(2*v) + sp.cosh(2*a)).rewrite(sp.exp)) == 0
      and sp.simplify((Tm**2 - 2*sp.exp(2*v)*sp.sinh(v - a)**2/(2*kap2)).rewrite(sp.exp)) == 0)
# W1.10 mixed case: sinh sigma_+ sinh sigma_- = 1 gives coth sigma_+ = cosh sigma_-
s = sp.Symbol("s", positive=True)
check("W1.10 sinh x sinh y = 1 gives coth x = cosh y", sp.simplify(sp.sqrt(1 + s**2)/s - sp.sqrt(1 + 1/s**2)) == 0)

# ---------------------------------------------------------------- computed, from the explicit pair
mp.mp.dps = 30
def setup(a_, v_):
    d1_, d2_ = mp.cosh(2*a_), mp.cosh(2*v_)
    rho_, gam_ = d1_/2, d2_ - d1_
    return dict(mu=mp.sqrt(rho_), kap=mp.sqrt(gam_/2), K=2*mp.sqrt(rho_)*d2_, d1=d1_, d2=d2_, rho=rho_, gam=gam_)
def pair(p, c):
    n = mp.sqrt(2/p["K"])
    f1 = lambda zz: c*n*(p["mu"] - p["kap"]*mp.tan(p["kap"]*zz))*mp.exp(-p["mu"]*zz)
    f2 = lambda zz: n*(p["mu"] + p["kap"]*mp.tan(p["kap"]*zz))*mp.exp(p["mu"]*zz)/c
    return f1, f2
def Dfun(f1, f2):
    return lambda t, th: abs(f1(mp.mpc(t, th)))**2 + abs(f2(mp.mpc(t, th)))**2
def edge_pos(p, a_, v_, eps, eta):
    Tn_ = (mp.exp(eps*a_ + 2*eta*v_) - mp.exp(-eps*a_))/2
    return mp.atan(Tn_/p["kap"])/p["kap"]
worst = 0; worstc = 0
for (a_, v_) in [(mp.mpf("0.3"), mp.mpf("0.9")), (mp.mpf("0.2056836815866"), mp.mpf("1.4")), (mp.mpf("0.05"), mp.mpf("0.4")),
                 (mp.mpf("0.8"), mp.mpf("1.0"))]:
    p = setup(a_, v_)
    for eps in (1, -1):
        for eta in (1, -1):
            te = edge_pos(p, a_, v_, eps, eta)
            c = mp.exp((2*p["mu"]*te - mp.asinh(mp.exp(-2*eps*a_)))/2)
            f1, f2 = pair(p, c)
            D = Dfun(f1, f2)
            for th in (0, mp.mpf("0.37"), mp.mpf("-1.1"), mp.mpf("2.3")):
                Dt = mp.diff(lambda t: D(t, th), te)
                worst = max(worst, abs(Dt - D(te, th)**2/2)/D(te, th)**2)
                # centre X - e1: third coordinate.  X3 = Re int f1 f2 dz, e1_3 = Re(f1 f2)/(D/2)
                X3 = mp.re(mp.quad(lambda w: f1(w)*f2(w), [0, te, mp.mpc(te, th)]))
                h = X3 - 2*mp.re(f1(mp.mpc(te, th))*f2(mp.mpc(te, th)))/D(te, th)
                worstc = max(worstc, abs(h - (te - mp.exp(eps*a_))/(2*p["mu"])))
check("N1 every candidate (eps, eta) with c^2 = exp(2 mu t_e - sigma) is an upper edge: D_t = D^2/2 on the line (16 edges, 4 theta)",
      worst < mp.mpf(10)**-20, f"max rel. residual {mp.nstr(worst, 3)}")
check("N2 third coordinate of X - e1 is (t_e - e^{eps a})/(2 mu) along the line", worstc < mp.mpf(10)**-20, f"max {mp.nstr(worstc, 3)}")

sig = mp.findroot(lambda s_: s_*mp.tanh(s_) - 1, 1.2)
Ccat = mp.log(mp.sinh(sig))/2
Sm = lambda v_: mp.atan(mp.exp(v_)*mp.sqrt(mp.sinh(v_ - Ccat)/mp.sinh(v_ + Ccat)))/mp.sqrt(mp.sinh(v_ + Ccat)*mp.sinh(v_ - Ccat))
vstar = mp.findroot(lambda v_: Sm(v_) - mp.exp(-Ccat), 1.2)
p = setup(Ccat, vstar)
f1, f2 = pair(p, 1)
D = Dfun(f1, f2)
S = mp.exp(-Ccat)
res = max(abs(mp.diff(lambda t: D(t, th), S) - D(S, th)**2/2) for th in (0, 0.5, -2, 4))
res = max(res, max(abs(mp.diff(lambda t: D(t, th), -S) + D(-S, th)**2/2) for th in (0, 0.5, -2, 4)))
check("N3 the strip: a = C_cat, v* = 1.1866063..., |t| <= e^{-C_cat}, c = 1: both edge conditions",
      res < mp.mpf(10)**-20 and abs(vstar - mp.mpf("1.1866063")) < mp.mpf(10)**-6,
      f"v* = {mp.nstr(vstar, 15)}, S = {mp.nstr(S, 15)}, 2 rho = {mp.nstr(mp.cosh(2*Ccat), 15)}, residual {mp.nstr(res, 3)}")
grid = [mp.mpf(k)/40 + Ccat + mp.mpf("1e-3") for k in range(0, 240)]
dec = all(Sm(grid[i + 1]) < Sm(grid[i]) for i in range(len(grid) - 1))
w2 = max(2*mp.atan(mp.exp(v_)*mp.sqrt(mp.sinh(v_ - Ccat)/mp.sinh(v_ + Ccat))) - mp.pi/2
         - mp.exp(-Ccat)*mp.sqrt(mp.sinh(v_ + Ccat)*mp.sinh(v_ - Ccat)) for v_ in grid)
check("N4 S_-(v) decreasing on a grid; the inner band [omega_r - S_-, S_-] is shorter than e^{-a} (grid)", dec and w2 < 0,
      f"max of kappa(2 S_- - omega_r) - kappa e^-a = {mp.nstr(w2, 5)}")
print("\nALL PASS" if all(ok) else "\nSOME FAIL")
assert all(ok)
