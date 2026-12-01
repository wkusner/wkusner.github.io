"""Geometry of the strips of TR-2026-1 that are not annuli in the ball (Table 1, rows 2, 9, 10, 11), in double precision.

Normal form of the report: zeta = t + i theta, f'' = T f, W(f1, f2) = 1,
Phi = (1/2 (f2^2 - f1^2), i/2 (f1^2 + f2^2), f1 f2), X = Re int Phi dzeta, D = |f1|^2 + |f2|^2, e1 = 2 Re Phi / D.
On an upper-type edge the centre of the sphere is X - e1, on a lower-type edge X + e1.

The formulas are those of the report's archive (computations.zip):
  soliton and pole strips: families/E/mp_core.py, class Sol (closed forms; Lemma soldata);
  csch end point:          families/E/csch_geom.py (closed form);
  exterior duals:          families/E/ext_geom.py, grid (integration of the genus-one system);
  multi-soliton, nu-train: families/S/core2s.py (Crum dressing of the catenoid; X integrated here).
"""
import sys, numpy as np
from scipy.optimize import brentq
from scipy.integrate import solve_ivp


def cc_consts():
    sig = brentq(lambda s: s*np.tanh(s) - 1, 1.0, 1.5)
    Tcc = np.cosh(sig)**2/(4*np.sinh(sig)); mu = np.sqrt(Tcc)
    return sig, mu, sig/(2*mu)


SIG, MU, SCC = cc_consts()


def kappa_even(k0):
    return brentq(lambda x: (x*x + SIG**2 - 2)*np.sin(x) + 2*x*np.cos(x), k0*SIG - 0.3, k0*SIG + 0.3)/SIG


def kappa_odd(k0):
    return brentq(lambda x: (x*x + SIG**2 - 2)*np.cos(x) - 2*x*np.sin(x), k0*SIG - 0.3, k0*SIG + 0.3)/SIG


def nu_const():
    # the cosh seed: c = i nu mu, nu from the even dispersion relation continued to imaginary kappa
    return brentq(lambda v: (SIG**2*(1 - v*v) - 2)*np.sinh(v*SIG)/(v*SIG) + 2*np.cosh(v*SIG), 1.2, 1.8)


def frame(Phi_vals, D):
    return 2*np.real(Phi_vals)/D


class Sol:
    """T = mu^2 + 2 c^2 sec^2(c z), pair (sqrt(p) f1, f2/sqrt(p)), log p = logp; X from the elementary primitives."""
    def __init__(self, c, logp=0.0, mu=MU):
        self.mu, self.c, self.p = mu, c, np.exp(logp)
        self.Nc2 = 1/(2*mu*(mu*mu + c*c)); self.Nc = np.sqrt(self.Nc2); self.omega = np.pi/(2*c)

    def f(self, z):
        mu, c, N = self.mu, self.c, self.Nc; tn = np.tan(c*z)
        return np.sqrt(self.p)*N*(mu - c*tn)*np.exp(-mu*z), N*(mu + c*tn)*np.exp(mu*z)/np.sqrt(self.p)

    def X(self, z):
        mu, c, N2 = self.mu, self.c, self.Nc2; tn = np.tan(c*z); k = (c*c - mu*mu)/(2*mu)
        I11 = self.p*N2*(k + c*tn)*np.exp(-2*mu*z); I22 = -N2*(k - c*tn)*np.exp(2*mu*z)/self.p; I12 = z/(2*mu) - c*N2*tn
        return np.stack([np.real((I22 - I11)/2), np.real(1j*(I11 + I22)/2), np.real(I12)], axis=-1)


class Csch:
    """T = mu^2 + 2 k^2 csch^2(k z), k = nu mu (csch_geom.py)."""
    def __init__(self, nu, mu=MU):
        self.mu, self.k = mu, nu*mu
        z0 = 0.3 + 0.2j; h = 1e-6
        g1, g2 = self._raw(z0)
        g1p = (self._raw(z0 + h)[0] - self._raw(z0 - h)[0])/(2*h); g2p = (self._raw(z0 + h)[1] - self._raw(z0 - h)[1])/(2*h)
        W = (g1*g2p - g1p*g2).real; self.A2 = 1/abs(W); self.sgn = np.sign(W)

    def _raw(self, z):
        mu, k = self.mu, self.k; ct = 1/np.tanh(k*z)
        return (mu + k*ct)*np.exp(-mu*z), (mu - k*ct)*np.exp(mu*z)

    def f(self, z):
        a, b = self._raw(z); return np.sqrt(self.A2)*a, self.sgn*np.sqrt(self.A2)*b

    def X(self, z):
        mu, k, A2 = self.mu, self.k, self.A2; ct = 1/np.tanh(k*z)
        F11 = A2*(-(k*k + mu*mu)/(2*mu) - k*ct)*np.exp(-2*mu*z); F22 = A2*((k*k + mu*mu)/(2*mu) - k*ct)*np.exp(2*mu*z)
        F12 = self.sgn*A2*((mu*mu - k*k)*z + k*ct)
        return np.stack([np.real((F22 - F11)/2), np.real(1j*(F11 + F22)/2), np.real(F12)], axis=-1)


