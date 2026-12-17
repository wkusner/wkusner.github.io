"""Exact (sympy) checks for the working note of Step 2: the edge relations (E1), (E2) of the working note of Step 4, Lemma 1, derived
from the normal form alone (no Bloch pair, no K, no closed form D = N + E/(T - V)).

Setting. zeta = t + i theta, omega = log(D/2).  Normal form:  omega_tt + omega_thth = exp(-2 omega),
T = omega_zz + omega_z^2  (d/dzeta = (d/dt - i d/dtheta)/2).  Free boundary edge t = S:  omega_t = exp(omega).
On the edge write phi(theta) = exp(omega), l = log phi.  Hypothesis (H): T_zeta^2 = Q(T) for a real cubic
Q = 2 T^3 + ..., and at one point zeta_1 = S + i theta_0 of the edge T and T_zeta are real:
tau = T(zeta_1), W = T_zeta(zeta_1).  Then T'' = Q'(tau)/2 and T''' = Q''(tau) W / 2 are real too.

Checks (each prints an expression that must be 0):
  R1   T = R0 - i phi'  on the edge,  R0 = (phi^2 + phi^-2 - 2 l'' - l'^2)/4      (the "edge ring" of the catalogue)
  R2   matching the Taylor coefficients of T(S + i theta) and R0 - i phi' at theta_0 up to order 3 gives
       phi' = 0, phi'' = -W, phi''' = 0, phi'''' = T'''  and the two real relations
         e1 = phi^4 - 4 tau phi^2 + 2 W phi + 1 = 0                       ( = (E1)/16 with N = 2 phi )
         d2 = 0   with   phi d2 = e2 - (W / (2 phi^2)) e1,   e2 = W phi^2 - T'' phi + (tau - T*) W   ( = (E2)/4 )
  R3   the two remaining real parts (orders 1 and 3) are multiples of phi''' and of phi'''''-terms: no further condition
       at this order (order 1: R0' = -phi'''/(2 phi); order 3 only involves phi''''')
  R4   Lemma 2 and Lemma 3 of the working note of Step 4 again, as identities modulo W^2 = Q(tau) only (no K anywhere)
  R5   K^2 = Q(T*) = theta_1 theta_2 theta_3 / 4 with theta_j = 2 (T* - r_j)   (definition; for the sign argument)
  R6   consistency with the edge quartic: if phi'^2 = -(phi - phi_inf)(phi - phi_1)(phi - phi_2)(phi - phi_3) with
       product of the roots 1, then T := R0 - i phi' satisfies (dT/dtheta)^2 = -Q(T) for the resolvent cubic
       (r_j = T* - theta_j/2, theta_j = phi_inf phi_j + phi_k phi_l, 4 T* = second elementary symmetric function)

Run: python3 verify_edge_ring.py   (a few seconds)
"""
import sys
import sympy as sp

ok = True


def check(name, expr):
    global ok
    z = sp.simplify(sp.together(sp.expand(expr)))
    good = (z == 0)
    ok = ok and good
    print(("ok   " if good else "FAIL ") + name + ("" if good else f"   -> {z}"))


I = sp.I
th = sp.Symbol('theta', real=True)

# ------------------------------------------------------------------ R1. the edge ring
# Jets of omega on the edge in terms of l(theta) = omega(S, theta):
#   omega_theta = l', omega_thth = l'', omega_t = exp(l), omega_t_theta = (exp l)', omega_tt = exp(-2 l) - l''.
l = sp.Function('l')(th)
phi_f = sp.exp(l)
w_t, w_th = phi_f, sp.diff(l, th)
w_tt, w_tth, w_thth = sp.exp(-2*l) - sp.diff(l, th, 2), sp.diff(phi_f, th), sp.diff(l, th, 2)
w_z = (w_t - I*w_th)/2
w_zz = (w_tt - 2*I*w_tth - w_thth)/4
R0_f = (phi_f**2 + phi_f**-2 - 2*sp.diff(l, th, 2) - sp.diff(l, th)**2)/4
check("R1  T = omega_zz + omega_z^2 = R0 - i phi' on the edge", w_zz + w_z**2 - (R0_f - I*sp.diff(phi_f, th)))

