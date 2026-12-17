"""Exact checks (sympy) for case II (T* > r1) in the uniformised chart.  T* - r_j = d_j = cosh 2 xi_j, xi = (a, b, c),
u_j = e^{2 xi_j} > 0.  e^a = e, e^b = s, e^c = r.  Roots of the cubic in z = T - T*:  e_j = -d_j."""
import sympy as sp
PASS = []
def check(name, expr):
    v = sp.simplify(expr); assert v == 0, (name, v); PASS.append(name); print("ok ", name)
e, s, r = sp.symbols('e s r', positive=True)
ch = lambda v: (v + 1/v)/2
sh = lambda v: (v - 1/v)/2
d1, d2, d3 = ch(e**2), ch(s**2), ch(r**2)
al, be = d2 - d1, d3 - d1                      # r1 - r2, r1 - r3
k2 = 2*d1*d2*d3
phi = [e*s*r, e/(s*r), s/(e*r), r/(e*s)]       # phi_inf, phi_1, phi_2, phi_3
N = 2*phi[0]
x = (phi[0] - phi[2])*(phi[0] - phi[3])/2      # tau - r1  (Theorem U)
W = (phi[0] - phi[1])*(phi[0] - phi[2])*(phi[0] - phi[3])/2
check("H1 x = 2 e^{b+c} sinh(a+c) sinh(a+b)", x - 2*s*r*sh(e*r)*sh(e*s))
check("H2 x + alpha = tau - r2 = 2 e^{a+c} sinh(b+c) sinh(a+b)", x + al - 2*e*r*sh(s*r)*sh(e*s))
check("H3 x + beta = tau - r3 = 2 e^{a+b} sinh(b+c) sinh(a+c)", x + be - 2*e*s*sh(s*r)*sh(e*r))
check("H4 W = 4 e^{a+b+c} sinh(a+b) sinh(a+c) sinh(b+c), W^2 = 2x(x+alpha)(x+beta)", (W - 4*e*s*r*sh(e*s)*sh(e*r)*sh(s*r))**2 + (W**2 - 2*x*(x + al)*(x + be))**2)
check("H5 theta_j = phi_inf phi_j + phi_k phi_l = 2 d_j", (phi[0]*phi[1] + phi[2]*phi[3] - 2*d1)**2 + (phi[0]*phi[2] + phi[1]*phi[3] - 2*d2)**2 + (phi[0]*phi[3] + phi[1]*phi[2] - 2*d3)**2)
zS = x - d1                                    # tau - T*
check("H6 tau - T* = (phi_inf/2)(phi_inf - phi_1 - phi_2 - phi_3)", zS - phi[0]*(phi[0] - phi[1] - phi[2] - phi[3])/2)
c1 = 2*zS/N; c2 = zS*N/2 - W                   # c1 = -K * 2 Pi/N,  c2 = K M/N  (M = f1^2 - f2^2)
check("H7 c1^2 + c2^2 = K^2  (identity I1 at the edge)", c1**2 + c2**2 - k2)
check("H8 c1 = (phi_inf - phi_1 - phi_2 - phi_3)/2,  c2 = (1/phi_inf - 1/phi_1 - 1/phi_2 - 1/phi_3)/2", (c1 - (phi[0] - phi[1] - phi[2] - phi[3])/2)**2 + (c2 - (1/phi[0] - 1/phi[1] - 1/phi[2] - 1/phi[3])/2)**2)
D = {'a': lambda f: e*sp.diff(f, e), 'b': lambda f: s*sp.diff(f, s), 'c': lambda f: r*sp.diff(f, r)}
ROOT = {'a': -d1, 'b': -d2, 'c': -d3}
RJ = {'a': al*be, 'b': -al*(be - al), 'c': be*(be - al)}
SH = {'a': sh(e**2), 'b': sh(s**2), 'c': sh(r**2)}
Y = {'a': phi[1]*x, 'b': phi[2]*(x + al), 'c': phi[3]*(x + be)}        # Y_j = phi_j (tau - r_j)
cM = {}
for j in 'abc':
    d, ej, Rj = D[j], ROOT[j], RJ[j]; ejd = d(ej)
    check("G3.%s kappa_j/kappa = e_j'/(2 e_j)" % j, d(k2)/(2*k2) - ejd/(2*ej))
    aP = d(c1) - ejd/(2*ej)*c1 - zS*d(zS)/W + ejd*ej/(2*Rj)*W/(zS - ej)
    bP = ejd/(2*ej) - ejd*ej/(2*Rj)
    aM = (c1*d(c2) - c2*d(c1))/(c1*k2) - d(zS)/(zS*W) + ejd/(2*ej*Rj)*W/(zS - ej)
    bM = -ejd/(2*ej*Rj)
    check("G3.%s Phi: algebraic part = -(coefficient) Y_j/sinh" % j, aP*SH[j] + bP*Y[j])
    check("G3.%s M:   algebraic part = -(coefficient) Y_j/sinh" % j, aM*SH[j] + bM*Y[j])
    cM[j] = bM/SH[j]
    lam = 1/ej - (1/ROOT['a'] + 1/ROOT['b'] + 1/ROOT['c'])/2
    check("G4.%s Phi_j = Lambda_j M_j, Lambda_j = 1/e_j - (1/2) sum 1/e_i" % j, bP/SH[j]/k2 - lam*cM[j])
