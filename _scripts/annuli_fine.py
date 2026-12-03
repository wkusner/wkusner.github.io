import sys, json, math, time, pickle, os, numpy as np
# Recomputes the annuli at high resolution with TR-2026-1's code (the functions of annuli_import.py); used by atlas_web_meshes.py.
# Run from anywhere; paths are set below (cloud session paths, kept for the record).
sys.argv = ['x', '--families', '/home/claude/work/tr1/families']
os.chdir('/tmp/rb')
src = open('/tmp/rb/_scripts/annuli_import.py').read().split('entries = spec["annuli"]')[0]
exec(src)
ROWS, NT = int(os.environ.get('ROWS', 960)), int(os.environ.get('NT', 49))
only = set(sys.argv_only) if False else None
out = {}
want = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
for e in spec['annuli']:
    slug, f, n = e['id'], e['family'], e['n']
    if want and slug not in want: continue
    if f == 'cover' or (f == 'genus2' and e['rot'] not in G2SRC): continue
    t0 = time.time()
    mp_ = f != 'genus2' and e['params'].get('d2', 1.0) < 1e-3
    if bool(os.environ.get('MP')) != mp_: continue
    if mp_:
        X, ch, E = genus_one(e['params'], n, max(24, math.ceil(int(os.environ.get('MPROWS', 240)) / n)), nt=int(os.environ.get('MPNT', 25)))
    elif f == 'genus2':
        X, ch, E = genus_two(e['rot'], n, max(24, math.ceil(ROWS / n)), nt=NT)
    else:
        X, ch, E = genus_one(e['params'], n, max(24, math.ceil(ROWS / n)), nt=NT)
    out[slug] = X
    print(slug, X.shape, f"{time.time()-t0:.0f}s", {k: round(v, 10) for k, v in ch.items() if k in ('edges_on_sphere', 'closing')}, flush=True)
    pickle.dump(out, open(os.environ.get('OUT', '/tmp/annuli_recomputed.pkl'), 'wb'))
