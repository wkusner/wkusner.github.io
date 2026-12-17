"""Exact checks (sympy) for sections 11-14 of the working note of Step 4: the gradient theorem, the elementary bounds,
the face limits, the algebra of the two mixed-type arguments, and Lemmas H and Z0 of section 16. Run:  python verify_gradient.py   (about 5 s).

Notation. z = T - T*, roots e = (delta, p, -q), w^2 = 2 prod (z - e_j), R_j = prod_{k != j} (e_j - e_k).
Chart: e^A = e, e^B = s, e^C = r, so every chart quantity is a rational function of (e, s, r).
"""
import sympy as sp

PASS = []
def check(name, expr):
    v = sp.simplify(expr)
    assert v == 0, (name, v)
    PASS.append(name); print("ok ", name)

# ---------------------------------------------------------------- G1, G2: reduction identities, generic roots
z, e1, e2, e3 = sp.symbols('z e1 e2 e3')
w2 = 2*(z - e1)*(z - e2)*(z - e3)
for j, (ej, ek, el) in enumerate([(e1, e2, e3), (e2, e1, e3), (e3, e1, e2)], 1):
    Rj = (ej - ek)*(ej - el)
    # G1: w d/dz [w/(z - e_j)] = (z - e_j) - R_j/(z - e_j)
    lhs = sp.diff(w2, z)/(2*(z - ej)) - w2/(z - ej)**2
    check("G1.%d  d/dz[w/(z-e_j)] = ((z-e_j) - R_j/(z-e_j))/w" % j, lhs - ((z - ej) - Rj/(z - ej)))
    # G2: z-derivatives of the two parameter-derivative formulas (all terms are (rational)/w; multiply by w):
    #   d/de_j int z dz/w      = t/2 + (e_j/(2R_j)) (E_j - w/(z-e_j)),          E_j = int (z-e_j) dz/w
    #   d/de_j int dz/(z w)    = (1/(2e_j)) [ (1/R_j)(E_j - w/(z-e_j)) - I_{-1} ]
    dw = lhs                                                   # = w * d/dz[w/(z-e_j)]
    check("G2.%da d/de_j of I_1" % j, z/(2*(z - ej)) - (sp.Rational(1, 2) + ej/(2*Rj)*((z - ej) - dw)))
    check("G2.%db d/de_j of I_-1" % j, 1/(2*z*(z - ej)) - (1/(2*ej))*((1/Rj)*((z - ej) - dw) - 1/z))

# ---------------------------------------------------------------- chart
e, s, r = sp.symbols('e s r', positive=True)
ch = lambda v: (v + 1/v)/2
sh = lambda v: (v - 1/v)/2
de, p, q = ch(e**2), ch(s**2), ch(r**2)
al, be = de - p, de + q
k2 = 2*de*p*q                                                  # kappa^2
x = 2*s*r*ch(e*r)*sh(e*s)                                      # T(S) - r1
W = 4*e*s*r*ch(e*r)*sh(e*s)*ch(s*r)                            # T'(S)
c1 = e*ch(s*r) + sh(s/r)/e; c2 = ch(s*r)/e - e*sh(s/r)
zS = x + de
D = {'A': lambda f: e*sp.diff(f, e), 'B': lambda f: s*sp.diff(f, s), 'C': lambda f: r*sp.diff(f, r)}
ROOT = {'A': de, 'B': p, 'C': -q}
RJ = {'A': al*be, 'B': -al*(p + q), 'C': be*(p + q)}
SH = {'A': sh(e**2), 'B': sh(s**2), 'C': sh(r**2)}
Y = {'A': 2*e*sh(e*s)*ch(e*r), 'B': 2*s*sh(e*s)*ch(s*r), 'C': 2*r*ch(e*r)*ch(s*r)}
check("G3.0a W^2 = 2x(x+alpha)(x+beta)", W**2 - 2*x*(x + al)*(x + be))
check("G3.0b c1^2 + c2^2 = kappa^2", c1**2 + c2**2 - k2)
check("G3.0d R_j = prod (e_j - e_k)", (RJ['A'] - (de - p)*(de + q))**2 + (RJ['B'] - (p - de)*(p + q))**2 + (RJ['C'] - (-q - de)*(-q - p))**2)
check("G3.0c Y_A = e^{A-B-C} x, Y_B = e^{B-A-C}(x+alpha), Y_C = e^{C-A-B}(x+beta)",
      (Y['A'] - e/(s*r)*x)**2 + (Y['B'] - s/(e*r)*(x + al))**2 + (Y['C'] - r/(e*s)*(x + be))**2)

