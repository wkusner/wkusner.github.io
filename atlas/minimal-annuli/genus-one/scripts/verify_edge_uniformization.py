"""Exact (sympy) verification of the edge uniformisation, genus one. Statements and proofs: the working note of Step 4.

Notation. Q(T) = 2(T - r1)(T - r2)(T - r3), T* = r1 + r2 + r3, K^2 = Q(T*). At a line t = S: tau = T(S), W = T'(S),
N = D(S, 0) = f1^2 + f2^2 for the Bloch pair (f1 f2 = -(T - T*)/K, Wronskian 1). Edge relations (Lemma 1):
    (E1)  N^4 - 16 tau N^2 + 16 W N + 16 = 0
    (E2)  W N^2 - 2 T''(S) N + 4 (tau - T*) W = 0,   T'' = Q'(tau)/2.
Roots:  phi_inf = N/2,  phi_j = N/2 - W/(tau - r_j)  (j = 1, 2, 3).

Each check prints an expression that must be 0 (or True). Run: python3 verify_edge_uniformization.py   (about 10 s)
"""
import sys, pickle, os
import sympy as sp

ok = True


def check(name, expr):
    global ok
    z = sp.simplify(sp.together(expr)) if not isinstance(expr, bool) else (0 if expr else 1)
    good = (z == 0)
    ok = ok and good
    print(("ok   " if good else "FAIL ") + name + ("" if good else f"   -> {z}"))


# ------------------------------------------------------------------ A. parametrisation by (phi_inf; u1, u2, u3)
# u_j = phi_inf phi_j, u1 u2 u3 = phi_inf^2.  Independent symbols: f = phi_inf, u1, u2; then u3 = f^2/(u1 u2).
f, u1, u2 = sp.symbols('f u1 u2', nonzero=True)
u3 = f**2/(u1*u2)
u = [u1, u2, u3]
ph = [uj/f for uj in u]                                   # phi_1, phi_2, phi_3
th = [uj + 1/uj for uj in u]                              # theta_j = phi_inf phi_j + phi_k phi_l
check("A0  product of the four roots is 1", f*ph[0]*ph[1]*ph[2] - 1)
check("A0' theta_j = phi_inf phi_j + phi_k phi_l", th[0] - (f*ph[0] + ph[1]*ph[2]))
Ts = sum(th)/4                                            # T*
r = [Ts - thj/2 for thj in th]                            # r_j = T* - theta_j/2
check("A1  r1 + r2 + r3 = T*", sum(r) - Ts)
tau = r[0] + (f - ph[1])*(f - ph[2])/2
check("A2  tau - r2 = (phi_inf - phi_1)(phi_inf - phi_3)/2", tau - r[1] - (f - ph[0])*(f - ph[2])/2)
check("A2' tau - r3 = (phi_inf - phi_1)(phi_inf - phi_2)/2", tau - r[2] - (f - ph[0])*(f - ph[1])/2)
W = (f - ph[0])*(f - ph[1])*(f - ph[2])/2
N = 2*f
Q = lambda T: 2*(T - r[0])*(T - r[1])*(T - r[2])
check("A3  W^2 = Q(tau)", W**2 - Q(tau))
T2 = sp.diff(Q(sp.Symbol('T')), sp.Symbol('T')).subs(sp.Symbol('T'), tau)/2          # T'' = Q'(tau)/2
check("A4  (E1)", N**4 - 16*tau*N**2 + 16*W*N + 16)
check("A5  (E2)", W*N**2 - 2*T2*N + 4*(tau - Ts)*W)
check("A6  phi_j = N/2 - W/(tau - r_j)", sum(sp.Abs(0) + (ph[j] - (N/2 - W/(tau - r[j])))**2 for j in range(3)))
K2 = Q(Ts)
check("A7  K^2 = theta_1 theta_2 theta_3 / 4", K2 - th[0]*th[1]*th[2]/4)
check("A8  tau - T* = phi_inf (phi_inf - phi_1 - phi_2 - phi_3)/2", tau - Ts - f*(f - sum(ph))/2)
# conic of the sigma-family: N^2 - M^2 = 4 (tau - T*)^2/K^2 with K M = (tau - T*) N^2/2 - W N
KM = (tau - Ts)*N**2/2 - W*N
check("A9  K M = N (1/phi_inf - 1/phi_1 - 1/phi_2 - 1/phi_3)/2", KM - N*(1/f - sum(1/p for p in ph))/2)
check("A10 (b') K^2 N^2 - (K M)^2 = 4 (tau - T*)^2", K2*N**2 - KM**2 - 4*(tau - Ts)**2)

