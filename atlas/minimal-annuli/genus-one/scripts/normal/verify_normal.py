"""Exact and computed checks for the nodes of Step 1 that are proved in the tree:
N.nf (normal form), N.inv (the potential), N.edge (edge criterion), N.bloch (Bloch pair),
N.floq (Floquet lemma), N.sol (the band on the wall r2 = r3 lies in the ball).
Exact checks are sympy identities; computed checks use mpmath at 30 digits and are labelled so.
"""
import sympy as sp, mpmath as mp, sys
ok = True
def chk(name, cond, kind="exact"):
    global ok
    ok &= bool(cond)
    print(f"{name:8s} [{kind}] {'PASS' if cond else 'FAIL'}")

I = sp.I
# ---------- N.nf: algebra of the Weierstrass data ----------
# f_j and f_j' at a point, with their conjugates as independent symbols
a, b, a1, b1, ac, bc, a1c, b1c = sp.symbols("a b a1 b1 ac bc a1c b1c")
Phi  = sp.Matrix([(b**2 - a**2)/2, I*(a**2 + b**2)/2, a*b])
Phic = sp.Matrix([(bc**2 - ac**2)/2, -I*(ac**2 + bc**2)/2, ac*bc])
dPhi = sp.Matrix([b*b1 - a*a1, I*(a*a1 + b*b1), a1*b + a*b1])
D = a*ac + b*bc
nu = sp.Matrix([a*bc + ac*b, -I*(a*bc - ac*b), a*ac - b*bc])/D      # (2 Re a b~, 2 Im a b~, |a|^2 - |b|^2)/D
Wr = a*b1 - a1*b
chk("NF1", sp.expand(Phi.dot(Phi)) == 0)
chk("NF2", sp.expand((Phi.T*Phic)[0] - D**2/2) == 0)
chk("NF3a", sp.simplify(Phi.dot(nu)) == 0 and sp.simplify(nu.dot(nu) - 1) == 0)
chk("NF3b", sp.simplify(dPhi.dot(nu) - Wr) == 0)
# orientation: X_t = Re Phi, X_theta = -Im Phi; X_t x X_theta = -(i/2) Phi x conj(Phi) = (D^2/4) nu
cross = -(I/2)*Phi.cross(Phic)
chk("NF4", sp.simplify(cross - (D**2/4)*nu) == sp.zeros(3, 1))
# Liouville: D D_{z zbar} - D_z D_zbar = |Wronskian|^2
Dz, Dzb, Dzzb = a1*ac + b1*bc, a*a1c + b*b1c, a1*a1c + b1*b1c
chk("NF5", sp.expand(D*Dzzb - Dz*Dzb - Wr*(ac*b1c - a1c*bc)) == 0)
# SU(2) acts by rotations: (a, b) -> (p a - conj(q) b, q a + conj(p) b), |p|^2 + |q|^2 = 1
p, q, pc, qc = sp.symbols("p q pc qc")
def PhiOf(x, y): return sp.Matrix([(y**2 - x**2)/2, I*(x**2 + y**2)/2, x*y])
A2 = PhiOf(p*a - qc*b, q*a + pc*b)
# solve A2 = R Phi for a constant matrix R: Phi's entries span the quadratic forms a^2, ab, b^2
R = sp.zeros(3, 3)
basis = [a**2, a*b, b**2]
M = sp.Matrix([[sp.Poly(Phi[i], a, b).coeff_monomial(m) for m in basis] for i in range(3)]).T   # columns: Phi_i in basis
for i in range(3):
    rhs = sp.Matrix([sp.Poly(sp.expand(A2[i]), a, b).coeff_monomial(m) for m in basis])
    R[i, :] = (M.inv()*rhs).T
def conj(e): return sp.expand(e).subs({p: pc, pc: p, q: qc, qc: q, I: -I}, simultaneous=True)
norm = {pc: (1 - q*qc)/p}
real = all(sp.simplify((R[i, j] - conj(R[i, j])).subs(norm)) == 0 for i in range(3) for j in range(3))
orth = sp.simplify((R.T*R - sp.eye(3)).subs(norm)) == sp.zeros(3, 3)
det1 = sp.simplify((R.det() - 1).subs(norm)) == 0
chk("NF6", real and orth and det1)

