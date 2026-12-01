"""Meshes and entry pages for the strips of TR-2026-1 that are not annuli in the ball (Table 1, rows 2, 9, 10, 11).

    python3 _scripts/strips_build.py --archive <computations>/families

The meshes are computed in double precision (level 0) from the report's formulas (see strips_geom.py); each page lists the
checks of its own mesh: the edges on the unit sphere, the centre found from both edges, the period map for the duals.
"""
import sys, json, pathlib, argparse, numpy as np
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent
sys.path.insert(0, str(HERE))
from strips_geom import *
ap = argparse.ArgumentParser(); ap.add_argument('--archive', required=True, help="the folder families/ of TR-2026-1's computations.zip")
ARCH = ap.parse_args().archive
sys.path.insert(0, ARCH + '/E')


def finish(rec, Y, R, invert=False):
    """Y: (rows, cols, 3) relative to the centre. Points farther than R from the centre are cut away (None)."""
    rho = np.linalg.norm(Y, axis=-1)
    if R <= 1: R = 1 + 1e-6                                   # a surface in the ball: keep its edges
    rec['edge_err'] = float(np.nanmax(np.abs(rho[:, [0, -1]] - 1)))
    inner = rho[:, 1:-1]
    rec['interior_min'] = float(np.nanmin(inner)); rec['interior_max_shown'] = float(np.nanmax(np.where(inner <= R, inner, np.nan)))
    rec['cut'] = int(np.sum(~(rho <= R)))
    rec['extent'] = R if R > 1.001 else 1.0
    G = [[(None if not (rho[i, j] <= R) else [round(float(v), 3) for v in Y[i, j]]) for j in range(Y.shape[1])] for i in range(Y.shape[0])]
    rec['grid'] = G
    if invert:                                                # inversion in the unit sphere about the centre: the planar ends go to 0
        with np.errstate(divide='ignore', invalid='ignore'):
            W = Y/(rho**2)[..., None]
        W[np.isinf(rho)] = 0.0
        rec['inverted_max'] = float(np.nanmax(np.linalg.norm(W[:, 1:-1], axis=-1)))
        rec['grid_inv'] = [[(None if not np.all(np.isfinite(W[i, j])) else [round(float(v), 3) for v in W[i, j]]) for j in range(W.shape[1])] for i in range(W.shape[0])]
    return rec


out = {}
ks = kappa_even(1.996); k2 = kappa_even(4.963); ko1 = kappa_odd(3.552); nu = nu_const()
NT, NTH = 28, 241

# ---- rows 2 and 9: closed forms (Sol)
for sid, kap, s0, L, R in [('soliton', ks, 0.0, 3.2, 1.0), ('pole-kappa2', k2, 0.0, 2.4, 1.6),
                           ('pole-kappa-o1', ko1, np.pi/(2*ko1), 2.4, 1.6), ('pole-twins', ks, np.pi/ks, 3.2, 1.6)]:
    c = kap*MU; m = Sol(c, s0); t0 = s0/(2*MU)
    t = np.linspace(t0 - SCC, t0 + SCC, NT); th = np.linspace(-L, L, NTH)
    Z = t[None, :] + 1j*th[:, None]; X = m.X(Z)
    cu, su = centre_from_edge(m, X[:, -1], Z[:, -1], +1); cl, sl = centre_from_edge(m, X[:, 0], Z[:, 0], -1)
    poles = [float((2*j + 1)*m.omega) for j in range(-6, 6) if t0 - SCC < (2*j + 1)*m.omega < t0 + SCC]
    rec = dict(id=sid, kappa=float(kap), c=float(c), logp=float(s0), t=[float(t[0]), float(t[-1])], theta=[-L, L],
               centre=cu.tolist(), centre_spread=float(max(su, sl, np.abs(cu - cl).max())), poles_t=poles)
    out[sid] = finish(rec, X - cu, R)