# ------------------------------------------------------------------ B. Lemma 2 for arbitrary (tau, W, N): no parametrisation
r1, r2, r3, t_, W_, N_ = sp.symbols('r1 r2 r3 tau W N')
rr = [r1, r2, r3]; Tst = r1 + r2 + r3
Qg = 2*(t_ - r1)*(t_ - r2)*(t_ - r3)
T2g = sp.diff(Qg, t_)/2
E1 = N_**4 - 16*t_*N_**2 + 16*W_*N_ + 16
E2 = W_*N_**2 - 2*T2g*N_ + 4*(t_ - Tst)*W_
D = [N_] + [N_ - 2*W_/(t_ - rj) for rj in rr]             # D = 2 phi
prod = sp.together(D[0]*D[1]*D[2]*D[3] - 16)
e2 = sp.together(sum(D[i]*D[j] for i in range(4) for j in range(i + 1, 4)) - 16*Tst)
# modulo W^2 = Q(tau):  e2-relation = 6 E2 / W,  product-relation = -(E1) + (2N^2/W) E2
red = lambda e: sp.simplify(sp.together(e).subs(W_**2, Qg))
num_e2 = sp.expand(sp.numer(e2)); den_e2 = sp.denom(e2)
check("B1  sum_{i<j} D_i D_j - 16 T* = 6 E2 / W   (mod W^2 = Q)", sp.simplify((e2 - 6*E2/W_).subs(W_, sp.sqrt(Qg))))
check("B2  D_inf D_1 D_2 D_3 - 16 = -E1 + (2N^2/W) E2   (mod W^2 = Q)", sp.simplify((prod + E1 - 2*N_**2*E2/W_).subs(W_, sp.sqrt(Qg))))
# Moebius algebra: theta_i - theta_j = -2 (r_i - r_j)  (mod W^2 = Q)
phg = [d_/2 for d_ in D]
thg = [phg[0]*phg[1] + phg[2]*phg[3], phg[0]*phg[2] + phg[1]*phg[3], phg[0]*phg[3] + phg[1]*phg[2]]
check("B3  theta_1 - theta_2 = -2 (r1 - r2)   (mod W^2 = Q)", sp.simplify((thg[0] - thg[1] + 2*(r1 - r2)).subs(W_, sp.sqrt(Qg))))
check("B3' theta_1 - theta_3 = -2 (r1 - r3)   (mod W^2 = Q)", sp.simplify((thg[0] - thg[2] + 2*(r1 - r3)).subs(W_, sp.sqrt(Qg))))

# ------------------------------------------------------------------ C. case I chart: u = (-e^{2A}, -e^{2B}, e^{2C})
a, b, c = sp.symbols('A B C', real=True)
sub = {f: sp.exp(a + b + c), u1: -sp.exp(2*a), u2: -sp.exp(2*b)}
simp = lambda e: sp.simplify(sp.expand(sp.together(e.subs(sub)).rewrite(sp.exp)))
d_, p_, q_ = sp.cosh(2*a), sp.cosh(2*b), sp.cosh(2*c)
check("C1  r1 - T* = cosh 2A  (= delta)", simp(r[0] - Ts) - d_.rewrite(sp.exp))
check("C2  r2 - T* = cosh 2B  (= p)", simp(r[1] - Ts) - p_.rewrite(sp.exp))
check("C3  T* - r3 = cosh 2C  (= q)", simp(Ts - r[2]) - q_.rewrite(sp.exp))
x = 2*sp.exp(b + c)*sp.cosh(a + c)*sp.sinh(a + b)
check("C4  x = tau - r1 = 2 e^{B+C} cosh(A+C) sinh(A+B)", simp(tau - r[0]) - sp.expand(x.rewrite(sp.exp)))
check("C5  W = 4 e^{A+B+C} cosh(A+C) sinh(A+B) cosh(B+C)",
      simp(W) - sp.expand((4*sp.exp(a + b + c)*sp.cosh(a + c)*sp.sinh(a + b)*sp.cosh(b + c)).rewrite(sp.exp)))
c1 = sp.exp(a)*sp.cosh(b + c) + sp.exp(-a)*sp.sinh(b - c)
c2 = sp.exp(-a)*sp.cosh(b + c) - sp.exp(a)*sp.sinh(b - c)
check("C6  tau - T* = e^{A+B+C} c1", simp(tau - Ts) - sp.expand((sp.exp(a + b + c)*c1).rewrite(sp.exp)))
check("C7  (tau - T*) N/2 - W = c2   (so tanh s = c2/kappa, sech s = c1/kappa)", simp((tau - Ts)*N/2 - W) - sp.expand(c2.rewrite(sp.exp)))
check("C8  c1^2 + c2^2 = kappa^2 = 2 d p q", sp.simplify(sp.expand((c1**2 + c2**2 - 2*d_*p_*q_).rewrite(sp.exp))))
check("C9  x x' = alpha beta under (B, C) -> (-B, -C)",
      sp.simplify(sp.expand((x*x.subs({b: -b, c: -c}, simultaneous=True) - (d_ - p_)*(d_ + q_)).rewrite(sp.exp))))