check("G4 M_a = -K X_a/(d1 alpha beta)", cM['a'] + 1/(d1*al*be))
check("G4 M_b = +K X_b/(d2 alpha (beta-alpha))", cM['b'] - 1/(d2*al*(be - al)))
check("G4 M_c = -K X_c/(d3 beta (beta-alpha))", cM['c'] + 1/(d3*be*(be - al)))
# bounds
check("G5 W/(x+beta) = 2 e^c sinh(a+b); W/(x+alpha) = 2 e^b sinh(a+c); W = 2 e^a sinh(b+c) x", (W/(x + be) - 2*r*sh(e*s))**2 + (W/(x + al) - 2*s*sh(e*r))**2 + (W - 2*e*sh(s*r)*x)**2)
check("G5.b sinh 2b * W/(x+beta) - Y_b = sinh(a+b)(e^{-c} - e^{c-2b})", SH['b']*W/(x + be) - Y['b'] - sh(e*s)*(1/r - r/s**2))
check("G5.c sinh 2c * W/(x+alpha) - Y_c = sinh(a+c)(e^{-b} - e^{b-2c})", SH['c']*W/(x + al) - Y['c'] - sh(e*r)*(1/s - s/r**2))
check("G5.a sinh 2a * 2x^2/W - Y_a = (x/(2 e^a sinh(b+c)))(e^{2a-2b-2c} - e^{-2a})", SH['a']*2*x**2/W - Y['a'] - x/(2*e*sh(s*r))*(e**2/(s*r)**2 - e**-2))
# edge at t = 0 (T' = 0): E(0) = (alpha beta/d1) N(0) for every Bloch pair
d1_, d2_, d3_, a_ = sp.symbols('d1 d2 d3 a', positive=True)
K_ = sp.sqrt(2*d1_*d2_*d3_); r1_ = (d2_ + d3_ - d1_)/2
f1, f2, f1p, f2p = a_, d1_/(K_*a_), -a_*K_/(2*d1_), 1/(2*a_)
check("Z0 Wronskian 1, Pi(0) = d1/K, E(0) = (alpha beta/d1) N(0)", (f1*f2p - f1p*f2 - 1)**2 + (2*(f1p**2 + f2p**2) - 2*r1_*(f1**2 + f2**2) - (d2_ - d1_)*(d3_ - d1_)/d1_*(f1**2 + f2**2))**2)
# far limit c -> infinity: M_inf(a, b) = 0  iff  cosh(b - a)^2 = cosh(a + b) + 1
P_, Q_ = sp.symbols('P Q', positive=True)       # P = cosh(a+b), Q = cosh(a-b);  d1 + d2 = 2PQ,  d1 d2 = P^2 + Q^2 - 1
check("F1 Q^2 (2PQ)^2 - 4 (P^2+Q^2-1)^2 = 4 (P^2 - 1)(Q^2 - P - 1)(Q^2 + P - 1)  [tanh of both sides of M_inf = 0]",
      sp.expand(Q_**2*(2*P_*Q_)**2 - 4*(P_**2 + Q_**2 - 1)**2 - 4*(P_**2 - 1)*(Q_**2 - P_ - 1)*(Q_**2 + P_ - 1)))
print("\nall %d checks pass" % len(PASS))