# ---- row 10: csch end point (closed form), two theta-periods
m = Csch(nu); k = nu*MU; P = np.pi/k
t = np.linspace(-SCC, SCC, NT); th = np.linspace(-0.5*P, 1.5*P, NTH); Z = t[None, :] + 1j*th[:, None]; X = m.X(Z)
cu, su = centre_from_edge(m, X[:, -1], Z[:, -1], -1); cl, sl = centre_from_edge(m, X[:, 0], Z[:, 0], +1)
Y0 = m.X(t + 0.3j) - cu; Y1 = m.X(t + 1j*(0.3 + P)) - cu                  # the period map theta -> theta + P
phi = np.angle(np.mean(np.exp(1j*(np.arctan2(Y1[:, 1], Y1[:, 0]) - np.arctan2(Y0[:, 1], Y0[:, 0])))))
out['csch-end'] = finish(dict(id='csch-end', nu=float(nu), period=float(P), theta=[-0.5*P, 1.5*P], centre=cu.tolist(),
                              period_rotation=float((phi/(2*np.pi)) % 1), period_z_err=float(np.abs(Y0[:, 2] - Y1[:, 2]).max()),
                              centre_spread=float(max(su, sl, np.abs(cu - cl).max())), poles=[[0.0, 0.0], [0.0, float(P)]]), X - cu, 1.6, invert=True)

# ---- row 11: Crum strips (integrated)
for sid, seeds, sgn, th_win, R in [('nu-train', [(ks*MU, 0, 0), (1j*nu*MU, 0j, 0)], -1, (-6.4, 6.4), 1.6),
                                   ('multisoliton', [(ks*MU, 0, 0), (k2*MU, 0.7j, 1)], +1, (-3.0, 3.0), 1.6)]:
    st = Crum(seeds); th = np.linspace(th_win[0], th_win[1], NTH)
    # poles: zeros of the Wronskian of the seeds; no column may pass within a quarter spacing of one
    from scipy.optimize import minimize
    tg = np.linspace(-SCC, SCC, 81); thg = np.linspace(th_win[0], th_win[1], 801)
    Wg = np.abs(st.W((tg[None, :] + 1j*thg[:, None]).ravel())).reshape(len(thg), len(tg))
    poles = []
    from scipy.ndimage import minimum_filter
    loc = (Wg == minimum_filter(Wg, size=5)) & (Wg < 0.2*np.median(Wg))
    for i0, j0 in zip(*np.where(loc)):
        r = minimize(lambda v: abs(st.W(np.array([v[0] + 1j*v[1]]))[0]), [tg[j0], thg[i0]], method='Nelder-Mead', options=dict(xatol=1e-12, fatol=1e-15))
        if r.fun < 1e-10 and -SCC < r.x[0] < SCC and not any(abs(r.x[0] - q[0]) + abs(r.x[1] - q[1]) < 1e-6 for q in poles):
            poles.append([float(r.x[0]), float(r.x[1])])
    t = np.linspace(-SCC, SCC, NT); h = t[1] - t[0]
    for q in poles:
        for jj in range(1, NT - 1):
            if abs(t[jj] - q[0]) < 0.25*h:
                t[jj] = q[0] + (0.3*h if t[jj] >= q[0] else -0.3*h)
    th_ref = th[0] + 0.5*(th[1] - th[0])
    X = X_by_integration(st, t, th, th_ref)
    Z = t[None, :] + 1j*th[:, None]
    cu, su = centre_from_edge(st, X[:, -1], Z[:, -1], sgn); cl, sl = centre_from_edge(st, X[:, 0], Z[:, 0], -sgn)
    out[sid] = finish(dict(id=sid, seeds=[[str(c), str(a), p] for c, a, p in seeds], edge_type_upper='upper' if sgn > 0 else 'lower (reversed)', poles=poles,
                           theta=list(map(float, th_win)), centre=cu.tolist(), centre_spread=float(max(su, sl, np.abs(cu - cl).max()))), X - cu, R, invert=(sid == 'nu-train'))

