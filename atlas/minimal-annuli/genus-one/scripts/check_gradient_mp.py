"""Theorem G of the working note of Step 4 section 11 against 30-digit numerical differentiation of the master functions.
Run:  python check_gradient_mp.py   (about 1 min). Prints the largest relative difference over the test points."""
import mpmath as mp
mp.mp.dps = 30
def parts(A, B, C):
    d, p, q = mp.cosh(2*A), mp.cosh(2*B), mp.cosh(2*C); al, be = d - p, d + q; kap = mp.sqrt(2*d*p*q)
    x = 2*mp.exp(B + C)*mp.cosh(A + C)*mp.sinh(A + B)
    c1 = mp.exp(A)*mp.cosh(B + C) + mp.exp(-A)*mp.sinh(B - C); c2 = mp.exp(-A)*mp.cosh(B + C) - mp.exp(A)*mp.sinh(B - C)
    # u = v^2 removes the endpoint singularity
    I = lambda g: mp.quad(lambda v: 2*g(v*v)/mp.sqrt(2*(v*v + al)*(v*v + be)), [0, mp.sqrt(x)])
    return d, p, q, al, be, kap, x, c1, c2, I
def M(A, B, C):
    d, p, q, al, be, kap, x, c1, c2, I = parts(A, B, C)
    return mp.asinh(c2/c1) - kap*I(lambda u: 1/(u + d))
def Phi(A, B, C):
    d, p, q, al, be, kap, x, c1, c2, I = parts(A, B, C)
    return (c1 - I(lambda u: u + d))/kap
def theorem_G(A, B, C):
    d, p, q, al, be, kap, x, c1, c2, I = parts(A, B, C)
    XA = mp.sinh(2*A)*I(lambda u: u) - 2*mp.exp(A)*mp.sinh(A + B)*mp.cosh(A + C)
    XB = mp.sinh(2*B)*I(lambda u: u + al) - 2*mp.exp(B)*mp.sinh(A + B)*mp.cosh(B + C)
    XC = mp.sinh(2*C)*I(lambda u: u + be) - 2*mp.exp(C)*mp.cosh(A + C)*mp.cosh(B + C)
    gM = (-kap*XA/(d*al*be), kap*XB/(p*al*(p + q)), -kap*XC/(q*be*(p + q)))
    lam = ((1/d - 1/p + 1/q)/2, (-1/d + 1/p + 1/q)/2, -(1/d + 1/p + 1/q)/2)
    return gM, tuple(l*g for l, g in zip(lam, gM)), (XA, XB, XC)
if __name__ == "__main__":
    pts = [(0.4405999889, -0.3862161247, 0.2049934816), (1.1, 0.3, -0.7), (0.8, 0.5, 1.2), (2.0, -1.2, -0.4), (0.25, 0.1, 2.0), (3.0, -2.5, 0.05)]
    worst = 0
    for P in pts:
        P = tuple(mp.mpf(str(v)) for v in P)
        gM, gP, X = theorem_G(*P)
        for k in range(3):
            n = [0, 0, 0]; n[k] = 1
            dM = mp.diff(M, P, n); dP = mp.diff(Phi, P, n)
            worst = max(worst, abs(dM - gM[k])/(1 + abs(gM[k])), abs(dP - gP[k])/(1 + abs(gP[k])))
        print(tuple(float(v) for v in P), "X = (%s, %s, %s)" % tuple(mp.nstr(v, 8) for v in X))
    print("largest relative difference, formula against numerical derivative: %s" % mp.nstr(worst, 3))