# G3: total derivatives.  Phi = (c1 - I1)/kappa,  M = asinh(c2/c1) - kappa I_{-1},  I1 = E_j + e_j t.
#   kappa * dPhi/dj = [d c1 - (kappa_j/kappa) c1 - zS_j zS/W + e_j' e_j W/(2 R_j (zS-e_j))] + [kappa_j/kappa - e_j' e_j/(2R_j)] E_j
#   (1/kappa) dM/dj = [(c1 d c2 - c2 d c1)/(c1 kappa^2) - zS_j/(zS W) + e_j' W/(2 e_j R_j (zS-e_j))] - [e_j'/(2 e_j R_j)] E_j
# with kappa_j/kappa = e_j'/(2 e_j); the terms in t and in I_{-1} cancel (G2).  Claim: both are (coefficient) * X_j,
# X_j = sinh(2 j) E_j - Y_j.
cPhi, cM = {}, {}
for j in 'ABC':
    d, ej, Rj = D[j], ROOT[j], RJ[j]; ejd = d(ej)
    check("G3.%s kappa_j/kappa = e_j'/(2 e_j)" % j, d(k2)/(2*k2) - ejd/(2*ej))
    aP = d(c1) - ejd/(2*ej)*c1 - zS*d(zS)/W + ejd*ej/(2*Rj)*W/(zS - ej)
    bP = ejd/(2*ej) - ejd*ej/(2*Rj)
    aM = (c1*d(c2) - c2*d(c1))/(c1*k2) - d(zS)/(zS*W) + ejd/(2*ej*Rj)*W/(zS - ej)
    bM = -ejd/(2*ej*Rj)
    check("G3.%s Phi: algebraic part = -(coefficient) Y_j / sinh" % j, aP*SH[j] + bP*Y[j])
    check("G3.%s M:   algebraic part = -(coefficient) Y_j / sinh" % j, aM*SH[j] + bM*Y[j])
    cPhi[j] = bP/SH[j]            # kappa * Phi_j = cPhi * X_j
    cM[j] = bM/SH[j]              # M_j / kappa   = cM * X_j
check("G4.A M_A = -kappa X_A/(delta alpha beta)", cM['A'] + 1/(de*al*be))
check("G4.B M_B = +kappa X_B/(p alpha (p+q))", cM['B'] - 1/(p*al*(p + q)))
check("G4.C M_C = -kappa X_C/(q beta (p+q))", cM['C'] + 1/(q*be*(p + q)))
LAM = {'A': (1/de - 1/p + 1/q)/2, 'B': (-1/de + 1/p + 1/q)/2, 'C': -(1/de + 1/p + 1/q)/2}
for j in 'ABC':
    check("G4.%s Phi_j = Lambda_j M_j" % j, cPhi[j]/k2 - LAM[j]*cM[j])
check("G4.d Lambda_B - Lambda_A = 1/p - 1/delta", LAM['B'] - LAM['A'] - (1/p - 1/de))

# ---------------------------------------------------------------- G5: the elementary bounds
check("G5.1 W = 2 e^A cosh(B+C) x", W - 2*e*ch(s*r)*x)
check("G5.2 W/(x+beta) = 2 e^C sinh(A+B)", W/(x + be) - 2*r*sh(e*s))
check("G5.3 W/(x+alpha) = 2 e^B cosh(A+C)", W/(x + al) - 2*s*ch(e*r))
check("G5.4 bound for X_B (B>0): sinh2B * W/(x+beta) - Y_B = -sinh(A+B)(e^{C-2B} + e^{-C})",
      SH['B']*W/(x + be) - Y['B'] + sh(e*s)*(r/s**2 + 1/r))