# ---- row 10: exterior duals (genus one, families/E/ext_geom.grid), n periods
from ext_g1 import floquet
from ext_geom import grid, centre
d = json.load(open(ROOT / '_data/atlas/annuli_params.json'))
rows = d if isinstance(d, list) else d.get('rows') or d.get('annuli') or list(d.values())
for rid, (mm, n) in [('fhm-3-5', (3, 5)), ('fhm-4-7', (4, 7)), ('fhm-5-8', (5, 8)), ('fhm-7-12', (7, 12))]:
    p = [r for r in rows if isinstance(r, dict) and r.get('id') == rid][0]['params']
    r1, S2, P2, S = p['r1'], p['S2'], p['P2'], p['S']
    mF, Lam, w = floquet(r1, S2, P2); lp = -np.log(abs(mF)); a, b = w - S, w + S
    per = max(12, int(round(240/n)))
    G = grid(r1, S2, P2, lp, a, b, nt=NT + 1, nth=per + 1)           # even column count: no column on t = omega
    C = G['C']; c, _, _ = centre(C, lp, a, 0.0, 1); Y1 = G['X'] - c
    ok = np.linalg.norm(Y1[0], axis=-1) < 5
    phi = np.angle(np.mean(np.exp(1j*(np.arctan2(Y1[-1, ok, 1], Y1[-1, ok, 0]) - np.arctan2(Y1[0, ok, 1], Y1[0, ok, 0])))))
    parts = []
    for q in range(n):
        cq, sq = np.cos(q*phi), np.sin(q*phi); Rz = np.array([[cq, -sq, 0], [sq, cq, 0], [0, 0, 1]])
        parts.append((Y1 @ Rz.T)[:-1] if q < n - 1 else (Y1 @ Rz.T))
    Y = np.concatenate(parts, axis=0)
    sid = 'dual-' + rid[4:]
    out[sid] = finish(dict(id=sid, of=rid, rot=f'{mm}/{n}', r1=r1, omega=float(w), S=float(S), logp=float(lp),
                           period_rotation=float((phi/(2*np.pi)) % 1), centre=c.tolist()), Y, 1.45, invert=True)

for k_, v in out.items():
    print(k_, {x: v[x] for x in v if x not in ('grid',)}, 'rows', len(v['grid']), 'cols', len(v['grid'][0]))
D = out


# ---------------------------------------------------------------- entry pages

NORMAL = ("Normal form [TR-2026-1, §1]: $$\\zeta=t+i\\theta$$, $$f''=Tf$$, $$f_1f_2'-f_1'f_2=1$$, "
          "$$\\Phi=\\tfrac12(f_2^2-f_1^2,\\,i(f_1^2+f_2^2),\\,2f_1f_2)$$, $$X=\\operatorname{Re}\\int\\Phi\\,d\\zeta$$; "
          "the free boundary is on the unit sphere about the centre, at the two edges of the strip.")

COMMON_STATUS = " The 3D view is computed for this page in double precision (level 0) from the report's formulas."

