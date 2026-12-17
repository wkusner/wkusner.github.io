"""Case III (one real root, a complex pair): the integrals of the working note of Step 5 sections 2, 9, 10 by quadrature (mpmath).

d1 = T* - r1 = cosh 2a,  d2 = T* - r2 = cosh 2(p + iq),  u = T - r1,  w^2 = 2u(u^2 + s1 u + s2),
s1 = 2 Re d2 - 2 d1,  s2 = |d2 - d1|^2,  K^2 = 2 d1 |d2|^2.  Used by verify_case3.py and scan_case3.py.
"""
import mpmath as mp

mpf = mp.mpf


class Q3:
    def __init__(self, a=None, p=None, q=None, d1=None, X=None, Y=None):
        if d1 is None:
            self.d1 = mp.cosh(2*mpf(a))
            self.d2 = mp.cosh(2*mp.mpc(mpf(p), mpf(q)))
            self.a, self.beta = mpf(a), mp.mpc(mpf(p), mpf(q))
        else:
            self.d1, self.d2 = mpf(d1), mp.mpc(mpf(X), mpf(Y))
            self.a = mp.acosh(self.d1)/2
            b = mp.acosh(self.d2)/2
            self.beta = b if b.real > 0 else -b
        self.s1, self.s2 = 2*(self.d2.real - self.d1), abs(self.d2 - self.d1)**2
        self.K = mp.sqrt(2*self.d1*abs(self.d2)**2)

    def w(self, u):
        return mp.sqrt(2*u*(u*u + self.s1*u + self.s2))

    def edge(self, eps):
        a, p, q = eps*self.a, self.beta.real, self.beta.imag
        fi, f1, f2 = mp.exp(a + 2*p), mp.exp(a - 2*p), mp.exp(mp.mpc(-a, 2*q))
        return abs(fi - f2)**2/2, (fi - f1 - 2*f2.real)/2, (1/fi - 1/f1 - 2*(1/f2).real)/2

    def integ(self, f, lo, hi):
        g = lambda v: f(v*v)*2*v/self.w(v*v) if v > 0 else f(0)*2/mp.sqrt(2*self.s2)
        l = mp.sqrt(lo)
        h = mp.inf if hi == mp.inf else mp.sqrt(hi)
        dip = mp.sqrt(max(-self.s1/2, 0))
        pts = sorted(set([l] + [z for z in (dip, mpf(1), mpf(3), mpf(10), mpf(30)) if l < z < h] + [h]))
        return mp.quad(g, pts)

    def pv0(self, hi):
        """K PV int_0^hi du/((u - d1) w)."""
        d1, K = self.d1, self.K
        if hi == mp.inf:
            return self.pv0(d1 + 1) + self.integ(lambda u: K/(u - d1), d1 + 1, mp.inf)
        g = lambda u: K/self.w(u)
        g0, g1, g2 = g(d1), mp.diff(g, d1), mp.diff(g, d1, 2)

        def h(u):
            e = u - d1
            return (g(u) - g0)/e if abs(e) > mpf(10)**-13 else g1 + g2*e/2
        pts = [mpf(0)] + ([mp.sqrt(d1)] if hi > d1 else []) + [mp.sqrt(hi)]
        return mp.quad(lambda v: h(v*v)*2*v, pts) + g0*mp.log(abs((hi - d1)/d1))

    def master(self, eps):
        x, c1, c2 = self.edge(eps)
        return mp.atanh(c2/self.K) - self.pv0(x), (c1 - self.integ(lambda u: u - self.d1, 0, x))/self.K

    def consts(self):
        d1, K = self.d1, self.K
        Jw = self.pv0(mp.inf)
        om = self.integ(lambda u: 1, 0, mp.inf)
        X = d1 + 1
        G0 = self.integ(lambda u: u, 0, X) - self.w(X)/X + self.s2*self.integ(lambda u: 1/u, X, mp.inf)
        A = self.integ(lambda u: K/(u - d1), d1 + 1, mp.inf)
        B = self.integ(lambda u: K/(d1 - u), 0, d1 - 1) if d1 > 1 else mpf(0)
        U = self.w(d1 + 1) - self.integ(lambda u: u - d1, 0, d1 + 1)
        V = self.w(d1 - 1) + (self.integ(lambda u: u - d1, 0, d1 - 1) if d1 > 1 else 0)
        return Jw, (d1*om - G0)/K, A, B, U, V

    def G12(self):
        """G1 = 2M_+ + J_w = B_- - A_+ and G2 = 2Phi_+ - c_F = (K c_F - U_+ - V_-)/K (by Lemma A)."""
        Jw, cF, A, B, U, V = self.consts()
        return B - A, (self.K*cF - U - V)/self.K


def zero_X(d1, Y, lo, hi, n=48):
    f = lambda X: Q3(d1=d1, X=X, Y=Y).G12()[0]
    lo, hi = mpf(lo), mpf(hi)
    flo = f(lo)
    assert (flo > 0) != (f(hi) > 0)
    for _ in range(n):
        mid = (lo + hi)/2
        fm = f(mid)
        if (fm > 0) == (flo > 0):
            lo, flo = mid, fm
        else:
            hi = mid
    return (lo + hi)/2


def F_end(d1):
    mu2 = mpf(d1)/2
    sh = (4*mu2 + mp.sqrt(16*mu2**2 - 4))/2             # larger root of sinh^2 - 4 mu^2 sinh + 1 = 0
    s2 = mp.asinh(sh)
    return (s2*mp.tanh(s2) - 1)/mp.cosh(s2)
