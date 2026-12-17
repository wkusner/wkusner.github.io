"""Checks for the working note of Step 7 (cubics with a multiple root).  Part 1 exact (sympy), part 2 computed (mpmath, 30 digits).

Part 1, exact.  Edge data on the walls from Lemma 3 of the working note of Step 4
    tau - r_1 = (phi_inf - phi_2)(phi_inf - phi_3)/2,   W = prod_j (phi_inf - phi_j)/2,   phi_j = u_j/phi_inf.
  X1  wall r1 = r2, r3 < T* < r1 (pattern I side):  u = (-E^2, -E^2, F^2), phi_inf = E^2 F:
      tau - r1 and W as products; both have the sign of E - 1/E.
  X2  wall r1 = r2, T* > r1 (pattern II side):  u = (E^2, E^2, F^2):  tau - r1, W as products;
      the two candidates on the pole branch, (E, F) and (1/E, 1/F), have x_+/x' = (E F)^2.
  X3  the wall formulas agree with the chart of the working note of Step 5 at b = a.
  X4  triple root: u = (E^2, E^2, E^2).
  X5  the hyperbolic and rational potentials solve T'^2 = Q(T); the hyperbolic one has period i pi/k.
Part 2, computed (not part of the proofs).
  N1  G = -A_+ on the wall a = b and at the triple point a = b = c, where
      G = atanh(c2(a,b,c)/K) + atanh(c2(-a,-b,-c)/K) - K PV int_{x'}^{x_+} du/((u - d1) w),  A_+ = K int_{d1+1}^inf du/((u-d1) w);
      also at interior points (there it is Lemma A (ii) with the involution identity).
  N2  on the wall b = c: Lemma A (ii), (iii); the inequalities of Theorem T2 and Theorem T1; the closed forms M_d, Phi_d.
Run: python3 verify_walls.py   (about 20 s)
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


def check_num(name, value, tol, positive=None):
    """|value| <= tol, or (positive is True/False) value has the stated sign."""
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
E, F = sp.symbols('E F', positive=True)                      # E = e^a (or e^A), F = e^c (or e^C)


def edge(u1, u2, u3, phi_inf):
    ph = [u1/phi_inf, u2/phi_inf, u3/phi_inf]
    x = (phi_inf - ph[1])*(phi_inf - ph[2])/2                # tau - r_1
    W = (phi_inf - ph[0])*(phi_inf - ph[1])*(phi_inf - ph[2])/2
    return sp.simplify(x), sp.simplify(W), ph


# X1: pattern I side.  theta = (-2 delta, -2 delta, 2 q), u1 = u2 = -E^2, u3 = F^2, phi_inf = E^2 F > 0.
x1, W1, ph = edge(-E**2, -E**2, F**2, E**2*F)
check("X1a phi_inf^2 = u1 u2 u3", (E**2*F)**2 - (-E**2)*(-E**2)*F**2)
check("X1b tau - r1 = (E^2 F + 1/F) F (E^2 - 1/E^2)/2", x1 - (E**2*F + 1/F)*F*(E**2 - E**-2)/2)
check("X1c W = (E^2 F + 1/F)^2 F (E^2 - 1/E^2)/2", W1 - (E**2*F + 1/F)**2*F*(E**2 - E**-2)/2)
# so sign(tau - r1) = sign(W) = sign(E - 1/E): on the branch tau > r1 every upper-type edge has W > 0.

# X2: pattern II side.  u1 = u2 = E^2, u3 = F^2, phi_inf = E^2 F.
x2, W2, ph2 = edge(E**2, E**2, F**2, E**2*F)
check("X2a tau - r1 = (E^2 F - 1/F) F (E^2 - 1/E^2)/2", x2 - (E**2*F - 1/F)*F*(E**2 - E**-2)/2)
check("X2b W = (E^2 F - 1/F)^2 F (E^2 - 1/E^2)/2", W2 - (E**2*F - 1/F)**2*F*(E**2 - E**-2)/2)
x2m = x2.subs({E: 1/E, F: 1/F}, simultaneous=True)
W2m = W2.subs({E: 1/E, F: 1/F}, simultaneous=True)
check("X2c x_+ / x' = (E F)^2 for the candidates (E, F) and (1/E, 1/F)", x2/x2m - (E*F)**2)
check("X2d W' W_+ = -[(E^2 F - 1/F)(F - 1/(E^2 F))(E^2 - 1/E^2)]^2/4 < 0: W' and W_+ have opposite signs",
      W2m*W2 + ((E**2*F - 1/F)*(F - 1/(E**2*F)))**2*(E**2 - E**-2)**2/4)
# mixed sign choices (E, 1/F), (1/E, F) have tau < r1:
x2mix = x2.subs(F, 1/F)
check("X2e mixed choice (E, 1/F): tau - r1 = (E^2/F - F)(E^2 - 1/E^2)/(2F), negative for F > E > 1",
      x2mix - (E**2/F - F)*(E**2 - E**-2)/(2*F))

# X3: agreement with the chart of the working note of Step 5 at b = a:  x = 2 e^{b+c} sinh(a+c) sinh(a+b), W = 4 e^{a+b+c} sinh(a+b) sinh(a+c) sinh(b+c).
sh = lambda z: (z - 1/z)/2                                   # sinh of log z
check("X3a x of the chart at b = a", x2 - 2*E*F*sh(E*F)*sh(E*E))
check("X3b W of the chart at b = a", W2 - 4*E*E*F*sh(E*E)*sh(E*F)*sh(E*F))

# X4: triple root, u = (E^2, E^2, E^2), phi_inf = E^3.
x4, W4, _ = edge(E**2, E**2, E**2, E**3)
check("X4a tau - r = 2 E^2 sinh^2(2a)", x4 - 2*E**2*sh(E*E)**2)
check("X4b W = 4 E^3 sinh^3(2a)", W4 - 4*E**3*sh(E*E)**3)
check("X4c the candidate 1/E: tau - r = 2 E^-2 sinh^2(2a)", x4.subs(E, 1/E) - 2*E**-2*sh(E*E)**2)

# X5: the degenerate potentials.
z, k, rho = sp.symbols('z k rho', positive=True)
gam = 2*k**2                                                 # gamma = rho - r3 = 2 k^2
Th = rho + gam/sp.sinh(k*z)**2
Qh = 2*(Th - rho)**2*(Th - (rho - gam))
check("X5a T = rho + gamma/sinh^2(k z), gamma = 2 k^2, solves T'^2 = 2 (T - rho)^2 (T - r3)", sp.diff(Th, z)**2 - Qh)
Tr = rho + 2/z**2
check("X5b T = rho + 2/z^2 solves T'^2 = 2 (T - rho)^3", sp.diff(Tr, z)**2 - 2*(Tr - rho)**3)
theta = sp.Symbol('theta', real=True)
check("X5c the theta-antiderivative of gamma/sinh^2(k(z + i theta)) is periodic: tanh-type primitive",
      sp.diff(-gam*sp.coth(k*(z + sp.I*theta))/(sp.I*k), theta) - gam/sp.sinh(k*(z + sp.I*theta))**2)

# =================================================================== part 2: computed
mp.mp.dps = 30
mpf = mp.mpf


class Cub:
    """Chart point (a, b, c) of pattern II (closure allowed): d_j = cosh 2 xi_j, u = T - r1, w^2 = 2u(u+al)(u+be)."""

    def __init__(self, a, b, c):
        self.xi = a, b, c = mpf(a), mpf(b), mpf(c)
        self.d1, self.d2, self.d3 = mp.cosh(2*a), mp.cosh(2*b), mp.cosh(2*c)
        self.al, self.be = self.d2 - self.d1, self.d3 - self.d1
        self.K = mp.sqrt(2*self.d1*self.d2*self.d3)

    def w(self, u):
        return mp.sqrt(2*u*(u + self.al)*(u + self.be))

    def edge(self, sa=1, sb=1, sc=1):
        a, b, c = self.xi[0]*sa, self.xi[1]*sb, self.xi[2]*sc
        fi = mp.exp(a + b + c)
        f = [mp.exp(a - b - c), mp.exp(-a + b - c), mp.exp(-a - b + c)]
        x = 2*mp.exp(b + c)*mp.sinh(a + c)*mp.sinh(a + b)
        return x, (fi - sum(f))/2, (1/fi - sum(1/p for p in f))/2          # x, c1, c2

    def integ(self, f, lo, hi):
        """int_lo^hi f(u) du / w(u), with u = v^2 (removes the square root at u = 0)."""
        g = lambda v: f(v*v)*2*v/self.w(v*v) if v > 0 else (f(0)*2/mp.sqrt(2*self.al*self.be) if self.al > 0 else 0)
        pts = [mp.sqrt(lo)] + [p for p in (mpf(1), mpf(3), mpf(10)) if mp.sqrt(lo) < p < (mp.inf if hi == mp.inf else mp.sqrt(hi))]
        pts.append(mp.inf if hi == mp.inf else mp.sqrt(hi))
        return mp.quad(g, pts)

    def pv(self, lo, hi):
        """K PV int_lo^hi du / ((u - d1) w(u))."""
        d1, K = self.d1, self.K
        g = lambda u: K/self.w(u)
        gd = g(d1)
        dg = mp.diff(g, d1)
        h = lambda u: (g(u) - gd)/(u - d1) if abs(u - d1) > mpf(10)**-12 else dg
        if hi == mp.inf:                                     # split at d1 + 1: no pole beyond it
            return self.pv(lo, d1 + 1) + self.integ(lambda u: K/(u - d1), d1 + 1, mp.inf)
        if lo == 0:                                          # the square root at u = 0: u = v^2
            return self.integ(lambda u: (K - gd*self.w(u))/(u - d1) if abs(u - d1) > mpf(10)**-12 else 0, 0, hi) \
                + gd*mp.log(abs((hi - d1)/d1))
        pts = [lo, hi] if not (lo < d1 < hi) else [lo, d1, hi]
        return mp.quad(h, pts) + gd*mp.log(abs((hi - d1)/(lo - d1)))

    def A_plus(self):
        return self.integ(lambda u: self.K/(u - self.d1), self.d1 + 1, mp.inf)

    def G(self):
        xp, _, c2p = self.edge(1, 1, 1)
        xm, _, c2m = self.edge(-1, -1, -1)
        return mp.atanh(c2p/self.K) + mp.atanh(c2m/self.K) - self.pv(xm, xp)

    # --- the objects of the working note of Step 5 sections 2, 9, 10 (needs al, be > 0)
    def master(self, sa):
        x, c1, c2 = self.edge(sa, 1, 1)
        M = mp.atanh(c2/self.K) - self.pv(0, x)
        Phi = (c1 - self.integ(lambda u: u - self.d1, 0, x))/self.K
        return M, Phi

    def constants(self):
        d1, K, al, be = self.d1, self.K, self.al, self.be
        Jw = self.pv(0, mp.inf)
        om = self.integ(lambda u: 1, 0, mp.inf)
        X = d1 + 1
        G0 = self.integ(lambda u: u, 0, X) - self.w(X)/X + al*be*self.integ(lambda u: 1/u, X, mp.inf)
        cF = (d1*om - G0)/K
        Bm = self.integ(lambda u: K/(d1 - u), 0, d1 - 1)
        Up = self.w(d1 + 1) - self.integ(lambda u: u - d1, 0, d1 + 1)
        Vm = self.w(d1 - 1) + self.integ(lambda u: u - d1, 0, d1 - 1)
        return Jw, cF, self.A_plus(), Bm, Up, Vm


print()
tol = mpf(10)**-22
# N1: G = -A_+ ; interior points first (control), then the walls.
for lab, pt in [("interior", (0.3, 0.5, 0.9)), ("interior", (0.2, 0.7, 1.5)),
                ("wall a = b", (0.5, 0.5, 0.9)), ("wall a = b", (0.8, 0.8, 2.0)), ("wall a = b", (0.2, 0.2, 0.25)),
                ("wall a = b", (0.05, 0.05, 1.4)), ("wall a = b, c1 near 0", (0.1, 0.1, 0.80)),
                ("triple", (0.6, 0.6, 0.6)), ("triple", (0.3, 0.3, 0.3)), ("triple", (1.5, 1.5, 1.5)), ("triple", (0.05, 0.05, 0.05))]:
    q = Cub(*pt)
    Gv, Av = q.G(), q.A_plus()
    check_num(f"N1 G + A_+ = 0 at {lab} {pt}", Gv + Av, tol)
    check_num(f"N1 G < 0 at {lab} {pt}", Gv, tol, positive=False)

# N2: the wall b = c.
for (a, v) in [(0.3, 0.9), (0.1, 0.4), (0.6, 0.7), (0.2, 2.0), (0.9, 1.6)]:
    q = Cub(a, v, v)
    Mp, Pp = q.master(+1)
    Mm, Pm = q.master(-1)
    Jw, cF, Ap, Bm, Up, Vm = q.constants()
    K, d1, d2, d3 = q.K, q.d1, q.d2, q.d3
    tag = f"at (a, v) = ({a}, {v})"
    check_num(f"N2 Lemma A (ii)  M_+ + M_- + J_w + A_+ = 0 {tag}", Mp + Mm + Jw + Ap, tol)
    check_num(f"N2 Lemma A (ii)  M_+ - M_- - B_- = 0 {tag}", Mp - Mm - Bm, tol)
    check_num(f"N2 Lemma A (iii) K(Phi_+ + Phi_-) - 2K c_F + U_+ = 0 {tag}", K*(Pp + Pm) - 2*K*cF + Up, tol)
    check_num(f"N2 Lemma A (iii) K(Phi_+ - Phi_-) + V_- = 0 {tag}", K*(Pp - Pm) + Vm, tol)
    check_num(f"N2 T2 (1) 2M_- + J_w < 0 {tag}", 2*Mm + Jw, tol, positive=False)
    check_num(f"N2 T2 (2) M_+ + M_- + J_w < 0 {tag}", Mp + Mm + Jw, tol, positive=False)
    check_num(f"N2 T2 (3) < 0 {tag}", (2*Pp - cF) - d1/(2*d2*d3)*(2*Mp + Jw), tol, positive=False)
    lam = (1/d1 + 1/d2)/2
    check_num(f"N2 T1 lambda-bar (M_+ + M_-) - (Phi_+ + Phi_-) > 0 {tag}", lam*(Mp + Mm) - (Pp + Pm), tol, positive=True)
    for sa, (Mq, Pq) in ((+1, (Mp, Pp)), (-1, (Mm, Pm))):
        aa = mpf(a)*sa
        al = mp.cosh(2*mpf(v)) - mp.cosh(2*aa)
        x = 2*mp.exp(2*mpf(v))*mp.sinh(aa + mpf(v))**2
        Sd = mp.sqrt(2/al)*mp.atan(mp.sqrt(x/al))
        check_num(f"N2 closed form M_d, sign {sa:+d} {tag}", Mq - (mp.sqrt(2*d1)*Sd - mp.asinh(mp.exp(-2*aa))), tol)
        check_num(f"N2 closed form Phi_d, sign {sa:+d} {tag}", Pq - (Sd - mp.exp(aa))/mp.sqrt(2*d1), tol)

print("\nALL CHECKS PASS" if ok else "\nSOME CHECK FAILED")
sys.exit(0 if ok else 1)
