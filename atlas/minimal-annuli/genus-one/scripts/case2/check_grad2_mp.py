import mpmath as mp, c2
mp.mp.dps = 25
def theorem(a, b, c):
    d1, d2, d3, al, be, K, x, W, N = c2.chart(a, b, c)
    g = lambda f: mp.quad(lambda v: 2*f(v*v)/mp.sqrt(2*(v*v + al)*(v*v + be)), [0, mp.sqrt(x)])
    Xa = mp.sinh(2*a)*g(lambda u: u) - mp.exp(a - b - c)*x
    Xb = mp.sinh(2*b)*g(lambda u: u + al) - mp.exp(-a + b - c)*(x + al)
    Xc = mp.sinh(2*c)*g(lambda u: u + be) - mp.exp(-a - b + c)*(x + be)
    gM = (-K*Xa/(d1*al*be), K*Xb/(d2*al*(be - al)), -K*Xc/(d3*be*(be - al)))
    lam = ((-1/d1 + 1/d2 + 1/d3)/2, (1/d1 - 1/d2 + 1/d3)/2, (1/d1 + 1/d2 - 1/d3)/2)
    return gM, [l*m for l, m in zip(lam, gM)], (Xa, Xb, Xc)
worst = 0
for pt in [('-0.2056838489', '1.185643912', '1.187569743'), ('0.1', '0.5', '0.9'), ('-0.3', '0.4', '2.0'), ('0.02', '0.05', '0.3'), ('-0.7', '0.9', '1.0'), ('0.3', '0.35', '0.5')]:
    P = tuple(mp.mpf(v) for v in pt); gM, gP, X = theorem(*P)
    for k in range(3):
        n = [0, 0, 0]; n[k] = 1
        dM = mp.diff(lambda *q: c2.master(*q)[0], P, n, h=mp.mpf(10)**(-8)); dP = mp.diff(lambda *q: c2.master(*q)[1], P, n, h=mp.mpf(10)**(-8))
        worst = max(worst, abs(dM - gM[k])/(1 + abs(gM[k])), abs(dP - gP[k])/(1 + abs(gP[k])))
    print(pt, "tau-T* %s" % mp.nstr(c2.chart(*P)[6] - c2.chart(*P)[0], 5), "X =", [mp.nstr(v, 6) for v in X])
print("largest relative difference:", mp.nstr(worst, 3))