P = {
 'soliton': dict(slug='strip-soliton', meta='annuli/strip-soliton', title='Soliton strip', level=2, value_name='relative rotation of the ends',
   value='4 arctan κ* = 4.42554',
   status="Proved by hand in TR-2026-1, Theorem 16; κ* = 1.99618372911267… enclosed in a ball of radius ≤ 4·10⁻³⁰ (level 2, archive row2/); 4 arctan κ* is a closed form.",
   values=[(2, 'proved (TR-2026-1, Theorem 16; κ* at level 2)', 'κ* = 1.9961837291126709, x* = κ*σ* = 2.3947789818465015'),
           (3, 'closed form', 'relative rotation of the two ends 4 arctan κ* = 4.42554')],
   props=[('closed', 'no: not periodic in θ'), ('ends', 'both asymptotic to the critical catenoid'), ('poles', '0'),
          ('in the ball', 'yes'), ('edges', 'both free boundary on one unit sphere')],
   param="Potential $$T=\\mu^2+2c^2\\sec^2(c\\zeta)$$, $$c=\\kappa^*\\mu$$, $$\\mu=\\mu_{cc}$$, pair with $$\\log p=0$$, strip $$\\lvert t\\rvert\\le S_{cc}=0.8140905474$$; closed-form primitives (TR-2026-1).",
   src='TR-2026-1, Table 1 row 2; Theorem 16; Appendix A'),
 'pole-kappa2': dict(slug='strip-pole-kappa2', meta='annuli/strip-pole', title='Pole branch, κ₂', level=1, value_name='κ₂', value='4.9632379215815872',
   status="Exact interior edges and the persistence of the poles along the branch: proved by hand (TR-2026-1, A.5, B.2, Theorem 25(iv), Lemma pole); branch data at level 1 (28–36 digits).",
   values=[(1, 'computed (TR-2026-1, 28–36 digits)', 'κ₂ = 4.9632379215815872; branch δ² ∈ [−28.5, 507], r₁ ∈ [27.07, 30.81], S/ω_r ∈ [1.8952, 1.8968]')],
   props=[('closed', 'no'), ('ends', 'embedded planar ends at the poles'), ('poles', '2'), ('in the ball', 'no: it leaves the ball near the ends'), ('edges', 'interior edges, exact')],
   param="Potential $$T=\\mu^2+2c^2\\sec^2(c\\zeta)$$ with $$c=\\kappa_2\\mu$$ (an even zero), pair with $$\\log p=0$$, strip $$\\lvert t\\rvert\\le S_{cc}$$; poles at $$t=\\pm\\pi/(2c)$$, $$\\theta=0$$. Shown: the member at the start of the branch (row 9(a)).",
   src='TR-2026-1, Table 1 row 9(a)'),
 'pole-kappa-o1': dict(slug='strip-pole-kappa-o1', meta='annuli/strip-pole', title='Pole branch, κₒ₁', level=1, value_name='κₒ₁', value='3.5521113716419631',
   status="As row 9(a): exact interior edges and persistence of the poles, proved by hand; κₒ₁ at level 1.",
   values=[(1, 'computed (TR-2026-1)', 'κₒ₁ = 3.5521113716419631, a zero of F_o = (x² + σ*² − 2) cos x − 2x sin x, x = κσ* (next: κₒ₂ = 6.3300687381653942)')],
   props=[('closed', 'no'), ('ends', 'embedded planar ends at the poles'), ('poles', '1'), ('in the ball', 'no: it leaves the ball near the ends'), ('edges', 'interior edges, exact')],
   param="Potential $$T=\\mu^2+2c^2\\sec^2(c\\zeta)$$ with $$c=\\kappa_{o1}\\mu$$ (an odd zero), pair rescaled by $$p=e^{s_0}$$, $$s_0=\\pi/(2\\kappa_{o1})$$, strip $$t_0-S_{cc}\\le t\\le t_0+S_{cc}$$, $$t_0=s_0/(2\\mu)$$.",
   src='TR-2026-1, Table 1 row 9(b)'),
 'pole-twins': dict(slug='strip-pole-twins', meta='annuli/strip-pole', title='Pole-centred twin of the soliton strip', level=None, value_name='poles', value='≥ 1',
   status="Exact edges: proved by hand (as row 9).",
   values=[],
   props=[('closed', 'no'), ('ends', 'planar ends'), ('poles', '≥ 1 (one in the window shown)'), ('in the ball', 'no'), ('edges', 'exact')],
   param="The soliton potential $$T=\\mu^2+2c^2\\sec^2(c\\zeta)$$, $$c=\\kappa^*\\mu$$, with the pair rescaled by $$p=e^{s_0}$$, $$s_0=\\pi/\\kappa^*$$: the strip is centred at the pole $$t=\\pi/(2c)$$ (TR-2026-1, row 2, Relations).",
   src='TR-2026-1, Table 1 row 9(c)'),
 'multisoliton': dict(slug='strip-multisoliton', meta='annuli/strip-multisoliton', title='Multi-soliton (Crum) strips', level=3, value_name='shown', value='Nₛ = 2',
   status="Every member of the explicit family: exact edges for all phases, and at least one pole for pairs (TR-2026-1, Theorem 25 and its corollary; step (ii) computer-assisted, level 3). Pole counts for Nₛ ≥ 3 at level 0.",
   values=[(3, 'proved (Theorem 25; step (ii) computer-assisted)', 'exact edges for all phases; at least one pole for pairs'),
           (0, 'computed (TR-2026-1)', 'pole count ≥ Nₛ − 1 for Nₛ ≥ 3; residuals ≤ 6·10⁻³² (level 1)')],
   props=[('closed', 'no: not periodic in θ'), ('poles', '≥ 1 for pairs; ≥ Nₛ − 1 for Nₛ ≥ 3'), ('in the ball', 'no: pairs have a pole'), ('edges', 'both exact for all phases')],
   param="$$T_{N_s}=\\mu^2-2\\,\\frac{d^2}{d\\zeta^2}\\log W(\\varphi_1,\\dots,\\varphi_{N_s})$$, seeds $$\\varphi_j=\\cos(c_j(\\zeta-a_j)-p_j\\pi/2)$$, $$c_j=\\kappa_j\\mu$$ with $$\\kappa_j$$ distinct zeros of the dispersion relations; $$f_\\mp=W(\\varphi_1,\\dots,\\varphi_{N_s},e^{\\mp\\mu\\zeta})/W(\\varphi_1,\\dots,\\varphi_{N_s})$$, normalised to Wronskian 1. Shown: $$N_s=2$$, seeds $$\\kappa^*$$ (cos, $$a=0$$) and $$\\kappa_2$$ (sin, $$a=0.7i$$), the report's example (b).",
   src='TR-2026-1, Table 1 row 11; (N4); Theorem 25'),
 'nu-train': dict(slug='strip-nu-train', meta='annuli/strip-nu-train', title='Mixed ν-train', level=1, value_name='phase shift across the soliton', value='2 arctan(κ*/ν)/(νμ) = 1.67457',
   status="Edges exact (reversed): proved by hand, TR-2026-1, Theorem 25. Not periodic in θ: it is the κ*-soliton on the train of the seed cosh νμζ, as corrected in TR-2026-1v2 (row 11); poles and phase shift at level 1.",
   values=[(1, 'computed (TR-2026-1v2, 40 digits)', 'poles on t = 0 at θ = 0, ±2.00558, ±4.84368, ±7.68416, …: the zeros of ν sin(νμθ) cosh(κ*μθ) + κ* sinh(κ*μθ) cos(νμθ); the spacing tends to π/(νμ) = 2.84048 exponentially'),
           (1, 'computed (TR-2026-1v2)', 'phase shift of the train across the soliton 2 arctan(κ*/ν)/(νμ) = 1.67457')],
   props=[('closed', 'no: not periodic in θ'), ('ends', 'as θ → ±∞ it tends to the csch strip (the end point of row 10) translated in θ'),
          ('poles', 'on t = 0 (values above)'), ('in the ball', 'no'), ('edges', 'reversed edges')],
   param="Crum dressing of the catenoid by the seeds $$\\cos(\\kappa^*\\mu\\zeta)$$ and $$\\cosh(\\nu\\mu\\zeta)$$ (phase $$\\theta_0=0$$), $$\\lambda=\\mu^2(1-\\nu^2)<0$$; the edge at $$t=S_{cc}$$ is of lower type and the edge at $$t=-S_{cc}$$ of upper type. The seed $$\\cosh\\nu\\mu\\zeta$$ alone gives the end point of row 10, translated by $$\\pi/(2\\nu\\mu)$$ in $$\\theta$$.",
   src='TR-2026-1v2, Table 1 row 11 (corrected); TR-2026-1, Theorem 25'),
 'csch-end': dict(slug='strip-csch-end', meta='annuli/strip-csch', title='csch end point of the exterior duals', level=2, value_name='ν', value='1.5010523490284370',
   status="Both edges exact: proved by hand ((N6), Theorem 25(iv)); outside the ball at level 2.",
   values=[(2, 'proved ((N6); interval test)', 'outside the ball'), (3, 'closed form', 'f₁,₂ ∝ (μ ± c_ν coth c_ν ζ) e^{∓μζ}, |t| < S_cc')],
   props=[('closed', 'no; periodic in θ, period π/(νμ) = 2.84048 (TR-2026-1v2, row 10)'), ('ends', 'a planar end in each θ-period'), ('poles', '1 per θ-period, at t = 0'), ('in the ball', 'no: outside the ball (level 2)'), ('edges', 'both exact')],
   param="Potential $$T=\\mu^2+2c_\\nu^2\\operatorname{csch}^2(c_\\nu\\zeta)$$, $$c_\\nu=\\nu\\mu$$, strip $$\\lvert t\\rvert\\le S_{cc}$$; θ-period $$\\pi/c_\\nu$$; closed-form primitives.",
   src='TR-2026-1v2, Table 1 row 10; (N6)'),
}
for r, n, ends in [('3-5', 5, 5), ('4-7', 7, 7), ('5-8', 8, 8), ('7-12', 12, 12)]:
    rot = r.replace('-', '/')
    P['dual-' + r] = dict(slug='dual-' + r, meta='annuli/dual', title=f'Exterior dual {rot}', level=2, value_name='rot', value=rot,
        status=f"Closed, with {n} planar ends, outside the closed ball: proved (computer-assisted, level 2), TR-2026-1, (N6); edge residuals ≤ 1.9·10⁻³³ (level 1).",
        values=[(2, 'proved (computer-assisted; TR-2026-1, (N6))', f'closed after n = {n} periods, rot = {rot}; outside the closed ball'),
                (1, 'computed (TR-2026-1)', 'edge residuals ≤ 1.9·10⁻³³')],
        props=[('closed', f'yes, rot = {rot}'), ('ends', f'{ends} planar ends, one per period'), ('poles', str(n)), ('in the ball', 'no: outside the closed ball'),
               ('edges', 'exterior edges on one unit sphere'), ('immersed', 'yes, not embedded: the ends cross')],
        param=None, src='TR-2026-1, Table 1 row 10; (N6) table', annulus=f'/atlas/minimal-annuli/fhm-{r}/')