# ------------------------------------------------------------------ R2, R3. Taylor matching at theta_0 = 0
p0 = sp.Symbol('phi', positive=True)
p1, p2, p3, p4, p5 = sp.symbols('p1:6', real=True)
tau, W, Ts, bq, eq = sp.symbols('tau W Tstar b e', real=True)
# Q = 2 T^3 - 2 T* T^2 + 2 b T + e  (sum of the roots is T*);  T'' = Q'(T)/2 = 3 T^2 - 2 T* T + b
Tv = sp.Symbol('T')
Q = 2*Tv**3 - 2*Ts*Tv**2 + 2*bq*Tv + eq
T2 = (sp.diff(Q, Tv)/2).subs(Tv, tau)                      # T''(zeta_1)
T3 = (sp.diff(Q, Tv, 2)/2).subs(Tv, tau)*W                 # T'''(zeta_1) = Q''(tau) W / 2
Tjet = [tau, W, T2, T3]

phi_s = p0 + p1*th + p2*th**2/2 + p3*th**3/6 + p4*th**4/24 + p5*th**5/120
l_s = sp.log(phi_s)
R0_s = (phi_s**2 + phi_s**-2 - 2*sp.diff(l_s, th, 2) - sp.diff(l_s, th)**2)/4
rhs = R0_s - I*sp.diff(phi_s, th)                           # correct to order theta^3 (phi to order 5 enters R0''')
eqs = []
for n in range(4):
    lhs_n = I**n*Tjet[n]                                    # d^n/dtheta^n T(S + i theta) = i^n T^(n)
    rhs_n = sp.diff(rhs, th, n).subs(th, 0)
    eqs.append(sp.expand(sp.simplify(lhs_n - rhs_n)))
re = [sp.re(e_) for e_ in eqs]
im = [sp.im(e_) for e_ in eqs]

check("R2a order 0, imaginary part: phi' = 0", im[0] - p1)
s1 = {p1: 0}
check("R2b order 1, imaginary part: phi'' = -W", im[1].subs(s1) - (W + p2))
s2 = {p1: 0, p2: -W}
check("R3a order 1, real part is phi'''/(2 phi): gives phi''' = 0", re[1].subs(s2) - p3/(2*p0))
s3 = {p1: 0, p2: -W, p3: 0}
check("R2c order 2, imaginary part vanishes with phi''' = 0", im[2].subs(s3))
check("R2d order 3, imaginary part: phi'''' = T'''", im[3].subs(s3) - (p4 - T3))
s4 = {p1: 0, p2: -W, p3: 0, p4: T3}
e1 = p0**4 - 4*tau*p0**2 + 2*W*p0 + 1
check("R2e order 0, real part is -e1/(4 phi^2): (E1)", re[0].subs(s4) + e1/(4*p0**2))
e2 = W*p0**2 - T2*p0 + (tau - Ts)*W
d2 = re[2].subs(s4)                                         # = -T'' - R0''(0) with the jets inserted
check("R2f order 2, real part d2: phi d2 = e2 - (W/(2 phi^2)) e1: (E2) modulo (E1)",
      p0*d2 - (e2 - W/(2*p0**2)*e1))
check("R3b order 3, real part is phi'''''/(2 phi): no condition on (phi, tau, W)", re[3].subs(s4) - p5/(2*p0))
# in the notation of the working note of Step 4, N = 2 phi:
Nn = 2*p0
check("R2g e1 = (E1)/16", 16*e1 - (Nn**4 - 16*tau*Nn**2 + 16*W*Nn + 16))
check("R2h e2 = (E2)/4", 4*e2 - (W*Nn**2 - 2*T2*Nn + 4*(tau - Ts)*W))
check("R2i W = 0 in (E2) leaves T'' = 0", e2.subs(W, 0) + T2*p0)

# ------------------------------------------------------------------ R4. Lemma 2, Lemma 3 modulo W^2 = Q(tau) only
r1, r2, r3, t_, W_, N_ = sp.symbols('r1 r2 r3 tau W N')
rr = [r1, r2, r3]
Tst = r1 + r2 + r3
Qg = 2*(t_ - r1)*(t_ - r2)*(t_ - r3)
T2g = sp.diff(Qg, t_)/2
E1 = N_**4 - 16*t_*N_**2 + 16*W_*N_ + 16
E2 = W_*N_**2 - 2*T2g*N_ + 4*(t_ - Tst)*W_
fi = N_/2
fj = [N_/2 - W_/(t_ - rj) for rj in rr]
allphi = [fi] + fj


