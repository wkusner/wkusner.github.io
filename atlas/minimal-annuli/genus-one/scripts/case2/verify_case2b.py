"""Exact checks (sympy) for sections 3 and 7-9 of the working note of Step 5: involution, Abel sums, normal forms, the two inequalities.
e^a = e, e^b = s, e^c = r;  K is a symbol with K^2 = 2 d1 d2 d3 (identities in Q(e,s,r)(K) are split into two rational parts)."""
import sympy as sp
PASS = []
def check(name, expr):
    v = sp.simplify(expr); assert v == 0, (name, v); PASS.append(name); print("ok ", name)
e, s, r = sp.symbols('e s r', positive=True)
ch = lambda v: (v + 1/v)/2
sh = lambda v: (v - 1/v)/2
d1, d2, d3 = ch(e**2), ch(s**2), ch(r**2); al, be = d2 - d1, d3 - d1; K2 = 2*d1*d2*d3
def cand(e, s, r):
    ph = [e*s*r, e/(s*r), s/(e*r), r/(e*s)]
    x = (ph[0] - ph[2])*(ph[0] - ph[3])/2; W = (ph[0] - ph[1])*(ph[0] - ph[2])*(ph[0] - ph[3])/2
    c1 = (ph[0] - ph[1] - ph[2] - ph[3])/2; c2 = (1/ph[0] - 1/ph[1] - 1/ph[2] - 1/ph[3])/2
    return x, W, c1, c2
xp, Wp, c1p, c2p = cand(e, s, r)            # candidate +a at S_+
xm, Wm, c1m, c2m = cand(1/e, s, r)          # candidate -a at S_-
xt, Wt, c1t, c2t = cand(e, 1/s, 1/r)        # translate (a, -b, -c) at S_+ - w_r
def same_log(c2a, c2b, sgn, num, den):
    """e^{2(s_a + sgn*s_b)} = ((num - K den)/(num + K den))^2 with e^{2s} = (K + c2)/(K - c2):  returns the rational identity A B' - A' B"""
    A = K2 + sgn*c2a*c2b; B = c2a + sgn*c2b            # (K + c2a)(K + sgn c2b)/((K - c2a)(K - sgn c2b)) = (A + K B)/(A - K B)
    A_, B_ = num**2 + K2*den**2, -2*num*den            # ((num - K den)/(num + K den))^2 = (A' + K B')/(A' - K B')
    return A*B_ - A_*B
# ---- J1: involution  s - s' = log|(d1 W - K x)/(d1 W + K x)|,  x x' = alpha beta,  c1 - c1' = W/x
check("J1.1 x x' = alpha beta, W' = -alpha beta W/x^2", (xp*xt - al*be)**2 + (Wt + al*be*Wp/xp**2)**2)
check("J1.2 e^{2(s - s')} = ((d1 W - K x)/(d1 W + K x))^2", same_log(c2p, c2t, -1, d1*Wp, xp))
check("J1.3 c1 - c1' = W/x = 2 e^a sinh(b + c)", (c1p - c1t - Wp/xp)**2 + (Wp/xp - 2*e*sh(s*r))**2)
# ---- J2: the three points S_+, S_-, t_+ (u = d1 + 1, w = 4 cosh a cosh b cosh c) lie on a parabola w = u(p + q u) through the origin
q_ = (Wp/xp - Wm/xm)/(xp - xm); p_ = Wp/xp - q_*xp
ccc = ch(e)*ch(s)*ch(r); sss = sh(e)*sh(s)*sh(r)
check("J2.1 w(d1 + 1)^2 = 2(d1+1)(d2+1)(d3+1) = (4 cosh a cosh b cosh c)^2", 2*(d1 + 1)*(d2 + 1)*(d3 + 1) - (4*ccc)**2)
check("J2.2 third point of the parabola through S_+, S_-:  (d1 + 1, +4 cosh a cosh b cosh c)", (d1 + 1)*(p_ + q_*(d1 + 1)) - 4*ccc)
check("J2.3 q = e^{-b-c}/cosh a", q_ - 1/(s*r*ch(e)))
nu = d1*(p_ + q_*d1)
check("J2.4 e^{2(s_+ + s_-)} = ((nu - K)/(nu + K))^2, nu = d1(p + q d1)", same_log(c2p, c2m, +1, nu, 1))
check("J2.5 c1+ + c1- - 2/q = -4 cosh a cosh b cosh c", c1p + c1m - 2/q_ + 4*ccc)
# ---- J3: the three points S_+, -S_-, -t_- (u = d1 - 1, w = -4 sinh a sinh b sinh c)
q2 = (Wp/xp + Wm/xm)/(xp - xm); p2 = Wp/xp - q2*xp
check("J3.1 w(d1 - 1)^2 = 2(d1-1)(d2-1)(d3-1) = (4 sinh a sinh b sinh c)^2", 2*(d1 - 1)*(d2 - 1)*(d3 - 1) - (4*sss)**2)
check("J3.2 third point of the parabola through S_+, -S_-:  (d1 - 1, -4 sinh a sinh b sinh c)", (d1 - 1)*(p2 + q2*(d1 - 1)) + 4*sss)
check("J3.3 q = e^{-b-c}/sinh a", q2 - 1/(s*r*sh(e)))
nu2 = d1*(p2 + q2*d1)
check("J3.4 e^{2(s_+ - s_-)} = ((nu - K)/(nu + K))^2", same_log(c2p, c2m, -1, nu2, 1))
check("J3.5 c1+ - c1- - 2/q = -4 sinh a sinh b sinh c", c1p - c1m - 2/q2 + 4*sss)
# ---- J4: Abel sums. G(u) = 2(u+al)(u+be) - u(p+qu)^2 has roots u_i; residue sums used in Lemma A
u, P, Q, A_, B_, D_ = sp.symbols('u p q alpha beta d', positive=True)
G = 2*(u + A_)*(u + B_) - u*(P + Q*u)**2
check("J4.1 G(d) = (K^2 - nu^2)/d with K^2 = 2d(d+alpha)(d+beta), nu = d(p + q d)", G.subs(u, D_) - (2*D_*(D_ + A_)*(D_ + B_) - (D_*(P + Q*D_))**2)/D_)
check("J4.2 leading coefficient of G is -q^2", sp.Poly(G, u).LC() + Q**2)
w2 = 2*u*(u + A_)*(u + B_)
check("J4.3 d(w/u)/du = (u - alpha beta/u)/w  (times w)", sp.diff(w2, u)/(2*u) - w2/u**2 - (u - A_*B_/u))
# ---- J5: slice a = 0 (d1 = 1):  w(2)/2 = 2 cosh b cosh c
check("J5 at a = 0: sqrt((2+alpha)(2+beta)) = 2 cosh b cosh c  (squares)", ((2 + al)*(2 + be) - (2*ch(s)*ch(r))**2).subs(e, 1))
# ---- J6: the bracket of the translated candidate has a sign (M^low decreases in a)
ph = [e*s*r, e/(s*r), s/(e*r), r/(e*s)]
check("J6.1 |W'| = (phi_inf - phi_1) x'", -Wt - (ph[0] - ph[1])*xt)
check("J6.2 2|sinh 2a| - phi_inf^2 + phi_inf phi_1 = e^{-2a} - e^{2a+2b+2c}  (a < 0)", (e**-2 - e**2) - ph[0]**2 + ph[0]*ph[1] - (e**-2 - (e*s*r)**2))
print("\nall %d checks pass" % len(PASS))