class Crum:
    """n-fold Darboux (Crum) dressing of the catenoid T = mu^2 (core2s.py): seeds phi_j = cos(c_j (z - a_j) - p_j pi/2),
    f_-+ = W(phi_1..phi_n, e^{-+mu z})/W(phi_1..phi_n), normalised to Wronskian 1."""
    def __init__(self, seeds, mu=MU):
        self.mu, self.seeds = mu, seeds
        z0 = np.array([0.1234 + 0.3456j]); f1, f1p, f2, f2p = self._raw(z0)
        self.N = 1/np.sqrt(complex((f1*f2p - f1p*f2)[0]))

    @staticmethod
    def _seed(c, a, p, z, m):
        arg = c*(z - a) - p*np.pi/2
        return [c**k*np.cos(arg + k*np.pi/2) for k in range(m + 1)]

    def _raw(self, z):
        n = len(self.seeds); Ds = [self._seed(c, a, p, z, n + 1) for (c, a, p) in self.seeds]

        def det(cols, rows):
            M = np.empty(z.shape + (len(rows), len(rows)), dtype=complex)
            for i, r in enumerate(rows):
                for j, col in enumerate(cols):
                    M[..., i, j] = col[r]
            return np.linalg.det(M)
        W = det(Ds, list(range(n))); Wp = det(Ds, list(range(n - 1)) + [n])
        out = []
        for lam in (-self.mu, self.mu):
            e = np.exp(lam*z); cols = Ds + [[lam**k*e for k in range(n + 2)]]
            Wn = det(cols, list(range(n + 1))); Wnp = det(cols, list(range(n)) + [n + 1])
            out += [Wn/W, Wnp/W - Wn*Wp/W**2]
        return out

    def f(self, z):
        z = np.asarray(z, dtype=complex); f1, _, f2, _ = self._raw(np.atleast_1d(z)); return self.N*f1, self.N*f2

    def W(self, z):
        n = len(self.seeds); z = np.atleast_1d(np.asarray(z, dtype=complex))
        Ds = [self._seed(c, a, p, z, n) for (c, a, p) in self.seeds]
        M = np.empty(z.shape + (n, n), dtype=complex)
        for i in range(n):
            for j in range(n):
                M[..., i, j] = Ds[j][i]
        return np.linalg.det(M)


def Phi_of(f1, f2):
    return np.stack([(f2**2 - f1**2)/2, 1j*(f1**2 + f2**2)/2, f1*f2], axis=-1)


def X_by_integration(model, t, th, th_ref, rtol=1e-10, atol=1e-12):
    """X on the grid (len(th), len(t), 3) for a model with f(z) only: along theta = th_ref in t, then each column in theta.
    X(t[0], th_ref) := 0.  Adaptive integration (DOP853), so the passage near a pole is resolved."""
    def dXt(s, y, th0):
        f1, f2 = model.f(np.array([s + 1j*th0])); return np.real(Phi_of(f1, f2))[0]

    def dXth(s, y, t0):
        f1, f2 = model.f(np.array([t0 + 1j*s])); return np.real(1j*Phi_of(f1, f2))[0]
    r = solve_ivp(dXt, [t[0], t[-1]], np.zeros(3), t_eval=t, args=(th_ref,), rtol=rtol, atol=atol, method="DOP853")
    base = r.y.T
    X = np.full((len(th), len(t), 3), np.nan)
    up = th >= th_ref; dn = ~up
    for j, t0 in enumerate(t):
        if up.any():
            ts = np.r_[th_ref, th[up]]
            r = solve_ivp(dXth, [th_ref, th[up][-1]], base[j], t_eval=ts, args=(t0,), rtol=rtol, atol=atol, method="DOP853")
            if r.success:
                X[up, j] = r.y.T[1:]
        if dn.any():
            ts = np.r_[th_ref, th[dn][::-1]]
            r = solve_ivp(dXth, [th_ref, th[dn][0]], base[j], t_eval=ts, args=(t0,), rtol=rtol, atol=atol, method="DOP853")
            if r.success:
                X[dn, j] = r.y.T[1:][::-1]
    return X


def centre_from_edge(model, X_edge, z_edge, sgn):
    f1, f2 = model.f(z_edge); P = Phi_of(f1, f2); D = np.abs(f1)**2 + np.abs(f2)**2
    e1 = 2*np.real(P)/D[..., None]
    return np.nanmean(X_edge - sgn*e1, axis=0), np.nanmax(np.ptp(X_edge - sgn*e1, axis=0))
