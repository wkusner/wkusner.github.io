"""Web meshes for the Atlas viewer: assets/atlas/meshes/<id>.bin.gz (read by viewer.js, loadMesh).
Little-endian: 'AMSH', u32 ver, nV, nF, nB, nL, f32 scale, u32 rows; u32 tri[3nF]; u32 len[nL]; i16 pos[3nV]; i16 bnd[3nB].
ver 1: a triangle mesh (strips, exterior duals: clipped at the view sphere).  ver 2/3: a closed/open grid of
`rows` rows; the viewer triangulates it and takes the edge columns as the free boundary."""
import sys, os, json, glob, struct, gzip, pickle, numpy as np
sys.argv = [sys.argv[0], '/dev/null']
exec(open('/tmp/w227job2/build_meshes.py').read().split('out = {}')[0])
P = pickle.load(open('/tmp/annuli_page.pkl', 'rb'))
REC = {}
for f in ['/tmp/annuli_recomputed.pkl', '/tmp/annuli_rest.pkl'] + glob.glob('/tmp/annuli_mp_*.pkl'):
    if os.path.exists(f):
        d = pickle.load(open(f, 'rb')); mp_ = '_mp_' in f
        for k, v in d.items(): REC[k] = spline(v, 4, 2) if mp_ else spline(v, 4, 1) if k.startswith('g2-') else np.asarray(v, float)
D = '/tmp/rb/assets/atlas/meshes'; os.makedirs(D, exist_ok=True); tot = 0; src = {}
def write(name, ver, V, F, B, L, rows):
    sc = float(max(np.abs(V).max(), np.abs(B).max() if len(B) else 0)) * 1.0001
    q = lambda X: np.round(np.asarray(X, float).reshape(-1, 3) / sc * 32767).astype('<i2')
    blob = b'AMSH' + struct.pack('<5IfI', ver, len(V), len(F), len(B), len(L), sc, rows) \
        + np.asarray(F, '<u4').tobytes() + np.asarray(L, '<u4').tobytes() + q(V).tobytes() + q(B).tobytes()
    z = gzip.compress(blob, 9, mtime=0); open(f'{D}/{name}.bin.gz', 'wb').write(z); return len(z)
for it in items:
    i = it['id']
    if i.startswith(('strip-', 'dual-')):
        if i.startswith('dual-'):
            W = spline(S[i.replace('-inverted', '')]['W'], 2, 2)
            G, Rc = (W, 1e9) if i.endswith('-inverted') else (inv(W), it['extent'])
        else:
            G, Rc = grid_for(it)
        V, F, E = mesh(np.asarray(G, float), Rc)
        B = np.concatenate(E) if E else np.zeros((0, 3))
        n = write(i, 1, V, F, B, [len(e) for e in E], 0); src[i] = 'formula (clipped mesh)'
    else:
        G = REC.get(i); src[i] = 'formula' if G is not None else 'page grid, splined'
        if G is None: G = spline(P[i], 6 if i.startswith('g2-') else 2, 2)
        closed = np.abs(G[0] - G[-1]).max() < 1e-6
        if closed: G = G[:-1]
        n = write(i, 2 if closed else 3, G.reshape(-1, 3), [], np.zeros((0, 3)), [], G.shape[0])
    tot += n; print(f'{i:28s} {n/1e6:5.2f} MB  {src[i]}', flush=True)
print('total', round(tot / 1e6, 1), 'MB')
