#!/usr/bin/env python3
"""Computed (50 digits, no error bound): the edge conditions as Taylor conditions, near two true edges.

Unknowns (9 real): tau = T and W = T_zeta at a point of the line (complex), c and d of
Q(T) = 2T^3 + cT^2 + 2dT + e (complex; e = W^2 - 2 tau^3 - c tau^2 - 2 d tau), and phi0 = D/2 > 0.
On the line T(theta) = sum t_n theta^n with t_0 = tau, t_1 = iW, T_theta_theta = -(3T^2 + cT + d);
an upper edge is  phi' = -Im T  and  F := phi^4 + 1 - 2 phi phi'' + phi'^2 - 4 phi^2 Re T = 0  (Lemma 0 of
the working note of Step 2, multiplied by 4 phi^2).  The conditions are F_k = 0, k = 0, 1, 2, ...

At a true edge of a real cubic (the Atlas annuli 3/5 and 2, the edge point refined by Newton on (E1), (E2),
W^2 = Q(tau), then moved along the edge to a point where T is not real) the script prints
 - the size of F_0, ..., F_K (zero if the point is an edge), and
 - the singular values of the Jacobian of (F_0, ..., F_K) in the 9 unknowns.
Theorem Q predicts: the kernel is the tangent space of the edges of real cubics (dimension 4: c, d, e real and
the position on the edge), so 5 singular values are far from 0, 4 vanish, and Im(c, d, e) vanish on the kernel.

  python3 jet_rank.py
"""
import sys
import mpmath as mp
mp.mp.dps = 50
K = 14


def series(p, n):
    tau, W, c, d = mp.mpc(p[0], p[1]), mp.mpc(p[2], p[3]), mp.mpc(p[4], p[5]), mp.mpc(p[6], p[7])
    t = [tau, 1j * W]
    for k in range(n):
        sq = sum(t[i] * t[k - i] for i in range(k + 1))
        t.append(-(3 * sq + c * t[k] + (d if k == 0 else 0)) / ((k + 1) * (k + 2)))
    return t


def mul(a, b, n):
    return [sum(a[i] * b[k - i] for i in range(k + 1)) for k in range(n)]


def F(p):
    n = K + 3
    t = series(p, n + 2)
    ph = [mp.mpf(p[8])] + [-mp.im(t[k]) / (k + 1) for k in range(n + 1)]
    ph1 = [(k + 1) * ph[k + 1] for k in range(n)]
    ph2 = [(k + 1) * (k + 2) * ph[k + 2] for k in range(n)]
    ph = ph[:n]
    p2 = mul(ph, ph, n)
    p4 = mul(p2, p2, n)
    reT = [mp.re(x) for x in t[:n]]
    a = mul(ph, ph2, n)
    b = mul(ph1, ph1, n)
    cc = mul(p2, reT, n)
    out = [p4[k] - 2 * a[k] + b[k] - 4 * cc[k] for k in range(K + 1)]
    out[0] += 1
    return out


def true_edge(r1, S2, P2, tau0, W0, N0, shift):
    """Edge point of the symmetric strip of the real cubic, refined, then moved by `shift` along the edge."""
    r1, S2, P2 = mp.mpf(r1), mp.mpf(S2), mp.mpf(P2)
    Ts = r1 + S2
    c = -2 * Ts
    d = r1 * S2 + P2
    e = -2 * r1 * P2
    Q = lambda T: 2 * T**3 + c * T**2 + 2 * d * T + e
    f = lambda tau, W, N: (N**4 - 16 * tau * N**2 + 16 * W * N + 16,
                           W * N**2 - 2 * (3 * tau**2 + c * tau + d) * N + 4 * (tau - Ts) * W,
                           W**2 - Q(tau))
    tau, W, N = mp.findroot(f, (mp.mpf(tau0), mp.mpf(W0), mp.mpf(N0)))
    p = [tau, 0, W, 0, c, 0, d, 0, N / 2]
    n = 80
    t = series(p, n)
    ph = [N / 2] + [-mp.im(t[k]) / (k + 1) for k in range(n)]
    T1 = sum(t[k] * shift**k for k in range(n))
    Tth = sum(k * t[k] * shift**(k - 1) for k in range(1, n))
    ph1 = sum(ph[k] * shift**k for k in range(n))
    W1 = Tth / 1j
    return [mp.re(T1), mp.im(T1), mp.re(W1), mp.im(W1), c, 0, d, 0, ph1]


def jac(p):
    h = mp.mpf(10) ** -20
    cols = []
    for j in range(9):
        a = list(p); b = list(p)
        a[j] += h; b[j] -= h
        fa, fb = F(a), F(b)
        cols.append([(x - y) / (2 * h) for x, y in zip(fa, fb)])
    J = mp.matrix(K + 1, 9)
    for i in range(K + 1):
        for j in range(9):
            J[i, j] = cols[j][i]
    return J


ok = True
for name, args in (("inner band 3/5", ("1.9949616124632554", "-3.995176565965867", "2.9504304199260067", "5.56396259", "20.01766456", "5.534870016", mp.mpf("0.07"))),
                   ("outer band 2", ("4.8696072726141155", "1.085811632465167", "0.2946417829992642", "33.05695651", "244.1255153", "17.47335215", mp.mpf("0.02")))):
    p = true_edge(*args)
    f = F(p)
    J = jac(p)
    U, s, V = mp.svd_r(J)
    sv = sorted([s[i] for i in range(9)], reverse=True)
    print(f"== {name}: point with Im T = {mp.nstr(p[1], 8)}")
    print("   max |F_k|, k <= %d: %s" % (K, mp.nstr(max(abs(x) for x in f), 3)))
    print("   singular values:", ", ".join(mp.nstr(x, 3) for x in sv))
    # kernel: right singular vectors of the 4 smallest values; components of Im c, Im d, and Im e
    order = sorted(range(9), key=lambda i: s[i])
    tau, W, c, d = mp.mpc(p[0], p[1]), mp.mpc(p[2], p[3]), mp.mpc(p[4], p[5]), mp.mpc(p[6], p[7])
    worst = mp.mpf(0)
    for i in order[:4]:
        v = [V[i, j] for j in range(9)]
        dtau, dW, dc, dd = mp.mpc(v[0], v[1]), mp.mpc(v[2], v[3]), mp.mpc(v[4], v[5]), mp.mpc(v[6], v[7])
        de = 2 * W * dW - 6 * tau**2 * dtau - dc * tau**2 - 2 * c * tau * dtau - 2 * dd * tau - 2 * d * dtau
        worst = max(worst, abs(mp.im(dc)), abs(mp.im(dd)), abs(mp.im(de)))
    print("   largest |Im(dc, dd, de)| on the 4 kernel directions:", mp.nstr(worst, 3))
    good = (max(abs(x) for x in f) < mp.mpf(10) ** -30 and sv[4] > mp.mpf(10) ** -3
            and sv[5] / sv[0] < mp.mpf(10) ** -25 and worst < mp.mpf(10) ** -15)
    ok = ok and good
print("AS EXPECTED" if ok else "CHECK THIS RUN")
sys.exit(0 if ok else 1)