check("G5.5 bound for X_A: sinh2A * 2x^2/W - Y_A = -(x/(2 e^A cosh(B+C)))(e^{-2A} + e^{2A-2B-2C})",
      SH['A']*2*x**2/W - Y['A'] + x/(2*e*ch(s*r))*(e**-2 + e**2/(s*r)**2))
check("G5.6 alpha = 2 sinh(A+B) sinh(A-B), x/alpha = e^{B+C} cosh(A+C)/sinh(A-B)", (al - 2*sh(e*s)*sh(e/s))**2 + (x/al - s*r*ch(e*r)/sh(e/s))**2)
check("G5.7 Y_C - 2 cosh A cosh(B+C) = (e^{A+2C} - e^{A}) cosh(B+C)", Y['C'] - 2*ch(e)*ch(s*r) - (e*r**2 - e)*ch(s*r))
check("G5.8 2 cosh A cosh(B+C) - c1 = e^{-A}(cosh(B+C) - sinh(B-C))", 2*ch(e)*ch(s*r) - c1 - (ch(s*r) - sh(s/r))/e)

# ---------------------------------------------------------------- G6: the lower face B = -A (s = 1/e)
f = lambda expr: sp.simplify(expr.subs(s, 1/e))
check("G6.1 c1 = e^{-C} cosh 2A on the face", f(c1) - de/r)
check("G6.2 c2 = e^{+C} cosh 2A on the face", f(c2) - r*de)
check("G6.3 kappa^2 = 2 delta^2 q on the face", f(k2) - 2*de**2*q)
check("G6.4 lim x/alpha = (e^{2C} + e^{-2A})/(2 sinh 2A)", f(s*r*ch(e*r)/sh(e/s)) - (r**2 + e**-2)/(2*sh(e**2)))
y = sp.symbols('y', positive=True)       # y = e^{2C}:  2q = y + 1/y
check("G6.5 sqrt(2q) e^{-C} = sqrt(1 + y^-2)  (squares)", (y + 1/y)/y - (1 + y**-2))

# ---------------------------------------------------------------- G7: far-end limits and the mixed types
a, c = sp.symbols('a c', positive=True)  # a = sinh(C+b), c = sinh(C-b)
u, v = sp.symbols('u v', real=True)      # u = C + b, v = C - b
check("G7.1 pq = cosh(u-v) cosh(u+v) = 1 + sinh^2 u + sinh^2 v", sp.expand_trig(sp.cosh(u - v)*sp.cosh(u + v)).rewrite(sp.exp) - (1 + sp.sinh(u)**2 + sp.sinh(v)**2).rewrite(sp.exp))
check("G7.2 q - p = 2 sinh u sinh v", (sp.cosh(u + v) - sp.cosh(u - v) - 2*sp.sinh(u)*sp.sinh(v)).rewrite(sp.exp))
check("G7.3 2 sinh C cosh b = sinh u + sinh v", (2*sp.sinh((u + v)/2)*sp.cosh((u - v)/2) - sp.sinh(u) - sp.sinh(v)).rewrite(sp.exp))
R2 = 1 + a**2 + c**2
check("G7.4 tanh(asinh(a/sqrt(1+c^2)))^2 = a^2/(1+a^2+c^2)", (a**2/(1 + c**2))/(1 + a**2/(1 + c**2)) - a**2/R2)
B_, C_ = sp.symbols('B C', real=True)
Minf = lambda B, C: -sp.asinh(sp.sinh(B - C)/sp.cosh(B + C))
check("G7.5 M_inf(B, C) = 0 iff sinh(B - C) = 0; M_inf(C, C) = 0", Minf(C_, C_))
check("G7.6 Phi_inf(C, C) = -tanh 2C", (-sp.sinh(2*C_)/sp.sqrt(sp.cosh(2*C_)**2) + sp.tanh(2*C_)).rewrite(sp.exp))
check("G7.7 sinh(B-c) cosh(B-c) + sinh(B+c) cosh(B+c) = sinh 2B cosh 2c", (sp.sinh(B_ - C_)*sp.cosh(B_ - C_) + sp.sinh(B_ + C_)*sp.cosh(B_ + C_) - sp.sinh(2*B_)*sp.cosh(2*C_)).rewrite(sp.exp))

