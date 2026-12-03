#!/usr/bin/env python3
"""Build _data/atlas/designs.csv and assets/atlas/spherical-design-24.svg from the Discrepancy repository.

usage: python3 _scripts/designs_import.py /path/to/Discrepancy
Reads capdisc/export/sphere/d3/spherical_design/n*/observations.json and capdisc/designs/literature/hs_tau_table.json.
One row per N = 1..40: the first record of each N (the one with the 40-digit refinement when present).
Adds an independent check not in the source repository: the Legendre sums  sum_ij P_k(x_i.x_j) / N^2, k = 1..t.
"""
import csv, glob, json, sys, os
import numpy as np
from numpy.polynomial import legendre as L

root = sys.argv[1]
exp = os.path.join(root, 'capdisc/export/sphere/d3/spherical_design')
tab = {r['N']: r for r in json.load(open(os.path.join(root, 'capdisc/designs/literature/hs_tau_table.json')))['rows']}
here = os.path.dirname(os.path.abspath(__file__))
site = os.path.join(here, '..')

def leg_resid(X, t):
    G = np.clip(X @ X.T, -1, 1)
    n = len(X)
    return max([abs(L.legval(G, [0] * k + [1]).sum()) / n**2 for k in range(1, t + 1)] or [0.0])

rows = []
for N in range(1, 41):
    obs = json.load(open(f'{exp}/n{N}/observations.json'))['observations']
    tt = tab[N]
    if not obs:
        rows.append(dict(N=N, t='', tau=tt['tau'], level='', group='', n_found=0, min_angle='', resid='', hp_resid='',
                         status='computed', label='not found at τ(N) by this search', table_code=tt['proof_code']))
        continue
    r = obs[0]
    X = np.array(r['X'])
    v0 = [v for v in r['value'] if v['level'] == 0][0]['value']
    hp = [v for v in r['value'] if v['level'] == 1]
    t = r['strength']
    lr = leg_resid(X, t) if t else 0.0
    assert max(v0, lr) < 1e-11
    ma = r['invariants']['min_angle_deg']
    rows.append(dict(N=N, t=t, tau=tt['tau'], level=1 if hp else 0, group=r['symmetry']['group'], n_found=len(obs),
                     min_angle=('' if N == 1 else f'{ma:.4f}'), resid=f'{max(v0, lr):.1e}',
                     hp_resid=(f"{float(hp[0]['value']):.0e}" if hp else ''),
                     status='computed', label=('high precision' if hp else 'numerical'), table_code=tt['proof_code']))
with open(os.path.join(site, '_data/atlas/designs.csv'), 'w', newline='\n', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator='\n')
    w.writeheader(); w.writerows(rows)

# icon: orthographic view of the 24-point 7-design (octahedral group), points on the near side solid
r = json.load(open(f'{exp}/n24/observations.json'))['observations'][0]
X = np.array(r['X'])
c, s = np.cos(0.5), np.sin(0.5); Rz = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
c, s = np.cos(-1.0), np.sin(-1.0); Rx = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
Y = X @ (Rx @ Rz).T
out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.1 -1.1 2.2 2.2" width="400" height="400">',
       '<rect x="-1.1" y="-1.1" width="2.2" height="2.2" fill="#fff"/>',
       '<circle r="1" fill="#f3f3f3" stroke="#555" stroke-width="0.01"/>']
for x, y, z in sorted(Y.tolist(), key=lambda p: p[2]):
    near = z >= 0
    out.append(f'<circle cx="{x:.4f}" cy="{-y:.4f}" r="0.045" fill="{"#1b3a8a" if near else "#9aa7cf"}"/>')
out.append('</svg>')
open(os.path.join(site, 'assets/atlas/spherical-design-24.svg'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print(len(rows), 'rows')
