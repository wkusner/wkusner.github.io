"""Exact checks for N.int (the Lenard fields keep the edge condition) and N.fin (finite type).
Everything is an identity in the differential ring of phi (jets phi, phi', phi'', ...), ' = d/d theta on an
upper edge, where T = R0 - i phi' (Lemma 0) and u = -T.  lambda is a real formal parameter.
"""
import sympy as sp, sys
ok = True
def chk(name, cond):
    global ok
    ok &= bool(cond); print(f"{name:6s} [exact] {'PASS' if cond else 'FAIL'}")

I = sp.I
NJ = 14
ph = sp.symbols("phi0:%d" % NJ, real=True)          # phi and its theta-derivatives
lam = sp.symbols("lambda", real=True)
def d(e, extra=()):
    """total theta-derivative; extra = list of (symbol, derivative) for further jet variables"""
    r = sum(sp.diff(e, ph[j])*ph[j+1] for j in range(NJ-1))
    for s, ds in extra: r += sp.diff(e, s)*ds
    return r
phi = ph[0]
l1 = ph[1]/phi; l2 = d(l1)
R0 = (phi**2 + phi**-2 - 2*l2 - l1**2)/4
u = -R0 + I*ph[1]                                   # u = -T, T = R0 - i phi'
ub = -R0 - I*ph[1]                                  # conjugate potential

# (I1) the Darboux map: f~ = a f' + b f, a = -i phi, b = i phi'/2 - phi^2/2 - lambda
f0, f1 = sp.symbols("f0 f1")                        # f, f'; f'' = (u - lambda) f
ex_f = [(f0, f1), (f1, (u - lam)*f0)]
a_, b_ = -I*phi, I*ph[1]/2 - phi**2/2 - lam
ft = a_*f1 + b_*f0
chk("I1", sp.simplify(d(d(ft, ex_f), ex_f) - (ub - lam)*ft) == 0)

# (I2) on products: D_lambda and the intertwining with K_lambda
G0, G1, G2 = sp.symbols("G0 G1 G2")                 # G, G', G''; G''' = 4(u - lam)G' + 2u'G
G3 = 4*(u - lam)*G1 + 2*d(u)*G0
ex_G = [(G0, G1), (G1, G2), (G2, G3)]
def Dlam(G, ex): return -phi**2/2*d(d(G, ex), ex) + a_*b_*d(G, ex) + (b_**2 + phi**2*(u - lam))*G
g_, g1_ = sp.symbols("g0 g1")                        # second solution
ex_fg = ex_f + [(g_, g1_), (g1_, (u - lam)*g_)]
prod = (a_*f1 + b_*f0)*(a_*g1_ + b_*g_)
chk("I2a", sp.simplify(Dlam(f0*g_, ex_fg) - prod) == 0)
DG = Dlam(G0, ex_G)
def Kbar(F, ex):
    F1 = d(F, ex); F2 = d(F1, ex); F3 = d(F2, ex)
    return F3 - 4*(ub - lam)*F1 - 2*d(ub)*F
chk("I2b", sp.simplify(Kbar(DG, ex_G)) == 0)
const = {ph[j]: 0 for j in range(1, NJ)}
chk("I2c", sp.simplify(Dlam(sp.Integer(1), []).subs(const) - (lam**2 - sp.Rational(1, 4))) == 0)

# I2d: the operator identity Kbar_lam D_lam = M_lam K_lam, for free jets of G (no reduction)
H0, H1, H2, H3, H4, H5 = sp.symbols("H0:6")
ex_H = [(H0, H1), (H1, H2), (H2, H3), (H3, H4), (H4, H5)]
KH = H3 - 4*(u - lam)*H1 - 2*d(u)*H0
m2 = -phi**2/2
m1 = I*lam*phi + I*phi**3/2 - sp.Rational(5, 2)*phi*ph[1]
m0 = lam**2 + 2*I*lam*ph[1] + I*phi**2*ph[1] - phi*ph[2] - 2*ph[1]**2 - sp.Rational(1, 4)
lhs = Kbar(Dlam(H0, ex_H), ex_H)
rhs = m2*d(d(KH, ex_H), ex_H) + m1*d(KH, ex_H) + m0*KH
chk("I2d", sp.simplify(sp.expand(lhs - rhs)) == 0)
# edge formula: psi_t - phi psi = Re(L h), L = d^2 - (l' + 2 i phi) d + phi^-2 - phi^2 - l''
def Lop(h, ex): return d(d(h, ex), ex) - (l1 + 2*I*phi)*d(h, ex) + (phi**-2 - phi**2 - l2)*h
# (I3)
P0, P1, P2, P3 = sp.symbols("P0:4", real=True)      # G_1 = Re G and derivatives
Q0, Q1, Q2, Q3 = sp.symbols("Q0:4", real=True)      # G_2 = Im G and derivatives
ex_PQ = [(P0, P1), (P1, P2), (P2, P3), (Q0, Q1), (Q1, Q2), (Q2, Q3)]
G = P0 + I*Q0
gam = P1 - l1*P0 + phi*Q0 + 2*lam*Q0/phi
calE = -2*(Dlam(G, ex_PQ) - (lam**2 - sp.Rational(1, 4))*(P0 - I*Q0))/phi**2
chk("I3a", sp.simplify(sp.re(sp.expand(calE)) - d(gam, ex_PQ)) == 0)
chk("I3b", sp.simplify(sp.im(sp.expand(Lop(G, ex_PQ))) - (2*lam/phi - phi)*gam - sp.im(sp.expand(calE))) == 0)