# ---------------------------------------------------------------- G8: the other real branch (Lemma H, section 16)
X_ = lambda e_, s_, r_: 2*s_*r_*ch(e_*r_)*sh(e_*s_)
W_ = lambda e_, s_, r_: 4*e_*s_*r_*ch(e_*r_)*sh(e_*s_)*ch(s_*r_)
x2 = X_(1/e, 1/s, r)                                           # candidate (-A, -B, C)
check("G8.1 (T2 - r3)(T1 - r3) = (r1 - r3)(r2 - r3): translation by the 2-torsion point over r3", (x + be)*(x2 + be) - be*(p + q))
check("G8.2 T2' = -(r1 - r3)(r2 - r3) T1'/(T1 - r3)^2", W_(1/e, 1/s, r) + be*(p + q)*W/(x + be)**2)
# G8.3: branch values at the candidate (-A,-B,C) are those of (A,B,C) with phi_inf <-> phi_3, phi_1 <-> phi_2
PHI = lambda e_, s_, r_: (e_*s_*r_, -e_/(s_*r_), -s_/(e_*r_), r_/(e_*s_))
f0, f1, f2, f3 = PHI(e, s, r); g0, g1, g2, g3 = PHI(1/e, 1/s, r)
check("G8.3 (phi_inf, phi_1, phi_2, phi_3)(-A,-B,C) = (phi_3, phi_2, phi_1, phi_inf)(A,B,C)", (g0 - f3)**2 + (g1 - f2)**2 + (g2 - f1)**2 + (g3 - f0)**2)
check("G8.4 T2 - r2 = x2 + alpha = -2 e^{-A+C} sinh(A+B) cosh(B-C) (< 0), T2 - r3 = x2 + beta = 2 e^{-A-B} cosh(A-C) cosh(B-C) (> 0)",
      (x2 + al + 2*(r/e)*sh(e*s)*ch(s/r))**2 + (x2 + be - 2/(e*s)*ch(e/r)*ch(s/r))**2)

# ---------------------------------------------------------------- G9: no edge at T' = 0 off the line of catenoids (Lemma Z0)
d_, p_, q_, a_ = sp.symbols('delta p q a', positive=True)
K_ = sp.sqrt(2*d_*p_*q_); r1_ = (d_ + q_ - p_)/2
f1, f2, f1p, f2p = a_, -d_/(K_*a_), a_*K_/(2*d_), 1/(2*a_)    # Bloch pair at t = 0, general scaling a
check("G9.1 Wronskian 1 and Pi(0) = -delta/K", (f1*f2p - f1p*f2 - 1)**2 + (f1*f2 + d_/K_)**2)
check("G9.2 log-derivatives K/(2 delta), -K/(2 delta)", (f1p/f1 - K_/(2*d_))**2 + (f2p/f2 + K_/(2*d_))**2)
check("G9.3 E(0) = 2(f1'^2 + f2'^2) - 2 r1 N(0) = -(alpha beta/delta) N(0)",
      2*(f1p**2 + f2p**2) - 2*r1_*(f1**2 + f2**2) + (d_ - p_)*(d_ + q_)/d_*(f1**2 + f2**2))

# ---------------------------------------------------------------- G10: the involution identity of C7
xx, dd, pp, qq = sp.symbols('x delta p q', positive=True)
w2 = 2*xx*(xx + dd - pp)*(xx + dd + qq); k2_ = 2*dd*pp*qq; ab = (dd - pp)*(dd + qq)
# with w' = (w^2)'/(2w):  w * d/dx log[(delta w + kappa x)/(delta w - kappa x)] = kappa delta (2 w^2 - x (w^2)')/(delta^2 w^2 - kappa^2 x^2)
check("G10 w d/dx log[(delta w + kappa x)/(delta w - kappa x)] = kappa (alpha beta - x^2)/((x + delta)(alpha beta + delta x))",
      dd*(2*w2 - xx*sp.diff(w2, xx))/(dd**2*w2 - k2_*xx**2) - (ab - xx**2)/((xx + dd)*(ab + dd*xx)))
print("\nall %d checks pass" % len(PASS))