# ---------- N.inv ----------
T = sp.symbols("T")
a2, b2 = T*a, T*b                       # f'' = T f
Dzz = a2*ac + b2*bc
chk("INV1", sp.simplify(Dzz/D - T) == 0)
om_z, om_zz = Dz/D, Dzz/D - Dz**2/D**2
chk("INV2", sp.simplify(om_zz + om_z**2 - Dzz/D) == 0)

# ---------- N.bloch ----------
Tv, W, Ts, K, b_, e_ = sp.symbols("T W Tstar K b e")
Q = lambda x: 2*x**3 - 2*Ts*x**2 + 2*b_*x + e_
T2 = sp.diff(Q(Tv), Tv)/2                                  # T'' = Q'(T)/2
for sgn, name in ((1, "BL1+"), (-1, "BL1-")):
    L = (W + sgn*K)/(2*(Tv - Ts))
    Lp = (T2*(Tv - Ts) - (W + sgn*K)*W)/(2*(Tv - Ts)**2)   # d/dzeta along a solution
    num = sp.together(Lp + L**2 - Tv).as_numer_denom()[0]
    num = sp.expand(num)
    num = sp.expand(num.subs(W**2, Q(Tv)).subs(K**2, Q(Ts)))
    # reduce remaining powers of W and K
    num = sp.rem(sp.rem(num, W**2 - Q(Tv), W), K**2 - Q(Ts), K)
    chk(name, sp.expand(num) == 0)
Lp_, Lm_ = (W + K)/(2*(Tv - Ts)), (W - K)/(2*(Tv - Ts))
chk("BL2", sp.simplify(Lp_ + Lm_ - W/(Tv - Ts)) == 0 and sp.simplify((-(Tv - Ts)/K)*(Lm_ - Lp_) - 1) == 0)

# ---------- I.Uc: (I1) for the data of an edge, from (E1), (E2) ----------
tau, N_ = sp.symbols("tau N")
E1 = N_**4 - 16*tau*N_**2 + 16*W*N_ + 16
E2 = W*N_**2 - 2*(sp.diff(Q(Tv), Tv)/2).subs(Tv, tau)*N_ + 4*(tau - Ts)*W
KM = (tau - Ts)*N_**2/2 - W*N_
lhs = Q(Ts)*N_**2 - KM**2 - 4*(tau - Ts)**2
rhs = -(tau - Ts)**2*E1/4 + N_*(tau - Ts)*E2
chk("UC1", sp.expand(sp.rem(sp.expand(lhs - rhs), W**2 - Q(tau), W)) == 0)

# ---------- I.dict: the Weierstrass data of [FHM23] in the normal form ----------
# phi'^2 = qhat(phi) = -(phi - x1)(phi - x2)(phi - x3), g'/g = 1/phi, f1^2 = phi/g, f2^2 = phi*g
ph_, dph, x1, x2, x3 = sp.symbols("phi dphi x1 x2 x3")
qh = lambda y: -(y - x1)*(y - x2)*(y - x3)
d2ph = sp.diff(qh(ph_), ph_)/2
Lf = (dph + 1)/(2*ph_)                                     # f2'/f2
dLf = (d2ph*ph_ - (dph + 1)*dph)/(2*ph_**2)
Tf = sp.rem(sp.expand(sp.together(dLf + Lf**2).as_numer_denom()[0]), dph**2 - qh(ph_), dph) / sp.together(dLf + Lf**2).as_numer_denom()[1]
dlt = x1 + x2 + x3
chk("FH1", sp.simplify(Tf - (dlt/4 - ph_/2) - (1 - x1*x2*x3)/(4*ph_**2)) == 0)      # T = delta/4 - phi/2 iff x1 x2 x3 = 1
Tn = dlt/4 - ph_/2
rj = [dlt/4 - x/2 for x in (x1, x2, x3)]
chk("FH2", sp.expand(qh(ph_)/4 - 2*sp.prod([Tn - r for r in rj])) == 0)             # T'^2 = Q(T), roots delta/4 - x_j/2
chk("FH3", sp.expand(2*sp.prod([dlt/4 - r for r in rj]) - x1*x2*x3/4) == 0 and sp.simplify(sum(rj) - dlt/4) == 0)   # K^2 = 1/4, T* = delta/4