def mod_W2(expr):
    """Reduce a rational expression in W modulo W^2 = Q(tau); returns the numerator remainder (must be 0)."""
    num, den = sp.fraction(sp.together(expr))
    return sp.rem(sp.expand(num), W_**2 - sp.expand(Qg), W_)


esym2 = sum(allphi[i]*allphi[j] for i in range(4) for j in range(i + 1, 4))
check("R4a Lemma 2: e_2(phi) - 4 T* = (3/(2W)) (E2)   mod W^2 = Q", mod_W2(esym2 - 4*Tst - sp.Rational(3, 2)*E2/W_))
prod4 = fi*fj[0]*fj[1]*fj[2]
check("R4b Lemma 2: prod(phi) - 1 = (-(E1) + (2 N^2/W)(E2))/16   mod W^2 = Q",
      mod_W2(prod4 - 1 - (-E1 + 2*N_**2/W_*E2)/16))
thj = [fi*fj[0] + fj[1]*fj[2], fi*fj[1] + fj[0]*fj[2], fi*fj[2] + fj[0]*fj[1]]
check("R4c Lemma 3: theta_1 - theta_2 = -2 (r1 - r2)   mod W^2 = Q", mod_W2(thj[0] - thj[1] + 2*(r1 - r2)))
check("R4d Lemma 3: theta_1 - theta_3 = -2 (r1 - r3)   mod W^2 = Q", mod_W2(thj[0] - thj[2] + 2*(r1 - r3)))
check("R4e sum theta_j = e_2(phi)  (identity)", sum(thj) - esym2)

# ------------------------------------------------------------------ R5. K^2 in terms of the theta_j
check("R5  Q(T*) = theta_1 theta_2 theta_3 / 4 with theta_j = 2 (T* - r_j)",
      Qg.subs(t_, Tst) - sp.Rational(1, 4)*sp.prod([2*(Tst - rj) for rj in rr]))

# ------------------------------------------------------------------ R6. the edge quartic gives an elliptic T
x = sp.Symbol('x')                                          # x = phi
a0, a1, a2 = sp.symbols('a0 a1 a2', nonzero=True)           # phi_inf, phi_1, phi_2 ; phi_3 = 1/(a0 a1 a2)
a3 = 1/(a0*a1*a2)
roots4 = [a0, a1, a2, a3]
P = -sp.prod([x - a for a in roots4])                       # phi'^2 = P(phi)
y = sp.Symbol('y')                                          # y = phi', y^2 = P
# derivatives along the edge as functions of (x, y):  d/dtheta F(x, y) = F_x y + F_y P'/2   (y' = P'/2)
D = lambda F: sp.diff(F, x)*y + sp.diff(F, y)*sp.diff(P, x)/2
ell1 = y/x                                                  # l'
ell2 = D(ell1)                                              # l''
R0q = (x**2 + x**-2 - 2*ell2 - ell1**2)/4
Tq = R0q - I*y
dT = D(Tq)
e2s = sum(roots4[i]*roots4[j] for i in range(4) for j in range(i + 1, 4))
Tsq = e2s/4
theta_q = [a0*a1 + a2*a3, a0*a2 + a1*a3, a0*a3 + a1*a2]
rq = [Tsq - tq/2 for tq in theta_q]
expr = dT**2 + 2*sp.prod([Tq - rj for rj in rq])            # (dT/dtheta)^2 + Q(T)
num, den = sp.fraction(sp.together(expr))
num = sp.rem(sp.expand(num), y**2 - sp.expand(P), y)        # reduce modulo y^2 = P(x); remainder a0(x) + a1(x) y
check("R6  (dT/dtheta)^2 = -Q(T) on the edge quartic (resolvent cubic)", num)

print("\nALL CHECKS PASS" if ok else "\nSOME CHECK FAILED")
sys.exit(0 if ok else 1)