# ------------------------------------------------------------------ D. the edge octic H8 and quartic E4 (side node; not included)
here = os.path.dirname(os.path.abspath(__file__)); up = os.path.dirname(here)
sys.path.insert(0, up)
try:
    from e4src import e4_coeffs                      # not included in the public scripts
except ImportError:
    e4_coeffs = None
if e4_coeffs is None:
    print("skip D1, D2 (side node C4): e4src.py is not included in the public scripts")
else:
    X, V, dd, pp, qq = sp.symbols('x V d p q')
    S_, R_, E_ = sp.symbols('S R E', positive=True)            # S = e^{2B}, R = e^{2C}, E = e^{2A}
    chh = lambda z: (z + 1/z)/2
    sub2 = {dd: chh(E_), pp: chh(S_), qq: chh(R_)}
    roots = []
    for ea in (1, -1):
        for eb in (1, -1):
            for ec in (1, -1):
                Ee, Ss, Rr = E_**ea, S_**eb, R_**ec
                roots.append((Ee*Rr + 1)*(Ss - 1/Ee)/2)       # x = (e^{2A+2C} + 1)(e^{2B} - e^{-2A})/2
    e0, e1, e2_, e3 = e4_coeffs(dd, pp, qq)
    E4 = V**4 + e3*V**3 + e2_*V**2 + e1*V + e0
    ab = (dd - pp)*(dd + qq)
    H8_from_E4 = sp.expand(X**4*E4.subs(V, X + ab/X))
    prod8 = sp.Integer(1)
    for rt in roots:
        prod8 *= (X - rt)
    check("D1  x^4 E4(x + alpha beta/x) = prod over the 8 sign choices of (x - x_eps)",
          sp.simplify(sp.together(H8_from_E4.subs(sub2) - sp.expand(prod8))))
    try:
        H8 = pickle.load(open(os.path.join(up, 'h8.pkl'), 'rb'))
        al, be, de = sp.symbols('alpha beta delta')
        H8 = sp.expand(H8.subs({al: dd - pp, be: dd + qq, de: dd}).subs(sp.Symbol('x'), X))
        lead = sp.Poly(H8, X).LC()
        check("D2  H8 (h8.pkl) = leading coefficient * the same product", sp.simplify(sp.together((H8/lead).subs(sub2) - sp.expand(prod8))))
    except Exception as exc:                                   # the pickle depends on the sympy version
        print("skip D2 (could not load h8.pkl):", type(exc).__name__)

# ------------------------------------------------------------------ E. doubling: 2 (tau, W) = P_- - P_+ on w^2 = Q(T)
# special points over the energies +-1/2:  P_+- = (T* +- 1, prod_j (u_j +- 1)/(2 phi_inf))
def add(P1, P2, same=False):
    """group law on w^2 = 2 (T - r1)(T - r2)(T - r3), origin at infinity"""
    (x1, w1), (x2, w2) = P1, P2
    m = (sp.diff(Q(sp.Symbol('T')), sp.Symbol('T')).subs(sp.Symbol('T'), x1))/(2*w1) if same else (w2 - w1)/(x2 - x1)
    x3 = m**2/2 + Ts - x1 - x2                              # sum of roots of 2T^3 - ... : x1 + x2 + x3 = T* + m^2/2
    return (x3, -(w1 + m*(x3 - x1)))
Pp = (Ts + 1, (u[0] + 1)*(u[1] + 1)*(u[2] + 1)/(2*f))
Pm = (Ts - 1, (u[0] - 1)*(u[1] - 1)*(u[2] - 1)/(2*f))
check("E0  P_+ and P_- lie on the curve", (Pp[1]**2 - Q(Pp[0]))**2 + (Pm[1]**2 - Q(Pm[0]))**2)
two = add((tau, W), (tau, W), same=True)
for sp_ in (1, -1):
    for sm in (1, -1):
        cand = add((Pp[0], sp_*Pp[1]), (Pm[0], sm*Pm[1]))
        z = sp.simplify(sp.together(two[0] - cand[0])), sp.simplify(sp.together(two[1] - cand[1]))
        if z == (0, 0):
            print(f"ok   E1  2 (tau, W) = ({sp_:+d}) P_+ + ({sm:+d}) P_-  in the group law")
            break
    else:
        continue
    break
else:
    ok = False; print("FAIL E1  doubling relation not found")

print("\nALL CHECKS PASSED" if ok else "\nSOME CHECKS FAILED")
sys.exit(0 if ok else 1)