# ---------- the wall r2 = r3: explicit pair (used by N.sol) ----------
z, mu, ka = sp.symbols("zeta mu kappa", positive=True)
rho, gam = mu**2, 2*ka**2
Tw = rho + gam/sp.cos(ka*z)**2
Kw = 4*mu*(mu**2 + ka**2)
f1 = sp.sqrt(2/Kw)*(mu - ka*sp.tan(ka*z))*sp.exp(-mu*z)
f2 = sp.sqrt(2/Kw)*(mu + ka*sp.tan(ka*z))*sp.exp(mu*z)
chk("SOL1", sp.simplify(sp.diff(f1, z, 2) - Tw*f1) == 0 and sp.simplify(sp.diff(f2, z, 2) - Tw*f2) == 0)
chk("SOL2", sp.simplify(f1*sp.diff(f2, z) - sp.diff(f1, z)*f2 - 1) == 0)
Qw = lambda x: 2*(x - rho - gam)*(x - rho)**2
chk("SOL3", sp.simplify(sp.diff(Tw, z)**2 - Qw(Tw)) == 0 and sp.simplify(Kw**2 - Qw(3*rho + gam)) == 0
    and sp.simplify(f1*f2 + (Tw - 3*rho - gam)/Kw) == 0)
# the limit pair: |mu -+ i kappa|^2 * 2/K = 1/(2 mu)
chk("SOL4", sp.simplify((mu**2 + ka**2)*2/Kw - 1/(2*mu)) == 0)

# ---------- computed checks ----------
mp.mp.dps = 30
def monodromy(r1, r2, r3):
    """Hill equation g'' = -T1(i theta) g over one period P; returns (trace, P, rot, sign)."""
    Ts_ = r1 + r2 + r3
    Qn = lambda x: 2*(x - r1)*(x - r2)*(x - r3)
    Kn = mp.sqrt(Qn(Ts_))
    P = 2*mp.quad(lambda x: 1/mp.sqrt(-Qn(x)), mp.linspace(r2, r1, 5))
    rot = Kn/mp.pi*mp.quad(lambda x: 1/(abs(Ts_ - x)*mp.sqrt(-Qn(x))), mp.linspace(r2, r1, 5))
    # y(theta) = T1(i theta): y'' = -Q'(y)/2, y(0) = r1, y'(0) = 0
    dQ = lambda x: 2*((x - r2)*(x - r3) + (x - r1)*(x - r3) + (x - r1)*(x - r2))
    F = lambda th, Y: [Y[1], -dQ(Y[0])/2, Y[3], -Y[0]*Y[2], Y[5], -Y[0]*Y[4]]
    sol = mp.odefun(F, 0, [r1, 0, 1, 0, 0, 1])
    Y = sol(P)
    # signed multiplier of f1 (logarithmic derivative L+ = (T' + K)/(2(T - T*)), = K/(2(r1 - T*)) at 0):
    # g(theta) = f1(i theta) has g'' = -y g, g(0) = 1, g'(0) = i L+(0), so g(P) = u(P) + i L+(0) v(P)
    m1 = Y[2] + 1j*Kn/(2*(r1 - Ts_))*Y[4]
    s0 = mp.sign(Ts_ - r1)
    return Y[2] + Y[5], P, rot, abs(Y[0] - r1) + abs(Y[1]), abs(m1 - mp.exp(-1j*s0*mp.pi*rot)), abs(m1 - mp.exp(1j*s0*mp.pi*rot))
for nm, roots in (("FL1", (mp.mpf(3), mp.mpf(-1), mp.mpf(-4))),           # pattern I: r3 < T* < r2
                  ("FL2", (mp.mpf("0.9"), mp.mpf("0.3"), mp.mpf("0.2")))): # pattern II: T* > r1
    tr, P, rot, per, sgn, wrong = monodromy(*roots)
    chk(nm, abs(tr - 2*mp.cos(mp.pi*rot)) < mp.mpf(10)**-12 and per < mp.mpf(10)**-12, "computed")
    # the sign s0 and the sense: m1 = exp(-i s0 pi rot); the control with the other sign must fail
    chk(nm + "s", sgn < mp.mpf(10)**-12 and wrong > mp.mpf("0.1"), "computed")

