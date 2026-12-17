"""verify_centre_sym.py -- exact (sympy) checks for the centre of Step 6, written independently of verify_centre.py.

General cubic Q(T) = 2T^3 + a2 T^2 + 2 b2 T + e0 (complex or real coefficients, multiple roots allowed),
T* = -a2/2, K^2 = Q(T*).  K is kept as a symbol and e0 is eliminated by e0 = K^2 - (Q - e0)(T*), so that
K^2 = Q(T*) holds identically.  General scaling: the pair (c f1, f2/c) enters only through
    N = c^2 f1^2 + f2^2/c^2,  M = c^2 f1^2 - f2^2/c^2,   N^2 - M^2 = 4 Pi^2 = 4 (T - T*)^2 / K^2,
    N' = (T' N + K M)/(T - T*),  M' = (T' M + K N)/(T - T*)      (from f_j'/f_j = (T' +- K)/(2(T - T*))).

S0  consistency: T'^2 - 2 y y'' + 4 T y^2 = K^2 for y = T - T*  (the Bloch product has Wronskian 1)
S1  N'^2 - 2 N N'' + 4 T N^2 = -4  and the bilinear relation N'T' - N Q'(T)/2 - E (T - T*) = 0
S2  E' = -2 T' N for E = N'' - 4 T N
S3  SPHERICITY, all theta: Dt(t, theta) := N + E/(T(t) - V(theta)), V'^2 = -Q(V), satisfies the Liouville
    equation  D (D_tt + D_thth) - D_t^2 - D_th^2 = 4.  (With D = N, D_theta = 0 on theta = 0 this identifies
    Dt with D of the pair by Cauchy-Kovalevskaya; then E D_t = -T' D^2 + E N' + T' N^2 for all theta.)
S4  Riccati form: E Dt_t + T' Dt^2 - (E N' + T' N^2) = 0 identically in V
S5  frame on the axis: e1' = (2/N) nu, nu' = -(2/N) e1, for e1 = (-M, 0, 2 Pi)/N, nu = (2 Pi, 0, M)/N
S6  Lemma M (c): C = X + a e1 + b nu, a = E/(2T'), b = -(N'E + T'N^2)/(4T'):  C_1' = 0, C_3' = -K a^2
S7  Lemma M (d): (R^2)' = -a (N + 2 K a (c - X3)),  R^2 = a^2 + b^2
S8  second derivation of a: a = -N E / E'
S9  control: a wrong formula (c' = -K a^2/2) must fail
"""
import sympy as sp

T, p, N, M, K, V, v, a2, b2 = sp.symbols('T p N M K V v a2 b2')
Ts = -a2 / 2
Q0 = lambda x: 2 * x**3 + a2 * x**2 + 2 * b2 * x
e0 = K**2 - Q0(Ts)
Q = lambda x: Q0(x) + e0
dQ = lambda x: 6 * x**2 + 2 * a2 * x + 2 * b2

y = T - Ts
Np = (p * N + K * M) / y
Mp = (p * M + K * N) / y


def dt(ex):
    return sp.diff(ex, T) * p + sp.diff(ex, p) * dQ(T) / 2 + sp.diff(ex, N) * Np + sp.diff(ex, M) * Mp


def dth(ex):
    return sp.diff(ex, V) * v + sp.diff(ex, v) * (-dQ(V) / 2)


def reduce0(ex):
    """numerator of ex reduced modulo p^2 = Q(T), v^2 = -Q(V), M^2 = N^2 - 4 y^2/K^2 ; returns 0 iff identity"""
    num, den = sp.fraction(sp.together(ex))
    num = sp.expand(num)
    for _ in range(40):
        P = sp.Poly(num, p, v, M)
        new = 0
        changed = False
        for (i, j, k), co in P.terms():
            term = co
            if i >= 2 or j >= 2 or k >= 2:
                changed = True
            term *= Q(T)**(i // 2) * p**(i % 2)
            term *= (-Q(V))**(j // 2) * v**(j % 2)
            term *= (N**2 - 4 * y**2 / K**2)**(k // 2) * M**(k % 2)
            new += term
        num = sp.expand(sp.fraction(sp.together(new))[0])
        if not changed:
            break
    return sp.simplify(num)


res = []


def check(name, ex, expect_zero=True):
    r = reduce0(ex)
    ok = (r == 0) == expect_zero
    res.append(ok)
    print(f"{name:4s} {'ok  ' if ok else 'FAIL'}  {'= 0' if r == 0 else '!= 0'}")


Pi = -y / K
# S0
check('S0', p**2 - 2 * y * dQ(T) / 2 + 4 * T * y**2 - K**2)
Npp = dt(Np)
E = Npp - 4 * T * N
# S1
check('S1a', Np**2 - 2 * N * Npp + 4 * T * N**2 + 4)
check('S1b', Np * p - N * dQ(T) / 2 - E * y)
# S2
check('S2', dt(E) + 2 * p * N)
# S3  Liouville for N + E/(T - V)
Dt = N + E / (T - V)
L = Dt * (dt(dt(Dt)) + dth(dth(Dt))) - dt(Dt)**2 - dth(Dt)**2 - 4
check('S3', L)
# S4
check('S4', E * dt(Dt) + p * Dt**2 - (E * Np + p * N**2))
# S5
e1 = sp.Matrix([-M, 0, 2 * Pi]) / N
nu = sp.Matrix([2 * Pi, 0, M]) / N
for i in (0, 2):
    check(f'S5{"ab"[i // 2]}', dt(e1[i]) - 2 * nu[i] / N)
    check(f'S5{"cd"[i // 2]}', dt(nu[i]) + 2 * e1[i] / N)
check('S5e', e1.dot(e1) - 1)
# S6
a = E / (2 * p)
b = -(Np * E + p * N**2) / (4 * p)
V1 = (N / 2) * e1[0] + dt(a * e1[0] + b * nu[0])
V3 = (N / 2) * e1[2] + dt(a * e1[2] + b * nu[2])
check('S6a', V1)
check('S6b', V3 + K * a**2)
# S7
cmX3 = a * e1[2] + b * nu[2]
check('S7', dt(a**2 + b**2) + a * (N + 2 * K * a * cmX3))
# S8
check('S8', a + N * E / dt(E))
# S9 control
check('S9', V3 + K * a**2 / 2, expect_zero=False)
# S10: the sphere condition lambda^2 + a lambda_t + b = 0 for Dt, all theta
check('S10', Dt**2 / 4 + a * dt(Dt) / 2 + b)
# S11: D_theta = 2 a Im T is equivalent (given Im T = -lambda_{t theta}/(2 lambda)) to
#      d_theta [ lambda_t + (lambda^2 + b)/a ] = 0 ; here directly: lambda_{t theta} = -2 lambda lambda_theta / a
check('S11', dth(dt(Dt)) / 2 + 2 * (Dt / 2) * (dth(Dt) / 2) / a)

print('all pass' if all(res) else 'SOME FAIL', f'({sum(res)}/{len(res)})')
