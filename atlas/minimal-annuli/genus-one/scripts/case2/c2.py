"""Case II (outer band, T* > r1) in the uniformised chart: T* - r_j = cosh 2a_j, all u_j = e^{2 a_j} > 0.
Exploratory (mpmath). Chart point (a, b, c), |a| < b < c for edges of the branch T(0) = r1 with 0 < S < omega_r."""
import mpmath as mp
mp.mp.dps = 25
def chart(a, b, c):
    d1, d2, d3 = mp.cosh(2*a), mp.cosh(2*b), mp.cosh(2*c)
    al, be = d2 - d1, d3 - d1                      # r1 - r2, r1 - r3
    K = mp.sqrt(2*d1*d2*d3)
    x = 2*mp.exp(b + c)*mp.sinh(a + c)*mp.sinh(a + b)          # tau - r1
    W = 4*mp.exp(a + b + c)*mp.sinh(a + b)*mp.sinh(a + c)*mp.sinh(b + c)
    N = 2*mp.exp(a + b + c)
    return d1, d2, d3, al, be, K, x, W, N
def integrals(a, b, c):
    d1, d2, d3, al, be, K, x, W, N = chart(a, b, c)
    w = lambda u: mp.sqrt(2*u*(u + al)*(u + be))
    g = lambda f: mp.quad(lambda v: 2*f(v*v)/mp.sqrt(2*(v*v + al)*(v*v + be)), [0, mp.sqrt(x)])
    S = g(lambda u: 1)
    I1 = g(lambda u: u - d1)
    if x > d1:   # principal value through T = T*
        wd = w(d1)
        h = lambda u: (1/mp.sqrt(2*(u + al)*(u + be)) - mp.sqrt(u)/wd)/(u - d1)      # times 1/sqrt(u)
        reg = mp.quad(lambda v: 2*h(v*v) if abs(v*v - d1) > mp.mpf(10)**(-12) else 0, [0, mp.sqrt(d1), mp.sqrt(x)])
        Im1 = reg + mp.log(abs((x - d1)/d1))/wd
    else:
        Im1 = g(lambda u: 1/(u - d1))
    return S, I1, Im1
def master(a, b, c):
    d1, d2, d3, al, be, K, x, W, N = chart(a, b, c)
    S, I1, Im1 = integrals(a, b, c)
    z = x - d1                                    # tau - T*
    KM = z*N*N/2 - W*N
    s = mp.atanh(KM/(K*N))
    return s - K*Im1, (2*z/N - I1)/K, S, z
def from_roots(r1, r2, r3):
    Ts = r1 + r2 + r3
    return [mp.acosh(Ts - r)/2 for r in (r1, r2, r3)]
if __name__ == "__main__":
    tests = {"rot2 (9 digits)": (mp.mpf('4.869607273'), mp.mpf('1.085811632'), mp.mpf('0.294641783'), mp.mpf('0.814090002988'), None),
             "d=9.09942": (mp.mpf('5.1757031066'), mp.mpf('1.0886974365'), None, mp.mpf('0.8031128377'), mp.mpf('9.09942')),
             "d=109.857": (mp.mpf('7.624996485'), mp.mpf('1.1082828775'), None, mp.mpf('0.7327029349'), mp.mpf('109.857')),
             "d=458.835": (mp.mpf('12.524866516'), mp.mpf('1.1358555001'), None, mp.mpf('0.6432756757'), mp.mpf('458.835'))}
    for name, (r1, S2, P2, S, d) in tests.items():
        if d is None: d = S2*S2 - 4*P2
        r2, r3 = (S2 + mp.sqrt(d))/2, (S2 - mp.sqrt(d))/2
        a, b, c = from_roots(r1, r2, r3)
        print(name, "| a, b, c =", mp.nstr(a, 10), mp.nstr(b, 10), mp.nstr(c, 10))
        for sg in (+1, -1):
            M, Ph, St, z = master(sg*a, b, c)
            print("   a sign %+d: S_chart = %s (S = %s), tau - T* = %s, M = %s, Phi = %s" % (sg, mp.nstr(St, 12), mp.nstr(S, 12), mp.nstr(z, 6), mp.nstr(M, 6), mp.nstr(Ph, 6)))