# Lenard gradients from b[g] = lambda/4, g = sum g_k (-4 lambda)^-k, g_0 = 1/2
def lenard(uu, n):
    g = [sp.Rational(1, 2)]
    for k in range(n):
        # coefficient of lambda^{-k} in  lambda g^2 + g g''/2 - g'^2/4 - u g^2  must vanish
        s = sum(g[i]*g[k+1-i] for i in range(1, k+1))*sp.Integer(-4)**-(k+1)
        low = sum((g[i]*d(d(g[j]))/2 - d(g[i])*d(g[j])/4 - uu*g[i]*g[j])*sp.Integer(-4)**-(i+j)
                  for i in range(k+1) for j in range(k+1) if i + j == k)
        g.append(sp.expand(-(s + low)*sp.Integer(-4)**(k+1)))     # 2 g_0 g_{k+1} = g_{k+1}
    return g
U = sp.Function  # placeholder to keep names apart
g = lenard(u, 4)
chk("L1", sp.simplify(g[1] + u) == 0 and sp.simplify(g[2] - (3*u**2 - d(d(u)))) == 0)
K0 = lambda F: d(d(d(F))) - 4*u*d(F) - 2*d(u)*F
chk("L2", all(sp.simplify(d(g[k+1]) - K0(g[k])) == 0 for k in range(4)))
# b[F]' = F K_lambda[F]/2 for arbitrary F
F0, F1, F2, F3 = sp.symbols("F0:4")
ex_F = [(F0, F1), (F1, F2), (F2, F3)]
bF = F0*F2/2 - F1**2/4 - (u - lam)*F0**2
chk("L3", sp.simplify(d(bF, ex_F) - F0*(F3 - 4*(u - lam)*F1 - 2*d(u)*F0)/2) == 0)
# Theorem (integrable edge), directly for k <= 3: Im(L g_k) = 0
res = [sp.simplify(sp.im(sp.expand(Lop(g[k], [])))) for k in range(4)]
chk("T3", all(r == 0 for r in res))
# negative control: the same with a wrong edge potential (R0 replaced by R0 + phi) fails at k = 1
gw = lenard(u - phi, 1)
chk("T3neg", sp.simplify(sp.im(sp.expand(Lop(gw[1], [])))) != 0)
# D_lambda[g] = (lambda^2 - 1/4) conj(g), coefficients of lambda^2 ... lambda^-1
gb = lenard(ub, 4)
ser  = sum(g[k]*(-4*lam)**-k for k in range(5))
serb = sum(gb[k]*(-4*lam)**-k for k in range(5))
diff = sp.expand(Dlam(ser, []) - (lam**2 - sp.Rational(1, 4))*serb)
cf = [sp.simplify(diff.coeff(lam, j)) for j in (2, 1, 0, -1, -2)]
chk("T3ser", all(c == 0 for c in cf))
# K1: psi_h = 0 implies h_zzz = 4 T h_z + 2 T_z h  (derivatives in zeta; w_j = d_zeta^j omega, e = exp(-2 omega))
w1, w2, w3, e, h0, h1, h2, h3, hb = sp.symbols("w1 w2 w3 e h0 h1 h2 h3 hb")
rel = 2*h1*w1 + 2*h0*w2 - h2 + hb*e/2                       # d_zeta E + conj(d_zetabar E) = 0
drel = 2*h2*w1 + 4*h1*w2 + 2*h0*w3 - h3 + hb*(-2*w1*e)/2    # d_zeta of it (hb antiholomorphic, d e = -2 w1 e)
h3sol = sp.solve(drel.subs(hb, sp.solve(rel, hb)[0]), h3)[0]
Tz, Tzz = w2 + w1**2, w3 + 2*w1*w2
chk("K1", sp.simplify(h3sol - (4*Tz*h1 + 2*Tzz*h0)) == 0)
print("ALL PASS" if ok else "SOME FAIL"); sys.exit(0 if ok else 1)