# catenoid: the line 4 mu^2 sinh s = cosh^2 s, s = 2 mu t, is an upper edge, centre X - e1 constant
mu_ = mp.mpf("0.8"); s = mp.findroot(lambda s: 4*mu_**2*mp.sinh(s) - mp.cosh(s)**2, 0.5); S = s/(2*mu_)
def Xcat(t, th):
    zc = mp.mpc(t, th)
    g1 = lambda w: mp.exp(-mu_*w)/mp.sqrt(2*mu_); g2 = lambda w: mp.exp(mu_*w)/mp.sqrt(2*mu_)
    # closed form of X = Re int Phi
    i1 = -mp.exp(-2*mu_*zc)/(4*mu_**2); i2 = mp.exp(2*mu_*zc)/(4*mu_**2)       # int f1^2, int f2^2
    X = mp.matrix([mp.re((i2 - i1)/2), mp.re(1j*(i1 + i2)/2), mp.re(zc/(2*mu_))])
    Phi_ = mp.matrix([(g2(zc)**2 - g1(zc)**2)/2, 1j*(g1(zc)**2 + g2(zc)**2)/2, g1(zc)*g2(zc)])
    Xt = mp.matrix([mp.re(v) for v in Phi_]); e1 = Xt/mp.norm(Xt)
    return X, e1
cs = [Xcat(S, th)[0] - Xcat(S, th)[1] for th in (0, 0.7, 1.9, 3.3)]
chk("ED1", max(mp.norm(c - cs[0]) for c in cs) < mp.mpf(10)**-25, "computed")

# wall: uniform convergence of the pair to the rotated catenoid pair as theta -> infinity
mu_, ka_ = mp.mpf("0.7"), mp.mpf("0.9"); Kn = 4*mu_*(mu_**2 + ka_**2)
def f1n(w): return mp.sqrt(2/Kn)*(mu_ - ka_*mp.tan(ka_*w))*mp.exp(-mu_*w)
errs = []
for th in (5, 10, 15):
    w = mp.mpc("0.4", th)
    lim = mp.sqrt(2/Kn)*(mu_ - 1j*ka_)*mp.exp(-mu_*w)
    errs.append(abs(f1n(w)/lim - 1)*mp.exp(2*ka_*th))
chk("SOL5", max(errs) < 3 and abs(abs(mp.sqrt(2/Kn)*(mu_ - 1j*ka_)) - 1/mp.sqrt(2*mu_)) < mp.mpf(10)**-25, "computed")

# [FHM23] (6.4) against rot, at K = 1/2: x = (-3, -0.8, 1/2.4)
xs = [mp.mpf(-3), mp.mpf("-0.8"), 1/mp.mpf("2.4")]
qF = lambda t: -(t - xs[0])*(t - xs[1])*(t - xs[2])
PerF = -1/mp.pi*mp.quad(lambda t: 1/(t*mp.sqrt(-qF(t))), mp.linspace(xs[0], xs[1], 5))
dl = sum(xs); rr = sorted([dl/4 - x/2 for x in xs], reverse=True); Tst = dl/4
Qr = lambda x: 2*(x - rr[0])*(x - rr[1])*(x - rr[2])
rotT = mp.sqrt(Qr(Tst))/mp.pi*mp.quad(lambda x: 1/(abs(Tst - x)*mp.sqrt(-Qr(x))), mp.linspace(rr[1], rr[0], 5))
chk("FH4", abs(PerF - rotT) < mp.mpf(10)**-15 and abs(mp.sqrt(Qr(Tst)) - mp.mpf(1)/2) < mp.mpf(10)**-25 and rr[2] < Tst < rr[1], "computed")

print("ALL PASS" if ok else "SOME FAIL"); sys.exit(0 if ok else 1)