SKIP = set()
order = ['soliton', 'pole-kappa2', 'pole-kappa-o1', 'pole-twins', 'multisoliton', 'nu-train', 'dual-3-5', 'dual-4-7', 'dual-5-8', 'dual-7-12', 'csch-end']


def j(x): return json.dumps(x, ensure_ascii=False)


shown = [s_ for s_ in order if s_ not in SKIP]
for k, sid in enumerate(shown):
    p, d = P[sid], D[sid]
    url = f"/atlas/minimal-annuli/{p['slug']}/"
    vals = [dict(level=l, label=lab, text=txt) for l, lab, txt in p['values']]
    props = [dict(name=n, value=v, level=None, label='cited; ' + p['src'].split(',')[0]) for n, v in p['props']]
    props += [dict(name='free boundary edges, this mesh: max ||X − c| − 1|', value=f"{d['edge_err']:.1e}", level=0, label='computed'),
              dict(name='least |X − c| away from the edges, this mesh', value=f"{d['interior_min']:.4f}", level=0, label='computed')]
    if 'period_rotation' in d:
        props.append(dict(name='one θ-period turns the surface about the vertical axis by 2π ×', value=f"{d['period_rotation']:.10f}", level=0, label='computed'))
    if 'centre_spread' in d:
        props.append(dict(name='centre found from both edges, agreement', value=f"{d['centre_spread']:.1e}", level=0, label='computed'))
    if sid.startswith('dual'):
        param = (NORMAL + f" The genus-one potential of the inner-band annulus {p['value']} ([its entry]({p['annulus']})), with the pair translated by $$\\omega_r={d['omega']:.9f}$$: "
                 f"$$\\log p={d['logp']:.9f}$$, strip $$\\omega_r-S\\le t\\le\\omega_r+S$$, $$S={d['S']:.9f}$$, $$r_1={d['r1']:.12f}$$.")
        window = f"all {p['value'].split('/')[1]} θ-periods (the surface closes up)"
    else:
        param = NORMAL + ' ' + p['param']
        th = d['theta']; window = f"θ from {th[0]:.2f} to {th[1]:.2f}".replace('-', '−')
    cut = f"; points farther than {d['extent']} from the centre are cut away (planar ends)" if d['extent'] > 1 else ""
    surf = dict(type='grid', X=d['grid'])
    if d['extent'] > 1:
        Gn = np.array([[v if v else [np.nan]*3 for v in row] for row in d['grid']], float)
        el = np.r_[np.linalg.norm(np.diff(Gn, axis=0), axis=-1).ravel(), np.linalg.norm(np.diff(Gn, axis=1), axis=-1).ravel()]
        surf['maxEdge'] = round(float(min(0.35, 8*np.nanmedian(el))), 3)
    scene = dict(surface=surf, extent=d['extent'],
                 **({'inverted': dict(type='grid', X=d['grid_inv'])} if 'grid_inv' in d else {}),
                 alt=f"{p['title']}: drag or use the arrow keys to rotate; the free boundary in red")
    fm = {
        'layout': 'atlas-entity', 'atlas': 'annuli', 'eid': f"annuli/{p['slug']}", 'meta_default': p['meta'], 'title': p['title'],
        'subtitle': 'not an annulus in the ball', 'permalink': url, 'level': p['level'], 'status_override': 'proved',
        'status_text': p['status'] + COMMON_STATUS, 'value_name': p['value_name'], 'value': p['value'], 'values': vals,
        'properties': props, 'parametrization': param, 'scene': scene,
        'scene_note': f"the free boundary curves in red; shown: {window}{cut}" + (
            ". Inverted: the image under inversion in the unit sphere about its centre, x ↦ x/|x|². The inversion fixes the sphere, so the free boundary curves "
            "and the right angle there are kept; it sends every planar end to the centre, so nothing is cut away. The image is not a minimal surface." if 'grid_inv' in d else ""),
        'provenance': {'source': 'TR-2026-1', 'text': f"{p['src']}. Mesh computed for this page by _scripts/strips_build.py in double precision (level 0) from the report's formulas, as implemented in its computations.zip; the checks below are of this mesh."},
        'prev': f"/atlas/minimal-annuli/{P[shown[k - 1]]['slug']}/" if k > 0 else None,
        'next': f"/atlas/minimal-annuli/{P[shown[k + 1]]['slug']}/" if k + 1 < len(shown) else None,
    }
    if fm['level'] is None:
        del fm['level']
    text = "---\n# generated by _scripts/strips_build.py; do not edit. Edit _data/atlas/entity_meta.yml.\n" + "".join(f"{k_}: {j(v)}\n" for k_, v in fm.items()) + "---\n"
    (ROOT / '_atlas_entities/annuli' / f"{p['slug']}.md").write_text(text)
    print(sid, url, len(text))
