#!/usr/bin/env python3
"""Build the Walleye example library.

Writes, relative to walleye/:
  examples/scenes/<id>.json   scene format version 1 (explicit points, lines, mesh)
  examples/thumbs/<id>.svg    small orthographic drawing at the start view
  examples/manifest.json      list of entries
and refreshes the <noscript> list in examples/index.html between the markers
<!-- noscript:start --> and <!-- noscript:end -->.

Python 3, standard library only. Deterministic: no clocks, fixed seeds.
Every generator asserts a few facts about its own mathematics.
Run:  python3 walleye/tools/make_examples.py
"""
import html
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                       # walleye/
EX = os.path.join(ROOT, 'examples')
SCENES = os.path.join(EX, 'scenes')
THUMBS = os.path.join(EX, 'thumbs')

PI = math.pi
TAU = 2 * math.pi
PHI = (1 + math.sqrt(5)) / 2
MAX_BYTES = 300 * 1024

# ---------------------------------------------------------------- vectors


def add(a, b): return [x + y for x, y in zip(a, b)]
def sub(a, b): return [x - y for x, y in zip(a, b)]
def mul(a, s): return [x * s for x in a]
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def norm(a): return math.sqrt(dot(a, a))
def dist(a, b): return norm(sub(a, b))
def unit(a):
    n = norm(a)
    return [x / n for x in a]
def cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def close(a, b, tol=1e-9): return abs(a - b) <= tol * max(1.0, abs(a), abs(b))


def ok(cond, msg):
    if not cond:
        raise AssertionError(msg)


def r4(x):
    v = round(x, 4)
    return 0.0 if v == 0 else v


def rp(p): return [r4(c) for c in p]


def cube_corners(h=1.0):
    return [[sx * h, sy * h, sz * h] for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]


def pairs_at(points, d, tol=1e-6):
    out = []
    for i in range(len(points)):
        for j in range(i + 1, len(points)):
            if abs(dist(points[i], points[j]) - d) < tol:
                out.append((i, j))
    return out


def min_dist(points):
    return min(dist(points[i], points[j]) for i in range(len(points)) for j in range(i + 1, len(points)))


def seg(a, b, color='ink', width=1.5):
    return {'pts': [rp(a), rp(b)], 'color': color, 'width': width}


def poly(pts, color='ink', width=1.5, closed=False):
    d = {'pts': [rp(p) for p in pts], 'color': color, 'width': width}
    if closed:
        d['closed'] = True
    return d


def arrowhead(tip, direction, size=0.12, color='ink', width=1.5):
    """Four short segments forming an open arrowhead at tip, pointing along direction."""
    d = unit(direction)
    helper = [0, 1, 0] if abs(d[1]) < 0.9 else [1, 0, 0]
    u = unit(cross(d, helper))
    v = cross(d, u)
    out = []
    for w in (u, mul(u, -1), v, mul(v, -1)):
        base = sub(tip, mul(d, size * 1.6))
        out.append(seg(tip, add(base, mul(w, size * 0.7)), color, width))
    return out


# ---------------------------------------------------------------- surfaces


def grid(f, nu, nv, u0, u1, v0, v1, wrap_u=False, wrap_v=False, thumb_curves=10):
    """Parametric grid -> (vertices, faces, curves for thumbnails)."""
    ni = nu if wrap_u else nu + 1
    nj = nv if wrap_v else nv + 1
    verts = []
    for i in range(ni):
        u = u0 + (u1 - u0) * i / nu
        for j in range(nj):
            v = v0 + (v1 - v0) * j / nv
            verts.append(f(u, v))
    def idx(i, j):
        return (i % ni) * nj + (j % nj)
    faces = []
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)
            faces.append([a, b, c])
            faces.append([a, c, d])
    curves = []
    su = max(1, ni // thumb_curves)
    sv = max(1, nj // thumb_curves)
    for i in list(range(0, ni, su)):
        c = [verts[idx(i, j)] for j in range(nj)]
        if wrap_v:
            c.append(c[0])
        curves.append(c)
    for j in list(range(0, nj, sv)):
        c = [verts[idx(i, j)] for i in range(ni)]
        if wrap_u:
            c.append(c[0])
        curves.append(c)
    return verts, faces, curves


def mesh_dict(verts, faces, color='surface', wire=True):
    return {'vertices': [rp(v) for v in verts], 'faces': faces, 'color': color, 'alpha': 1, 'wire': wire}


def mean_curvature(f, u, v, h=1e-3):
    """Mean curvature of a parametric surface by central differences."""
    def p(a, b): return f(a, b)
    fu = mul(sub(p(u + h, v), p(u - h, v)), 1 / (2 * h))
    fv = mul(sub(p(u, v + h), p(u, v - h)), 1 / (2 * h))
    fuu = mul(sub(add(p(u + h, v), p(u - h, v)), mul(p(u, v), 2)), 1 / (h * h))
    fvv = mul(sub(add(p(u, v + h), p(u, v - h)), mul(p(u, v), 2)), 1 / (h * h))
    fuv = mul(sub(add(p(u + h, v + h), p(u - h, v - h)), add(p(u + h, v - h), p(u - h, v + h))), 1 / (4 * h * h))
    n = unit(cross(fu, fv))
    E, F, G = dot(fu, fu), dot(fu, fv), dot(fv, fv)
    L, M, N = dot(fuu, n), dot(fuv, n), dot(fvv, n)
    return (E * N - 2 * F * M + G * L) / (2 * (E * G - F * F))


# ---------------------------------------------------------------- registry

EXAMPLES = []


def example(id, title, category, blurb, credit, tags, level, scene, alt, caption,
            view=None, guides=None, seed=False, tcurves=None):
    sc = {'version': 1, 'id': id, 'title': title, 'alt': alt, 'caption': caption, 'credit': credit}
    sc['view'] = view or {'yaw': 30, 'pitch': 20, 'zoom': 1}
    sc['guides'] = guides or {'sphere': False, 'axes': True, 'floor': True}
    if seed:
        sc['seed'] = True
    sc.update(scene)
    EXAMPLES.append({
        'id': id, 'title': title, 'category': category, 'blurb': blurb, 'credit': credit,
        'tags': tags, 'level': level, 'seed': seed, 'scene': sc, 'tcurves': tcurves or [],
    })


# ================================================================ HISTORICAL

WHEATSTONE = ('Reconstruction after the kind of outline figure Wheatstone published, not a tracing of the plate. '
              'Charles Wheatstone, "Contributions to the physiology of vision. Part the first", '
              'Philosophical Transactions of the Royal Society 128 (1838), 371-394.')


def gen_wheatstone_frustum():
    top_y, bot_y = 0.7, -0.7
    ht, hb = 0.55, 1.0
    top = [[sx * ht, top_y, sz * ht] for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bot = [[sx * hb, bot_y, sz * hb] for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    # the four lateral edges, extended, must meet in one point (the apex of the pyramid)
    apex_y = bot_y + (top_y - bot_y) * hb / (hb - ht)
    for t, b in zip(top, bot):
        s = (apex_y - b[1]) / (t[1] - b[1])
        ok(close(b[0] + s * (t[0] - b[0]), 0.0) and close(b[2] + s * (t[2] - b[2]), 0.0),
           'frustum lateral edges do not meet at the apex')
    ok(all(close(v[1], top_y) for v in top) and all(close(v[1], bot_y) for v in bot), 'frustum faces not planar')
    lines = [poly(top, 'ink', 2, True), poly(bot, 'ink', 2, True)]
    lines += [seg(t, b, 'ink', 2) for t, b in zip(top, bot)]
    example('wheatstone-frustum', 'Frustum of a square pyramid (after Wheatstone, 1838)', 'historical',
            'A square pyramid with its top cut off, drawn as an outline and set to be seen from above, as in Wheatstone\'s first stereoscope figures.',
            WHEATSTONE, ['wheatstone', 'stereoscope', 'wireframe', '1838'], 'intro', {'lines': lines},
            'Two squares joined by four sloping edges: a wide base below and a smaller square above.',
            'Wheatstone drew simple outline solids so that nothing but the difference between the two eyes\' views could suggest depth. This is a reconstruction in that spirit; the proportions are ours.',
            view={'yaw': 25, 'pitch': 55, 'zoom': 1})


def gen_wheatstone_cube():
    c = cube_corners(1.0)
    edges = pairs_at(c, 2.0)
    ok(len(c) == 8 and len(edges) == 12, 'cube counts')
    lines = [seg(c[i], c[j], 'ink', 2) for i, j in edges]
    example('wheatstone-cube', 'A cube in outline (after Wheatstone, 1838)', 'historical',
            'The simplest outline solid, a cube with all twelve edges drawn, of the kind used to show that a flat pair of drawings can give a solid.',
            WHEATSTONE, ['wheatstone', 'stereoscope', 'cube', 'wireframe', '1838'], 'intro', {'lines': lines},
            'The twelve edges of a cube, with no faces filled.',
            'With every edge drawn, the front and back faces are ambiguous in a single view; two views settle which is which. A reconstruction, not a tracing.',
            view={'yaw': 35, 'pitch': 25, 'zoom': 1})


def gen_julesz():
    rng = random.Random(1960)
    n_total = 2600
    half = 1.0
    sq = 0.42            # half side of the hidden square
    shift = 0.14         # how far in front of the field the square floats
    back, front = [], []
    while len(back) + len(front) < n_total:
        x = rng.uniform(-half, half)
        y = rng.uniform(-half, half)
        if abs(x) <= sq and abs(y) <= sq:
            front.append([x, y, shift])
        else:
            back.append([x, y, 0.0])
    ok(all(p[2] == shift for p in front) and all(p[2] == 0 for p in back), 'two depth planes')
    ok(all(abs(p[0]) <= sq and abs(p[1]) <= sq for p in front), 'front dots inside the square')
    pts = front + back
    example('julesz-random-dot', 'Random-dot field with a hidden square (after Julesz)', 'historical',
            'About 2,600 dots on two depth planes: seen from the front the square is invisible, and with both eyes it floats in front of the field.',
            'After Bela Julesz, "Binocular depth perception of computer-generated patterns", Bell System Technical Journal 39 (1960), 1125-1162; '
            'Foundations of Cyclopean Perception (University of Chicago Press, 1971). Dots generated here with a fixed seed.',
            ['julesz', 'random dots', 'cyclopean', 'point cloud'], 'intermediate',
            {'points': [rp(p) for p in pts], 'pointStyle': {'radius': 2.2, 'color': 'ink', 'labels': False}},
            'A square field of scattered dots; a central square of dots lies slightly nearer than the rest.',
            'Julesz made two printed dot fields, identical except that a central square was shifted sideways in one; the square has no outline in either, and appears only when the two are fused. '
            'Here the dots are real points on two depth planes, so turning the scene reveals the step. Start in the front view and use a stereo mode.',
            view={'yaw': 0, 'pitch': 0, 'zoom': 1}, guides={'sphere': False, 'axes': False, 'floor': False})


# ================================================================ EDUCATIONAL

def platonic(kind):
    if kind == 'tetrahedron':
        v = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]
        V, E, F = 4, 6, 4
    elif kind == 'cube':
        v = cube_corners(1)
        V, E, F = 8, 12, 6
    elif kind == 'octahedron':
        v = [[s if k == a else 0 for k in range(3)] for a in range(3) for s in (-1, 1)]
        V, E, F = 6, 12, 8
    elif kind == 'dodecahedron':
        ip = 1 / PHI
        v = cube_corners(1)
        for a in (-1, 1):
            for b in (-1, 1):
                v += [[0, a * ip, b * PHI], [a * ip, b * PHI, 0], [a * PHI, 0, b * ip]]
        V, E, F = 20, 30, 12
    elif kind == 'icosahedron':
        v = []
        for a in (-1, 1):
            for b in (-1, 1):
                v += [[0, a, b * PHI], [a, b * PHI, 0], [b * PHI, 0, a]]
        V, E, F = 12, 30, 20
    else:
        raise ValueError(kind)
    v = [unit(p) for p in v]
    d = min_dist(v)
    edges = pairs_at(v, d)
    ok(len(v) == V and len(edges) == E, '%s: V=%d E=%d' % (kind, len(v), len(edges)))
    ok(V - E + F == 2, 'Euler characteristic of ' + kind)
    ok(all(close(norm(p), 1.0) for p in v), kind + ' vertices at equal radius')
    ok(all(close(dist(v[i], v[j]), d) for i, j in edges), kind + ' equal edge lengths')
    return v, edges


def gen_platonic():
    kinds = ['tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron']
    colors = ['accent', 'ink', 'up', 'low', 'accent']
    lines = []
    for k, (kind, col) in enumerate(zip(kinds, colors)):
        v, edges = platonic(kind)
        ox = (k - 2) * 2.7
        for i, j in edges:
            lines.append(seg(add(v[i], [ox, 0, 0]), add(v[j], [ox, 0, 0]), col, 2))
    example('platonic-solids', 'The five Platonic solids', 'educational',
            'Tetrahedron, cube, octahedron, dodecahedron and icosahedron, left to right, each drawn as its edges inside a unit sphere.',
            'Classical (Euclid, Elements XIII). Vertex coordinates are the standard ones; every solid is checked for equal edge lengths and the Euler relation V-E+F=2.',
            ['platonic', 'polyhedra', 'regular', 'edges'], 'intro', {'lines': lines},
            'Five wireframe solids in a row: a tetrahedron, a cube, an octahedron, a dodecahedron and an icosahedron.',
            'Counts of vertices, edges and faces: 4, 6, 4; 8, 12, 6; 6, 12, 8; 20, 30, 12; 12, 30, 20.',
            view={'yaw': 12, 'pitch': 18, 'zoom': 1})


def gen_cube_diagonals():
    c = cube_corners(1.0)
    edges = pairs_at(c, 2.0)
    diags = [(i, j) for i in range(8) for j in range(i + 1, 8) if close(dist(c[i], c[j]), 2 * math.sqrt(3))]
    ok(len(diags) == 4, 'cube has four space diagonals')
    ok(all(close(norm(add(c[i], c[j])), 0.0) for i, j in diags), 'diagonals pass through the centre')
    lines = [seg(c[i], c[j], 'ink', 1.5) for i, j in edges]
    lines += [seg(c[i], c[j], 'accent', 2.5) for i, j in diags]
    example('cube-diagonals', 'A cube with its four space diagonals', 'educational',
            'The four long diagonals of a cube all cross at its centre, and each is the square root of three times an edge.',
            'Elementary geometry. Edge 2, diagonal 2 times the square root of 3, checked in the build script.',
            ['cube', 'diagonals', 'wireframe'], 'intro', {'lines': lines, 'points': [[0, 0, 0]],
                                                          'pointStyle': {'radius': 4, 'color': 'accent', 'labels': False}},
            'A wireframe cube with four highlighted lines joining opposite corners through the centre.',
            'Opposite corners are joined by the highlighted diagonals; they meet at one point, the centre of the cube.',
            view={'yaw': 30, 'pitch': 22, 'zoom': 1})


def gen_axes_cube():
    L = 1.7
    lines = [seg([0, 0, 0], [L, 0, 0], 'accent', 2.5), seg([0, 0, 0], [0, L, 0], 'up', 2.5), seg([0, 0, 0], [0, 0, L], 'low', 2.5)]
    lines += arrowhead([L, 0, 0], [1, 0, 0], 0.1, 'accent', 2) + arrowhead([0, L, 0], [0, 1, 0], 0.1, 'up', 2) + arrowhead([0, 0, L], [0, 0, 1], 0.1, 'low', 2)
    c = [[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)]
    edges = pairs_at(c, 1.0)
    ok(len(edges) == 12, 'unit cube edges')
    lines += [seg(c[i], c[j], 'ink', 1.2) for i, j in edges]
    ok(cross([1, 0, 0], [0, 1, 0]) == [0, 0, 1], 'x cross y = z (right-handed)')
    example('axes-unit-cube', 'Coordinate axes and the unit cube', 'educational',
            'The x, y and z axes from the origin and the cube with corners at 0 and 1, to get used to which way is which in depth.',
            'Elementary geometry. Right-handed axes with y up, the convention used throughout Walleye.',
            ['axes', 'cube', 'coordinates', 'orientation'], 'intro',
            {'lines': lines, 'points': [[0, 0, 0]], 'pointStyle': {'radius': 4, 'color': 'ink', 'labels': False}},
            'Three coloured axes meeting at a corner of a unit cube.',
            'x is the first axis, y points up, z points toward the viewer in the starting view; x cross y gives z.',
            view={'yaw': 35, 'pitch': 22, 'zoom': 1}, guides={'sphere': False, 'axes': False, 'floor': True})


def gen_helix():
    pitch = 3.4                  # rise per turn for radius 1 (B-DNA: about 3.4 nm per turn, 1 nm radius)
    turns = 2.5
    c = pitch / TAU

    def strand(phase, t):
        return [math.sin(t + phase), c * t, math.cos(t + phase)]
    # exact third derivative of (sin t, ct, cos t) is (-cos t, 0, sin t); torsion sign = det(r', r'', r''')
    t0 = 0.7
    r3 = [-math.cos(t0), 0, math.sin(t0)]
    r1e = [math.cos(t0), c, -math.sin(t0)]
    r2e = [-math.sin(t0), 0, -math.cos(t0)]
    ok(dot(r1e, cross(r2e, r3)) > 0, 'helix is right-handed')
    n = 220
    T = turns * TAU
    sa = [strand(0, T * i / n) for i in range(n + 1)]
    sb = [strand(PI, T * i / n) for i in range(n + 1)]
    rungs = []
    m = int(round(turns * 10))
    for k in range(m + 1):
        t = TAU * k / 10
        a, b = strand(0, t), strand(PI, t)
        ok(close(dist(a, b), 2.0), 'rungs span the diameter')
        rungs.append(seg(a, b, 'muted', 1.5))
    mid = [0, c * T / 2, 0]
    shift = lambda p: sub(p, mid)
    lines = [poly([shift(p) for p in sa], 'accent', 3), poly([shift(p) for p in sb], 'low', 3)]
    for r in rungs:
        r['pts'] = [rp(shift(p)) for p in r['pts']]
        lines.append(r)
    example('double-helix', 'A double helix (schematic)', 'educational',
            'Two right-handed strands joined by rungs every 36 degrees, a drawing of the idea and not a model of real DNA.',
            'Schematic made for this library. Ten rungs per turn and a right-handed twist follow the usual description of B-form DNA; groove widths and base geometry are not modelled.',
            ['helix', 'DNA', 'schematic', 'biology'], 'intro', {'lines': lines},
            'Two intertwined spirals around a vertical axis joined by short crossbars, like a twisted ladder.',
            'A schematic: the two strands are exactly opposite, so the grooves are equal, which real DNA does not show.',
            view={'yaw': 20, 'pitch': 10, 'zoom': 1})


def gen_lattices():
    cell = [[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)]
    cedges = pairs_at(cell, 1.0)
    kinds = {
        'sc': (cell, 8),
        'bcc': (cell + [[.5, .5, .5]], 9),
        'fcc': (cell + [[.5, .5, 0], [.5, .5, 1], [.5, 0, .5], [.5, 1, .5], [0, .5, .5], [1, .5, .5]], 14),
    }
    pts, lines = [], []
    for k, name in enumerate(('sc', 'bcc', 'fcc')):
        P, count = kinds[name]
        ok(len(P) == count, name + ' atom count')
        o = [(k - 1) * 2.0 - 0.5, -0.5, -0.5]
        for i, j in cedges:
            lines.append(seg(add(cell[i], o), add(cell[j], o), 'muted', 1.2))
        if name != 'sc':
            d = min_dist(P)
            nn = pairs_at(P, d)
            ok(len(nn) == {'bcc': 8, 'fcc': 36}[name], name + ' nearest-neighbour pairs')
            for i, j in nn:
                lines.append(seg(add(P[i], o), add(P[j], o), 'accent', 1.8))
        pts += [add(p, o) for p in P]
    example('cubic-lattices', 'Simple, body-centred and face-centred cubic cells', 'educational',
            'The three cubic unit cells side by side, with atoms as dots and nearest-neighbour contacts highlighted.',
            'Standard crystallography (for example Ashcroft and Mermin, Solid State Physics, chapter 4). Atom counts 8, 9, 14 and contact counts checked in the build script.',
            ['crystal', 'lattice', 'unit cell', 'cubic'], 'intro',
            {'lines': lines, 'points': [rp(p) for p in pts], 'pointStyle': {'radius': 5, 'color': 'ink', 'labels': False}},
            'Three cubes in a row, the first with atoms at its corners, the second with one more at its centre, the third with atoms at the centres of its faces too.',
            'Left to right: simple cubic (8 corner sites), body-centred cubic (corners and centre), face-centred cubic (corners and face centres). Atoms in a full crystal are shared between cells.',
            view={'yaw': 15, 'pitch': 20, 'zoom': 1})


def gen_right_hand():
    L = 1.5
    X, Y, Z = [1, 0, 0], [0, 1, 0], [0, 0, 1]
    ok(cross(X, Y) == Z, 'x cross y = z')
    lines = [seg([0, 0, 0], mul(X, L), 'accent', 2.5), seg([0, 0, 0], mul(Y, L), 'up', 2.5), seg([0, 0, 0], mul(Z, L), 'low', 3.5)]
    lines += arrowhead(mul(X, L), X, 0.1, 'accent', 2) + arrowhead(mul(Y, L), Y, 0.1, 'up', 2) + arrowhead(mul(Z, L), Z, 0.12, 'low', 3)
    R = 0.8
    a0, a1 = math.radians(8), math.radians(82)
    arc = [[R * math.cos(a0 + (a1 - a0) * i / 30), R * math.sin(a0 + (a1 - a0) * i / 30), 0] for i in range(31)]
    lines.append(poly(arc, 'ink', 2.5))
    tang = [-math.sin(a1), math.cos(a1), 0]
    lines += arrowhead(arc[-1], tang, 0.1, 'ink', 2.5)
    # the curl from x toward y has the sense of rotation about +z (counterclockwise seen from +z)
    ok(dot(cross(arc[0], arc[-1]), Z) > 0, 'curl is counterclockwise about +z')
    example('right-hand-rule', 'The right-hand rule', 'educational',
            'Curl the fingers of your right hand from the x axis (red-orange) toward y (the up axis) and the thumb points along z.',
            'Elementary vector geometry: x cross y equals z. Checked in the build script.',
            ['right-hand rule', 'cross product', 'orientation', 'axes'], 'intro',
            {'lines': lines, 'points': [[0, 0, 0]], 'pointStyle': {'radius': 4, 'color': 'ink', 'labels': False}},
            'Three axes with a curved arrow in the x-y plane running from the x axis to the y axis.',
            'The black arc turns from x to y. Your thumb then points along the heavy z axis, which comes toward you in the starting view.',
            view={'yaw': 35, 'pitch': 28, 'zoom': 1}, guides={'sphere': False, 'axes': False, 'floor': False})


# ================================================================ MATHEMATICS

def gen_catenoid():
    f = lambda u, v: [math.cosh(v) * math.cos(u), v, math.cosh(v) * math.sin(u)]
    for u, v in ((0.3, 0.4), (2.0, -0.9), (4.1, 1.2)):
        ok(abs(mean_curvature(f, u, v)) < 1e-4, 'catenoid is minimal')
    V, F, C = grid(f, 48, 24, 0, TAU, -1.5, 1.5, wrap_u=True)
    example('catenoid', 'The catenoid', 'mathematics',
            'The surface of revolution of a catenary, a minimal surface with zero mean curvature, shaped like a soap film between two rings.',
            'Euler (1744); the catenary x = cosh y turned about the y axis. Mean curvature checked numerically to be 0.',
            ['minimal surface', 'catenoid', 'surface of revolution'], 'intermediate',
            {'mesh': mesh_dict(V, F)},
            'A waist-shaped surface, narrowest in the middle and flaring out at top and bottom.',
            'The only minimal surfaces of revolution, apart from the plane, are catenoids.',
            view={'yaw': 30, 'pitch': 15, 'zoom': 1}, tcurves=C)


def gen_helicoid():
    f = lambda u, v: [v * math.cos(u), 0.35 * u, v * math.sin(u)]
    for u, v in ((0.5, 0.4), (-2.0, 0.9), (3.0, -0.6)):
        ok(abs(mean_curvature(f, u, v)) < 1e-4, 'helicoid is minimal')
    V, F, C = grid(f, 72, 12, -2 * TAU, 2 * TAU, -1.0, 1.0, thumb_curves=18)
    # keep thumbnail light
    example('helicoid', 'The helicoid', 'mathematics',
            'A spiral ramp swept out by a horizontal line that turns as it climbs; it is also a minimal surface.',
            'Euler (1774) and Meusnier (1776) showed it is minimal; the catenoid is its local isometric partner. Mean curvature checked numerically to be 0.',
            ['minimal surface', 'helicoid', 'ruled surface'], 'intermediate',
            {'mesh': mesh_dict(V, F)},
            'A spiral staircase surface winding twice around a vertical axis.',
            'Every horizontal slice is a straight line through the axis, so the surface is ruled as well as minimal.',
            view={'yaw': 30, 'pitch': 18, 'zoom': 1}, tcurves=C)


def gen_enneper():
    def f(u, v):
        x = u - u ** 3 / 3 + u * v * v
        y = v - v ** 3 / 3 + v * u * u
        z = u * u - v * v
        return [x, z, y]
    for u, v in ((0.3, 0.4), (-0.8, 0.5), (0.9, -0.7)):
        ok(abs(mean_curvature(f, u, v)) < 1e-4, 'Enneper is minimal')
    V, F, C = grid(f, 40, 40, -1.3, 1.3, -1.3, 1.3)
    example('enneper', 'Enneper\'s surface', 'mathematics',
            'A self-intersecting minimal surface given by simple cubic polynomials, shown for parameters from -1.3 to 1.3.',
            'Alfred Enneper (1864). Parametrisation x = u - u^3/3 + uv^2, y = v - v^3/3 + vu^2, z = u^2 - v^2 with z drawn up. Mean curvature checked numerically to be 0.',
            ['minimal surface', 'Enneper', 'polynomial'], 'intermediate',
            {'mesh': mesh_dict(V, F)},
            'A saddle-like surface with four petals that begins to fold through itself near its edge.',
            'The patch is small; larger parameter ranges make the surface cross itself.',
            view={'yaw': 35, 'pitch': 25, 'zoom': 1}, tcurves=C)


def gen_torus():
    R, r = 1.0, 0.4
    f = lambda u, v: [(R + r * math.cos(v)) * math.cos(u), r * math.sin(v), (R + r * math.cos(v)) * math.sin(u)]
    for u, v in ((0.3, 0.4), (2.0, 3.0), (5.0, 5.5)):
        p = f(u, v)
        ok(close((math.hypot(p[0], p[2]) - R) ** 2 + p[1] ** 2, r * r), 'torus implicit equation')
    V, F, C = grid(f, 48, 24, 0, TAU, 0, TAU, wrap_u=True, wrap_v=True)
    example('torus', 'A torus', 'mathematics',
            'The doughnut: a circle of radius 0.4 carried once around an axis at distance 1.',
            'Classical. Points checked against (sqrt(x^2+z^2) - R)^2 + y^2 = r^2.',
            ['torus', 'surface of revolution'], 'intro',
            {'mesh': mesh_dict(V, F)},
            'A ring-shaped surface, like a doughnut lying flat.',
            'A good first mesh to look at in stereo: the hole and the far side of the ring are easy to read.',
            view={'yaw': 25, 'pitch': 32, 'zoom': 1}, tcurves=C)


def trefoil_curve(t):
    return [math.sin(t) + 2 * math.sin(2 * t), -math.sin(3 * t), math.cos(t) - 2 * math.cos(2 * t)]


def gen_trefoil():
    # centreline, with y the third coordinate (-sin 3t) so the knot lies upright
    def d1(t): return [math.cos(t) + 4 * math.cos(2 * t), -3 * math.cos(3 * t), -math.sin(t) + 4 * math.sin(2 * t)]
    def d2(t): return [-math.sin(t) - 8 * math.sin(2 * t), 9 * math.sin(3 * t), -math.cos(t) + 8 * math.cos(2 * t)]
    N = 240
    ts = [TAU * i / N for i in range(N)]
    cs = [trefoil_curve(t) for t in ts]
    # minimum distance between non-adjacent centreline points bounds the tube radius
    gap = N // 12
    md = min(dist(cs[i], cs[j]) for i in range(N) for j in range(i + gap, N) if min(j - i, N - (j - i)) >= gap)
    rad = 0.35
    ok(2 * rad < md, 'trefoil tube would intersect itself: gap %.3f' % md)
    frames = []
    for t in ts:
        T = unit(d1(t))
        a = d2(t)
        Nn = unit(sub(a, mul(T, dot(a, T))))      # curvature never vanishes on the trefoil
        frames.append((Nn, cross(T, Nn)))
    nv = 16
    V = []
    for c, (Nn, B) in zip(cs, frames):
        for j in range(nv):
            a = TAU * j / nv
            V.append(add(c, add(mul(Nn, rad * math.cos(a)), mul(B, rad * math.sin(a)))))
    F = []
    for i in range(N):
        for j in range(nv):
            a, b = i * nv + j, ((i + 1) % N) * nv + j
            c, d = ((i + 1) % N) * nv + (j + 1) % nv, i * nv + (j + 1) % nv
            F += [[a, b, c], [a, c, d]]
    # thumbnails: the centreline and a few rails
    curves = [[cs[i] for i in range(N)] + [cs[0]]]
    for j in range(0, nv, 4):
        curves.append([V[i * nv + j] for i in range(N)] + [V[j]])
    ok(len(F) == 2 * N * nv, 'trefoil face count')
    sc = {'mesh': {'vertices': [rp(v) for v in V], 'faces': F, 'color': 'surface', 'alpha': 1, 'wire': False}}
    example('trefoil-tube', 'The trefoil knot as a tube', 'mathematics',
            'The simplest nontrivial knot, thickened into a tube so that over and under are easy to see.',
            'Standard parametrisation x = sin t + 2 sin 2t, y = cos t - 2 cos 2t, z = -sin 3t (for example Rolfsen, Knots and Links, 1976). Tube radius checked against the knot\'s closest self-approach.',
            ['knot', 'trefoil', 'tube'], 'intermediate', sc,
            'A knotted tube with three crossings, closed up into a loop.',
            'Stereo helps most at the crossings, where one strand passes in front of another.',
            view={'yaw': 0, 'pitch': 72, 'zoom': 1}, tcurves=curves)


def gen_torus_knot(p=3, q=5):
    R, r = 1.0, 0.45
    n = 400
    pts = []
    for i in range(n):
        t = TAU * i / n
        rho = R + r * math.cos(q * t)
        P = [rho * math.cos(p * t), r * math.sin(q * t), rho * math.sin(p * t)]
        ok(close((math.hypot(P[0], P[2]) - R) ** 2 + P[1] ** 2, r * r, 1e-9), 'torus knot lies on the torus')
        pts.append(P)
    # closed: parameter 2*pi returns to the start
    t = TAU
    rho = R + r * math.cos(q * t)
    ok(dist([rho * math.cos(p * t), r * math.sin(q * t), rho * math.sin(p * t)], pts[0]) < 1e-9, 'knot closes')
    ok(math.gcd(p, q) == 1, 'p and q coprime')
    lines = [poly(pts, 'accent', 3.2, True)]
    for k in range(0, 24, 3):                   # a few meridians and two parallels as a faint torus
        a = TAU * k / 24
        lines.append(poly([[(R + r * math.cos(v)) * math.cos(a), r * math.sin(v), (R + r * math.cos(v)) * math.sin(a)]
                           for v in [TAU * j / 40 for j in range(40)]], 'muted', 1, True))
    for v in (0.0, PI):
        lines.append(poly([[(R + r * math.cos(v)) * math.cos(a), r * math.sin(v), (R + r * math.cos(v)) * math.sin(a)]
                           for a in [TAU * j / 80 for j in range(80)]], 'muted', 1, True))
    example('torus-knot-3-5', 'The (3,5) torus knot', 'mathematics',
            'A closed curve that winds 3 times around the torus one way and 5 times the other, drawn over a faint torus.',
            'Classical torus knots (Reidemeister, Knotentheorie, 1932). Points checked to lie on the torus and the curve to close.',
            ['knot', 'torus knot', 'curve'], 'intermediate', {'lines': lines},
            'A looping curve wound around the surface of a doughnut-shaped ring drawn in faint lines.',
            'With p and q coprime the curve closes after one turn of the parameter; (2,3) would be the trefoil.',
            view={'yaw': 25, 'pitch': 40, 'zoom': 1})


def s3_to_r3(x):
    return [x[0] / (1 - x[3]), x[1] / (1 - x[3]), x[2] / (1 - x[3])]


def circle_check(pts, tol=1e-8):
    """The points lie on a circle: coplanar and equidistant from the circumcentre of three of them."""
    a, b, c = pts[0], pts[len(pts) // 3], pts[2 * len(pts) // 3]
    ab, ac = sub(b, a), sub(c, a)
    n = cross(ab, ac)
    nn = dot(n, n)
    # circumcentre: a + ( |ac|^2 (n x ab) + |ab|^2 (ac x n) ) / (2 |n|^2)
    ctr = add(a, mul(add(mul(cross(n, ab), dot(ac, ac)), mul(cross(ac, n), dot(ab, ab))), 1 / (2 * nn)))
    rad = dist(a, ctr)
    nu = unit(n)
    for p in pts:
        ok(abs(dot(sub(p, ctr), nu)) < tol * max(1, rad), 'fibre not planar')
        ok(abs(dist(p, ctr) - rad) < tol * max(1, rad), 'fibre not a circle')
    return ctr, rad


def gen_hopf():
    fibres = []
    colors = {40: 'accent', 70: 'ink', 100: 'low'}
    lines = []
    ext = 0
    for lat, col in colors.items():
        th = math.radians(lat)
        for k in range(10):
            ph = TAU * k / 10
            a, b = math.cos(th / 2), math.sin(th / 2)
            pts4, base = [], None
            for i in range(180):
                t = TAU * i / 180
                z1 = a * complex(math.cos(t), math.sin(t))
                z2 = b * complex(math.cos(t + ph), math.sin(t + ph))
                x = [z1.real, z1.imag, z2.real, z2.imag]
                ok(close(norm(x), 1.0), 'point on S^3')
                w = z1 * z2.conjugate()
                h = (2 * w.real, 2 * w.imag, abs(z1) ** 2 - abs(z2) ** 2)     # Hopf map to S^2
                if base is None:
                    base = h
                ok(all(close(p, q, 1e-9) for p, q in zip(h, base)), 'Hopf map constant on the fibre')
                pts4.append(x)
            pr = [s3_to_r3(x) for x in pts4]
            circle_check(pr)
            ext = max(ext, max(norm(p) for p in pr))
            # y up: use (x1, x3, x2)
            lines.append(poly([[p[0], p[2], p[1]] for p in pr], col, 1.8, True))
    ok(ext < 12, 'Hopf extent %.2f' % ext)
    example('hopf-fibration', 'Hopf fibres, stereographically projected', 'mathematics',
            'Thirty circles in space, each one a fibre of the Hopf map from the 3-sphere to the 2-sphere, any two of which link once.',
            'Heinz Hopf (1931). Fibres are orbits {e^{it}(z1,z2)} on the unit 3-sphere, projected from the point (0,0,0,1). Each projected fibre is checked to be a circle and the Hopf map to be constant along it.',
            ['Hopf fibration', 'linking', 'stereographic projection', 'S^3'], 'advanced',
            {'lines': lines},
            'Three nested rings of ten circles each, every circle linked with all the others, filling out nested tori.',
            'Each colour is the set of fibres over one circle of latitude on the 2-sphere; together they lie on a torus. The poles of the base (fibres through the projection point) are omitted.',
            view={'yaw': 25, 'pitch': 30, 'zoom': 1})


def gen_clifford():
    def f4(a, b):
        return [math.cos(a) / math.sqrt(2), math.sin(a) / math.sqrt(2), math.cos(b) / math.sqrt(2), math.sin(b) / math.sqrt(2)]
    def f(a, b):
        x = f4(a, b)
        ok(close(norm(x), 1.0), 'Clifford torus on S^3')
        ok(close(math.hypot(x[0], x[1]), math.hypot(x[2], x[3])), 'equal radii in the two planes')
        p = s3_to_r3(x)
        return [p[0], p[2], p[1]]
    V, F, C = grid(f, 56, 28, 0, TAU, 0, TAU, wrap_u=True, wrap_v=True)
    example('clifford-torus', 'The Clifford torus, projected', 'mathematics',
            'The flat torus sitting in the 3-sphere, stereographically projected to a round torus of revolution in ordinary space.',
            'William Kingdon Clifford; the torus |z1| = |z2| = 1/sqrt(2) in the unit 3-sphere, projected from (0,0,0,1). Points checked to have unit 4D norm.',
            ['Clifford torus', 'stereographic projection', 'S^3', 'torus'], 'advanced',
            {'mesh': mesh_dict(V, F)},
            'A torus whose tube is thicker on one side, as if seen off-centre.',
            'Stereographic projection preserves circles and angles but not sizes, which is why the tube looks lopsided.',
            view={'yaw': 25, 'pitch': 35, 'zoom': 1}, tcurves=C)


def gen_klein():
    r = 2.0
    def f(u, v):
        cu, su = math.cos(u / 2), math.sin(u / 2)
        w = r + cu * math.sin(v) - su * math.sin(2 * v)
        return [w * math.cos(u), su * math.sin(v) + cu * math.sin(2 * v), w * math.sin(u)]
    for u, v in ((0.4, 1.1), (2.2, 4.0), (5.0, 0.3)):
        # gluing (u + 2 pi, v) ~ (u, -v) closes the bottle
        a, b = f(u + TAU, v), f(u, -v)
        ok(dist(a, b) < 1e-9, 'figure-eight Klein bottle glues up')
    V, F, C = grid(f, 64, 32, 0, TAU, 0, TAU, wrap_v=True)
    example('klein-bottle', 'A Klein bottle (figure-eight immersion)', 'mathematics',
            'A one-sided closed surface that cannot sit in 3-space without crossing itself; this is the figure-eight form.',
            'Felix Klein (1882); the figure-eight immersion is a standard parametrisation (see for example the Wikipedia entry, or Gray, Modern Differential Geometry of Curves and Surfaces). The identification (u+2pi, v) ~ (u, -v) checked numerically.',
            ['Klein bottle', 'non-orientable', 'immersion'], 'advanced',
            {'mesh': mesh_dict(V, F)},
            'A looped tube whose cross-section is a figure eight, twisting once as it goes around.',
            'The surface crosses itself along a circle; in four dimensions it would not.',
            view={'yaw': 30, 'pitch': 25, 'zoom': 1}, tcurves=C)


def gen_roman():
    def f(u, v):
        # image of the unit sphere under (x,y,z) -> (yz, zx, xy)
        x, y, z = math.sin(v) * math.cos(u), math.cos(v), math.sin(v) * math.sin(u)
        return [y * z, z * x, x * y]
    for u, v in ((0.4, 1.1), (2.2, 2.0), (5.0, 0.7)):
        a, b, c = f(u, v)
        ok(abs(a * a * b * b + b * b * c * c + c * c * a * a - a * b * c) < 1e-12, 'Roman surface implicit equation')
    # sphere points x and -x have the same image, so it is a map of the projective plane
    ok(dist(f(0.7, 1.2), f(0.7 + PI, PI - 1.2)) < 1e-12, 'antipodal points have the same image')
    V, F, C = grid(f, 48, 24, 0, TAU, 0.0, PI, wrap_u=True)
    V = [mul(p, 2.0) for p in V]
    C = [[mul(p, 2.0) for p in c] for c in C]
    example('roman-surface', 'Steiner\'s Roman surface', 'mathematics',
            'The image of the unit sphere under (x, y, z) to (yz, zx, xy): a projective plane squeezed into space with three double lines.',
            'Jakob Steiner (1844). Points checked against x^2y^2 + y^2z^2 + z^2x^2 = xyz and the identification of antipodal points.',
            ['Steiner surface', 'projective plane', 'immersion'], 'advanced',
            {'mesh': mesh_dict(V, F)},
            'A rounded tetrahedron-like surface pinched along three crossing lines through its centre.',
            'Three double lines meet at the centre; the surface has no smooth parametrisation without those pinch points.',
            view={'yaw': 30, 'pitch': 25, 'zoom': 1}, tcurves=C)


def gen_tammes():
    v, edges = platonic('icosahedron')
    ang = math.degrees(math.acos(dot(v[edges[0][0]], v[edges[0][1]])))
    ok(abs(ang - math.degrees(math.atan(2))) < 1e-9, 'icosahedron neighbour angle is arctan 2 = 63.4349 degrees')
    deg = [0] * 12
    for i, j in edges:
        deg[i] += 1
        deg[j] += 1
    ok(all(d == 5 for d in deg), 'contact graph is 5-regular')
    # no pair is closer than the contact distance
    ok(close(min_dist(v), dist(v[edges[0][0]], v[edges[0][1]])), 'minimum separation realised by contacts')
    lines = []
    for i, j in edges:
        a, b = v[i], v[j]
        arc = []
        for k in range(13):                         # great-circle arc between the two points
            t = k / 12
            arc.append(unit(add(mul(a, 1 - t), mul(b, t))))
        lines.append(poly(arc, 'accent', 2))
    example('tammes-12', 'Twelve points on a sphere (the Tammes problem, N=12)', 'mathematics',
            'The icosahedron\'s vertices are the best way to place 12 points on a sphere so that the closest pair is as far apart as possible, about 63.43 degrees.',
            'P. M. L. Tammes (1930); the case N=12 was settled by Fejes Toth (1943) and Schutte and van der Waerden (1951). Coordinates (0, +-1, +-phi) and cyclic, contact graph computed and checked 5-regular.',
            ['Tammes problem', 'sphere', 'icosahedron', 'point configuration', 'contact graph'], 'intermediate',
            {'points': [rp(p) for p in v], 'lines': lines, 'pointStyle': {'radius': 5, 'color': 'ink', 'labels': False}},
            'Twelve dots on a sphere joined by arcs to their five nearest neighbours.',
            'The thirty arcs are the contact graph: each point touches five others at the minimum separation.',
            view={'yaw': 25, 'pitch': 20, 'zoom': 1}, guides={'sphere': True, 'axes': False, 'floor': False})


# ================================================================ SCIENCE

def lorenz_rhs(s, sigma=10.0, rho=28.0, beta=8.0 / 3.0):
    x, y, z = s
    return [sigma * (y - x), x * (rho - z) - y, x * y - beta * z]


def rk4(s, dt):
    k1 = lorenz_rhs(s)
    k2 = lorenz_rhs(add(s, mul(k1, dt / 2)))
    k3 = lorenz_rhs(add(s, mul(k2, dt / 2)))
    k4 = lorenz_rhs(add(s, mul(k3, dt)))
    return [s[i] + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) for i in range(3)]


def gen_lorenz():
    # fixed points and step-size agreement
    c = math.sqrt(8.0 / 3.0 * 27.0)
    for s in ([c, c, 27.0], [-c, -c, 27.0], [0, 0, 0]):
        ok(norm(lorenz_rhs(s)) < 1e-9, 'Lorenz fixed point')
    a = [1.0, 1.0, 1.0]
    b = [1.0, 1.0, 1.0]
    for _ in range(100):
        a = rk4(a, 0.01)
    for _ in range(200):
        b = rk4(b, 0.005)
    ok(dist(a, b) < 5e-4, 'RK4 step-size agreement: %g' % dist(a, b))
    s = [1.0, 1.0, 1.0]
    for _ in range(2000):                           # discard the transient
        s = rk4(s, 0.01)
    traj = []
    for _ in range(4500):
        s = rk4(s, 0.01)
        traj.append(s)
    ok(all(abs(p[0]) < 30 and abs(p[1]) < 40 and 0 < p[2] < 55 for p in traj), 'trajectory on the attractor')
    k = 0.05
    m = lambda p: [p[0] * k, (p[2] - 25) * k, p[1] * k]       # z up
    third = len(traj) // 3
    lines = [poly([m(p) for p in traj[:third + 1]], 'low', 1.2),
             poly([m(p) for p in traj[third:2 * third + 1]], 'ink', 1.2),
             poly([m(p) for p in traj[2 * third:]], 'accent', 1.2)]
    pts = [m([c, c, 27.0]), m([-c, -c, 27.0]), m([0, 0, 0])]
    example('lorenz-attractor', 'The Lorenz attractor', 'science',
            'One trajectory of the Lorenz system with sigma 10, rho 28, beta 8/3, wrapping around its two unstable fixed points.',
            'Edward N. Lorenz, "Deterministic nonperiodic flow", Journal of the Atmospheric Sciences 20 (1963), 130-141. Integrated here by fourth-order Runge-Kutta, step 0.01, after discarding 20 time units.',
            ['Lorenz', 'chaos', 'dynamical system', 'attractor'], 'intermediate',
            {'lines': lines, 'points': [rp(p) for p in pts], 'pointStyle': {'radius': 4, 'color': 'ink', 'labels': False}},
            'A looping curve in the shape of two wings, with the path circling first one wing and then the other.',
            'The colour changes from blue-grey to ink to accent along the path; the three dots are the fixed points. Depth separates loops that overlap in a flat picture.',
            view={'yaw': 20, 'pitch': 10, 'zoom': 1})


def gen_methane():
    d = 1.087                                         # C-H bond length in angstroms
    H = [mul(unit(p), d) for p in ([1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1])]
    for i in range(4):
        for j in range(i + 1, 4):
            ang = math.degrees(math.acos(dot(H[i], H[j]) / d / d))
            ok(abs(ang - 109.4712206) < 1e-6, 'H-C-H angle')
    lines = [seg([0, 0, 0], h, 'ink', 4) for h in H]
    for i in range(4):
        for j in range(i + 1, 4):
            lines.append(seg(H[i], H[j], 'muted', 1))
    pts = [[0, 0, 0]] + H
    example('methane', 'Methane, CH4', 'science',
            'One carbon at the centre bonded to four hydrogens at the corners of a tetrahedron, every H-C-H angle 109.47 degrees.',
            'Tetrahedral geometry: the angle is arccos(-1/3). C-H bond length 1.087 angstrom (typical experimental value, NIST CCCBDB). Angles checked in the build script.',
            ['chemistry', 'molecule', 'tetrahedron', 'methane'], 'intro',
            {'points': [rp(p) for p in pts], 'lines': lines, 'pointStyle': {'radius': 9, 'color': 'accent', 'labels': False}},
            'Five dots: one in the middle joined by thick bonds to four others at the corners of a faint tetrahedron.',
            'The middle dot is the carbon. The thin edges are only a guide to the tetrahedron.',
            view={'yaw': 30, 'pitch': 20, 'zoom': 1}, guides={'sphere': False, 'axes': False, 'floor': False})


def gen_nacl():
    n = 3
    ions = [(i, j, k) for i in range(n) for j in range(n) for k in range(n)]
    c0 = (n - 1) / 2
    na, cl = [], []
    for (i, j, k) in ions:
        p = [i - c0, j - c0, k - c0]
        (cl if (i + j + k) % 2 else na).append(p)
    ok(len(na) == 14 and len(cl) == 13, 'NaCl ion counts in a 3x3x3 block')
    lines = []
    bonds = 0
    for (i, j, k) in ions:
        for d in ((1, 0, 0), (0, 1, 0), (0, 0, 1)):
            q = (i + d[0], j + d[1], k + d[2])
            if q in set(ions):
                bonds += 1
                ok((i + j + k) % 2 != (q[0] + q[1] + q[2]) % 2, 'bonds join unlike ions')
                lines.append(seg([i - c0, j - c0, k - c0], [q[0] - c0, q[1] - c0, q[2] - c0], 'muted', 1.5))
    ok(bonds == 54, 'bond count')
    s = 0.17
    for p in cl:                                     # chloride ions drawn as small crosses
        for a in range(3):
            e = [0, 0, 0]
            e[a] = s
            lines.append(seg(sub(p, e), add(p, e), 'accent', 3))
    example('sodium-chloride', 'The sodium chloride lattice', 'science',
            'Table salt in the rock-salt structure: each ion has six neighbours of the opposite kind, shown for a 3 by 3 by 3 block.',
            'Rock-salt (B1) structure, first determined by W. H. and W. L. Bragg (1913). Dots are sodium, crosses are chloride; geometry only, not to scale of the ionic radii. Counts and bonds checked in the build script.',
            ['crystal', 'lattice', 'salt', 'NaCl', 'rock salt'], 'intro',
            {'points': [rp(p) for p in na], 'lines': lines, 'pointStyle': {'radius': 6, 'color': 'ink', 'labels': False}},
            'A cube of dots and small crosses alternating along every direction, joined by faint bonds.',
            'Dots are Na, crosses are Cl. Corners of this block are sodium.',
            view={'yaw': 30, 'pitch': 22, 'zoom': 1})


def gen_dipole():
    lines = []
    def B(p):
        r = norm(p)
        rh = mul(p, 1 / r)
        m = [0, 1, 0]
        return mul(sub(mul(rh, 3 * dot(m, rh)), m), 1 / r ** 3)
    for L in (0.8, 1.3, 2.0):
        for k in range(8):
            ph = TAU * k / 8
            pts = []
            n = 70
            for i in range(n + 1):
                th = 0.16 + (PI - 0.32) * i / n
                r = L * math.sin(th) ** 2
                pts.append([r * math.sin(th) * math.cos(ph), r * math.cos(th), r * math.sin(th) * math.sin(ph)])
            # tangent should be parallel to B at interior points
            for i in (10, 30, 50):
                tgt = unit(sub(pts[i + 1], pts[i - 1]))
                bb = unit(B(pts[i]))
                ok(norm(cross(tgt, bb)) < 2e-3, 'field line tangent parallel to B')
            lines.append(poly(pts, ['low', 'ink', 'accent'][[0.8, 1.3, 2.0].index(L)], 1.4))
    lines.append(seg([0, -0.22, 0], [0, 0.22, 0], 'accent', 5))
    example('dipole-field', 'Field lines of a magnetic dipole', 'science',
            'Twenty-four field lines of a point dipole pointing up, on three nested shells, the same shape as a bar magnet far from its ends.',
            'Point dipole field B = (3(m.r)r/r^2 - m)/r^3, whose lines are r = L sin^2(theta) (see Jackson, Classical Electrodynamics, section 5.6). Line tangents checked against B in the build script.',
            ['magnetism', 'field lines', 'dipole', 'physics'], 'intermediate',
            {'lines': lines},
            'Nested loops leaving the top of a short vertical bar, curving outward and returning at the bottom, repeated all around it.',
            'Each loop is rotated about the vertical axis; the lines are not drawn all the way to the dipole, where the field diverges.',
            view={'yaw': 30, 'pitch': 15, 'zoom': 1})


def kepler_E(M, e):
    E = M if e < 0.8 else PI
    for _ in range(50):
        E -= (E - e * math.sin(E) - M) / (1 - e * math.cos(E))
    return E


def gen_solar():
    # Standish, JPL: mean elements, J2000 (a [au], e, I, L, long. perihelion, long. node [deg])
    P = {
        'Mercury': (0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593),
        'Venus': (0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255),
        'Earth': (1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0),
        'Mars': (1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891),
    }
    colors = {'Mercury': 'muted', 'Venus': 'up', 'Earth': 'accent', 'Mars': 'low'}

    def to_scene(a, e, inc, node, w, E):
        xo = a * (math.cos(E) - e)
        yo = a * math.sqrt(1 - e * e) * math.sin(E)
        # rotate by argument of perihelion, inclination, node (ecliptic x,y,z)
        x1 = xo * math.cos(w) - yo * math.sin(w)
        y1 = xo * math.sin(w) + yo * math.cos(w)
        x2, y2, z2 = x1, y1 * math.cos(inc), y1 * math.sin(inc)
        x3 = x2 * math.cos(node) - y2 * math.sin(node)
        y3 = x2 * math.sin(node) + y2 * math.cos(node)
        return [x3, z2, -y3]                         # ecliptic z drawn up
    lines, pts = [], [[0, 0, 0]]
    for name, (a, e, I, L, vp, Om) in P.items():
        inc, node = math.radians(I), math.radians(Om)
        w = math.radians(vp - Om)
        orbit = [to_scene(a, e, inc, node, w, TAU * i / 200) for i in range(200)]
        ok(close(min(norm(p) for p in orbit), a * (1 - e), 1e-3), name + ' perihelion distance')
        ok(close(max(norm(p) for p in orbit), a * (1 + e), 1e-3), name + ' aphelion distance')
        # orbit plane makes angle I with the ecliptic: tilt of the normal
        n = unit(cross(sub(orbit[50], orbit[0]), sub(orbit[120], orbit[0])))
        tilt = math.degrees(math.acos(min(1.0, abs(n[1]))))
        ok(abs(tilt - abs(I)) < 0.5, name + ' inclination %.3f vs %.3f' % (tilt, I))
        lines.append(poly(orbit, colors[name], 1.8, True))
        M = math.radians((L - vp) % 360)
        E = kepler_E(M, e)
        ok(abs(E - e * math.sin(E) - M) < 1e-12, 'Kepler equation solved')
        pts.append(to_scene(a, e, inc, node, w, E))
    example('inner-solar-system', 'Orbits of Mercury, Venus, Earth and Mars', 'science',
            'The four inner planets\' orbits to scale in size, eccentricity and tilt, with each planet at its J2000 position and the Sun at the centre.',
            'Semi-major axes, eccentricities, inclinations, nodes and mean longitudes are the J2000 mean elements from E. M. Standish, "Keplerian Elements for Approximate Positions of the Major Planets", JPL Solar System Dynamics, Table 1 (valid 1800-2050). Ecliptic plane is the floor.',
            ['solar system', 'orbits', 'Kepler', 'astronomy'], 'intermediate',
            {'lines': lines, 'points': [rp(p) for p in pts], 'pointStyle': {'radius': 5, 'color': 'accent', 'labels': False}},
            'Four nearly circular ellipses around a central dot, slightly tilted against each other; the smallest is visibly more stretched than the others.',
            'Mercury (innermost) is the most eccentric and the most tilted, 7 degrees to the ecliptic. The first dot is the Sun; the others are the planets on 1 January 2000.',
            view={'yaw': 25, 'pitch': 28, 'zoom': 1})


# ================================================================ NEW

def gen_random_walk():
    rng = random.Random(2026)
    n = 2500
    p = [0.0, 0.0, 0.0]
    pts = [p]
    for _ in range(n):
        z = rng.uniform(-1, 1)
        t = rng.uniform(0, TAU)
        s = math.sqrt(1 - z * z)
        step = [s * math.cos(t), z, s * math.sin(t)]
        ok(close(norm(step), 1.0), 'unit steps')
        p = add(p, step)
        pts.append(p)
    c = mul([sum(q[i] for q in pts) for i in range(3)], 1 / len(pts))
    pts = [sub(q, c) for q in pts]
    ext = max(norm(q) for q in pts)
    k = 1.5 / ext
    pts = [mul(q, k) for q in pts]
    third = len(pts) // 3
    lines = [poly(pts[:third + 1], 'low', 1.1), poly(pts[third:2 * third + 1], 'ink', 1.1), poly(pts[2 * third:], 'accent', 1.1)]
    example('random-walk-3d', 'A random walk in three dimensions', 'new',
            'Twenty-five hundred unit steps in uniformly random directions, coloured in three stretches from start to finish.',
            'Generated for this library with a fixed seed (Python random, seed 2026); step directions uniform on the sphere. Nothing here is a measurement.',
            ['random walk', 'generated', 'curve'], 'intro', {'lines': lines},
            'A tangled path of short straight segments filling a rough ball, changing colour in three stretches.',
            'After n steps a walk is typically about the square root of n from where it began, far less than the path length.',
            view={'yaw': 30, 'pitch': 20, 'zoom': 1})


def gen_packing():
    a = math.sqrt(2.0)                                # FCC with nearest distance 1
    base = [(0, 0, 0), (.5, .5, 0), (.5, 0, .5), (0, .5, .5)]
    pts = []
    for i in range(-4, 5):
        for j in range(-4, 5):
            for k in range(-4, 5):
                for b in base:
                    p = [(i + b[0]) * a, (j + b[1]) * a, (k + b[2]) * a]
                    if norm(p) <= 2.05:
                        pts.append(p)
    ok(close(min_dist(pts), 1.0), 'FCC nearest distance 1')
    contacts = pairs_at(pts, 1.0)
    centre = [i for i, p in enumerate(pts) if norm(p) < 1e-9][0]
    ok(sum(1 for i, j in contacts if centre in (i, j)) == 12, 'kissing number 12')
    lines = [seg(pts[i], pts[j], 'accent', 1.5) for i, j in contacts]
    example('fcc-packing-fragment', 'A fragment of the face-centred cubic packing', 'new',
            'The sphere centres of the densest-known lattice packing within two radii of one sphere, joined where spheres touch.',
            'The face-centred cubic packing (Kepler\'s conjecture, proved by T. Hales and collaborators, Forum of Mathematics, Pi, 2017). Centres generated here; the central point is checked to touch 12 others.',
            ['sphere packing', 'FCC', 'contact graph', 'kissing number'], 'intermediate',
            {'points': [rp(p) for p in pts], 'lines': lines, 'pointStyle': {'radius': 5, 'color': 'ink', 'labels': False}},
            'A ball-shaped cluster of dots in a regular pattern, joined by short lines to their touching neighbours.',
            'Every dot touches twelve others in the full packing; dots near the edge of this fragment show fewer lines only because the fragment is cut off.',
            view={'yaw': 30, 'pitch': 22, 'zoom': 1}, guides={'sphere': False, 'axes': False, 'floor': False})


# ================================================================ SEEDS (4D, hyperbolic)

def rot4(p, plane, ang):
    i, j = plane
    c, s = math.cos(ang), math.sin(ang)
    q = list(p)
    q[i] = c * p[i] - s * p[j]
    q[j] = s * p[i] + c * p[j]
    return q


def persp4(p, d=3.2):
    s = d / (d - p[3])
    return [p[0] * s, p[1] * s, p[2] * s]


def tesseract():
    v = [[(k >> b & 1) * 2 - 1 for b in range(4)] for k in range(16)]
    e = [(i, j, [b for b in range(4) if v[i][b] != v[j][b]][0])
         for i in range(16) for j in range(i + 1, 16)
         if sum(1 for b in range(4) if v[i][b] != v[j][b]) == 1]
    ok(len(v) == 16 and len(e) == 32, 'tesseract has 16 vertices and 32 edges')
    return v, e


def gen_tesseract():
    v, e = tesseract()
    P = [persp4(p) for p in v]
    cols = ['ink', 'ink', 'ink', 'accent']
    lines = [seg([P[i][0], P[i][2], P[i][1]], [P[j][0], P[j][2], P[j][1]], cols[ax], 2.5 if ax == 3 else 2) for i, j, ax in e]
    # note: y up uses (x, z, y); the fourth axis edges are drawn in the accent colour
    example('tesseract', 'The tesseract (4D hypercube), seen from 4D', 'seeds',
            'A cube inside a cube: the 16 vertices and 32 edges of the 4D hypercube, projected to 3D by perspective from a viewpoint on the fourth axis.',
            'Classical (Hinton, 1880s; Coxeter, Regular Polytopes, 1948). Perspective from w = 3.2. Counts of 16 vertices and 32 edges checked. A seed: planned to grow into an animated 4D rotation.',
            ['4D', 'tesseract', 'hypercube', 'polytope', 'perspective'], 'advanced', {'lines': lines},
            'A small cube nested inside a larger cube with eight edges joining their corners.',
            'The inner cube is the far face in the fourth direction; the eight accent edges run along it.',
            view={'yaw': 30, 'pitch': 25, 'zoom': 1}, seed=True)


def gen_24cell():
    v = []
    for i in range(4):
        for j in range(i + 1, 4):
            for si in (-1, 1):
                for sj in (-1, 1):
                    p = [0, 0, 0, 0]
                    p[i], p[j] = si, sj
                    v.append(p)
    ok(len(v) == 24, '24-cell has 24 vertices')
    d = min_dist(v)
    ok(close(d, math.sqrt(2)), '24-cell edge length')
    e = pairs_at(v, d)
    ok(len(e) == 96, '24-cell has 96 edges')
    deg = [0] * 24
    for i, j in e:
        deg[i] += 1
        deg[j] += 1
    ok(all(x == 8 for x in deg), '24-cell vertex degree 8')
    # rotate to a generic position (an isometry: edge lengths unchanged)
    R = []
    for p in v:
        q = rot4(rot4(rot4(p, (0, 3), 0.5), (2, 3), 0.35), (0, 1), 0.2)
        R.append(q)
    ok(all(close(dist(R[i], R[j]), d) for i, j in e), 'rotation preserves edge lengths')
    P = [persp4(q, 3.6) for q in R]
    lines = [seg([P[i][0], P[i][2], P[i][1]], [P[j][0], P[j][2], P[j][1]], 'ink', 1.4) for i, j in e]
    example('24-cell', 'The 24-cell, projected', 'seeds',
            'The 96 edges of the 24-cell, a regular 4D polytope with no 3D analogue, rotated a little in 4D and projected by perspective.',
            'The 24-cell (Ludwig Schlafli, 1850s; see Coxeter, Regular Polytopes). Vertices are the permutations of (+-1, +-1, 0, 0); 24 vertices, 96 edges, every vertex of degree 8, checked. A seed.',
            ['4D', '24-cell', 'polytope', 'perspective'], 'advanced', {'lines': lines},
            'A dense web of straight lines forming a roughly spherical cage with many triangular and square openings.',
            'Each vertex meets eight edges. The 600-cell, with 720 edges, is a candidate for a later example.',
            view={'yaw': 30, 'pitch': 25, 'zoom': 1}, seed=True)


def gen_4d_rotation():
    v, e = tesseract()
    ang = (0.62, 0.41, 0.27)
    R = []
    for p in v:
        q = rot4(rot4(rot4(p, (0, 3), ang[0]), (1, 3), ang[1]), (2, 3), ang[2])
        R.append(q)
    ok(all(close(dist(R[i], R[j]), 2.0) for i, j, _ in e), 'rotations preserve 4D edge length')
    ok(all(close(norm(q), 2.0) for q in R), 'rotations preserve 4D radius')
    P = [persp4(q) for q in R]
    cols = ['accent', 'up', 'low', 'ink']
    lines = [seg([P[i][0], P[i][2], P[i][1]], [P[j][0], P[j][2], P[j][1]], cols[ax], 2.2) for i, j, ax in e]
    example('rotation-4d-seed', 'A tesseract at one angle of a 4D rotation', 'seeds',
            'The tesseract after turning in the xw, yw and zw planes, with edges coloured by their original axis; animating the rotation is planned.',
            'Rotation angles 0.62, 0.41 and 0.27 radians in the xw, yw, zw planes, then perspective from w = 3.2. Edge lengths and radius are checked to be preserved. A seed: a single frame, not an animation.',
            ['4D', 'rotation', 'tesseract', 'seed'], 'advanced', {'lines': lines},
            'A distorted double cube whose edges are coloured by direction: the inner and outer cubes have shifted and skewed.',
            'This is one frame. Animation of the 4D rotation is planned and is not part of this version.',
            view={'yaw': 30, 'pitch': 25, 'zoom': 1}, seed=True)


def geodesic(p, q, n=40):
    """Geodesic of the Poincare ball model between points p and q of the open unit ball."""
    cr = cross(p, q)
    if norm(p) < 1e-12 or norm(cr) < 1e-12:
        return [add(mul(p, 1 - i / n), mul(q, i / n)) for i in range(n + 1)]
    e1 = unit(p)
    w = sub(q, mul(e1, dot(q, e1)))
    e2 = unit(w)
    p1, q1, q2 = dot(p, e1), dot(q, e1), dot(q, e2)
    c1 = (dot(p, p) + 1) / (2 * p1)
    c2 = ((dot(q, q) + 1) / 2 - c1 * q1) / q2
    R2 = c1 * c1 + c2 * c2 - 1
    ok(R2 > 0, 'geodesic circle radius')
    R = math.sqrt(R2)
    ap = math.atan2(-c2, p1 - c1)
    aq = math.atan2(q2 - c2, q1 - c1)
    d = (aq - ap + PI) % TAU - PI
    out = []
    for i in range(n + 1):
        a = ap + d * i / n
        x, y = c1 + R * math.cos(a), c2 + R * math.sin(a)
        out.append(add(mul(e1, x), mul(e2, y)))
    ok(dist(out[0], p) < 1e-9 and dist(out[-1], q) < 1e-9, 'geodesic joins its endpoints')
    ok(all(norm(x) < 1 for x in out), 'geodesic stays inside the ball')
    # the circle meets the unit sphere at right angles: |centre|^2 = R^2 + 1 by construction
    ok(close(c1 * c1 + c2 * c2, R2 + 1), 'orthogonal to the boundary')
    return out


def gen_hyperbolic():
    rho = 0.75
    cv = [mul(unit(p), rho) for p in cube_corners(1)]
    edges = pairs_at(cv, 2 * rho / math.sqrt(3))
    ok(len(edges) == 12, 'cube edges')
    lines = [poly(geodesic(cv[i], cv[j]), 'accent', 2.2) for i, j in edges]
    for i in range(8):                               # body diagonals through the centre are geodesics too
        j = [k for k in range(8) if close(norm(add(cv[i], cv[k])), 0)][0]
        if i < j:
            lines.append(poly(geodesic(cv[i], cv[j]), 'muted', 1.2))
    ideal = []
    for k in range(3):
        a = math.radians(90 + 120 * k)
        ideal.append([0.995 * math.cos(a), 0, 0.995 * math.sin(a)])
    for i in range(3):
        lines.append(poly(geodesic(ideal[i], ideal[(i + 1) % 3], 60), 'ink', 2))
    example('poincare-ball-geodesics', 'Geodesics in the Poincare ball', 'seeds',
            'A few straight lines of hyperbolic space drawn in the ball model: arcs of circles that meet the boundary sphere at right angles.',
            'The Poincare ball model of hyperbolic 3-space (Henri Poincare, 1882). Geodesics are circular arcs orthogonal to the unit sphere; checked to stay inside, join their endpoints and be orthogonal. A seed: not a regular hyperbolic honeycomb.',
            ['hyperbolic', 'Poincare ball', 'geodesics', 'seed'], 'advanced',
            {'lines': lines},
            'A sphere containing a cube whose edges bow inward, and a triangle of long arcs reaching toward the sphere.',
            'Orange arcs: the edges of a cube whose corners sit at Euclidean radius 0.75, joined by geodesics instead of straight lines (an irregular hyperbolic cube). Dark arcs: an ideal triangle.',
            view={'yaw': 30, 'pitch': 20, 'zoom': 1}, guides={'sphere': True, 'axes': False, 'floor': False}, seed=True)


# ================================================================ output

CATEGORIES = ['historical', 'educational', 'mathematics', 'science', 'new', 'seeds']


def thumb_svg(ex):
    sc = ex['scene']
    yaw = math.radians(sc['view']['yaw'])
    pit = math.radians(sc['view']['pitch'])
    W, H, M = 240, 160, 12

    def proj(p):
        x1 = p[0] * math.cos(yaw) + p[2] * math.sin(yaw)
        z1 = -p[0] * math.sin(yaw) + p[2] * math.cos(yaw)
        y2 = p[1] * math.cos(pit) - z1 * math.sin(pit)
        return (x1, -y2)

    paths = []                                       # (screen points, opacity, width)
    pointsets = []
    for ln in sc.get('lines', []):
        pts = ln['pts'] + ([ln['pts'][0]] if ln.get('closed') else [])
        paths.append(([proj(p) for p in pts], 0.35 if ln.get('color') == 'muted' else 0.9,
                      min(1.6, max(0.7, ln.get('width', 1.5) * 0.55))))
    for c in ex['tcurves']:
        paths.append(([proj(p) for p in c], 0.55, 0.6))
    if 'points' in sc:
        pointsets.append([proj(p) for p in sc['points']])
    allp = [p for pa, _, _ in paths for p in pa] + [p for ps in pointsets for p in ps]
    xs, ys = [p[0] for p in allp], [p[1] for p in allp]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    s = min((W - 2 * M) / max(x1 - x0, 1e-9), (H - 2 * M) / max(y1 - y0, 1e-9))
    ox = W / 2 - s * (x0 + x1) / 2
    oy = H / 2 - s * (y0 + y1) / 2
    tr = lambda p: (p[0] * s + ox, p[1] * s + oy)
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" fill="none" '
           'stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" color="#000">' % (W, H, W, H)]
    total = sum(len(pa) for pa, _, _ in paths)
    stride = max(1, math.ceil(total / 1400))
    for pa, op, w in paths:
        pa = pa[::stride] if len(pa) > 40 else pa
        d = 'M' + 'L'.join('%.1f %.1f' % tr(p) for p in pa)
        out.append('<path d="%s" stroke-opacity="%.2f" stroke-width="%.2f"/>' % (d, op, w))
    for ps in pointsets:
        st = max(1, math.ceil(len(ps) / 900))
        rad = 1.1 if len(ps) > 200 else 2.4
        out.append('<g fill="currentColor" stroke="none">')
        for p in ps[::st]:
            x, y = tr(p)
            out.append('<circle cx="%.1f" cy="%.1f" r="%.1f"/>' % (x, y, rad))
        out.append('</g>')
    out.append('</svg>')
    return '\n'.join(out) + '\n'


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def main():
    gens = [gen_wheatstone_frustum, gen_wheatstone_cube, gen_julesz,
            gen_platonic, gen_cube_diagonals, gen_axes_cube, gen_helix, gen_lattices, gen_right_hand,
            gen_catenoid, gen_helicoid, gen_enneper, gen_torus, gen_trefoil, gen_torus_knot, gen_hopf,
            gen_clifford, gen_klein, gen_roman, gen_tammes,
            gen_lorenz, gen_methane, gen_nacl, gen_dipole, gen_solar,
            gen_random_walk, gen_packing,
            gen_tesseract, gen_24cell, gen_4d_rotation, gen_hyperbolic]
    for g in gens:
        g()
    ids = [e['id'] for e in EXAMPLES]
    ok(len(ids) == len(set(ids)), 'duplicate ids')

    manifest = []
    sizes = {}
    for ex in EXAMPLES:
        i = ex['id']
        text = json.dumps(ex['scene'], ensure_ascii=False, separators=(',', ':')) + '\n'
        ok(len(text.encode('utf-8')) < MAX_BYTES, '%s is %d bytes' % (i, len(text)))
        write(os.path.join(SCENES, i + '.json'), text)
        write(os.path.join(THUMBS, i + '.svg'), thumb_svg(ex))
        sizes[i] = len(text.encode('utf-8'))
        entry = {'id': i, 'title': ex['title'], 'category': ex['category'],
                 'scene': 'examples/scenes/%s.json' % i, 'thumb': 'examples/thumbs/%s.svg' % i,
                 'blurb': ex['blurb'], 'credit': ex['credit'], 'tags': ex['tags'], 'level': ex['level']}
        if ex['seed']:
            entry['seed'] = True
        manifest.append(entry)

    # entry with no scene and no image: pointers to public-domain stereograph collections
    manifest.insert(3, {
        'id': 'public-domain-stereographs', 'title': 'Public-domain stereographs: pairs to be added', 'category': 'historical',
        'scene': None, 'thumb': None,
        'blurb': 'A place held for photographic stereo pairs from public-domain collections, each to be added with its catalogue record.',
        'credit': 'Candidate sources: the stereograph cards collection of the Library of Congress Prints and Photographs Division; the Robert N. Dennis collection of stereoscopic views, New York Public Library. No image is included here yet, and none will be added without a clear licence or public-domain status and its catalogue record.',
        'tags': ['photographs', 'stereograph', 'public domain', 'collections'], 'level': 'intro', 'seed': True,
        'links': [
            {'label': 'Library of Congress: Stereograph Cards', 'url': 'https://www.loc.gov/collections/stereograph-cards/'},
            {'label': 'NYPL: Robert N. Dennis collection of stereoscopic views', 'url': 'https://digitalcollections.nypl.org/collections/robert-n-dennis-collection-of-stereoscopic-views'},
        ]})

    # merge the atlas manifest if the converter has produced one
    am = os.path.join(EX, 'atlas-manifest.json')
    merged = 0
    if os.path.exists(am):
        with open(am, encoding='utf-8') as f:
            data = json.load(f)
        items = data if isinstance(data, list) else data.get('examples', data.get('entries', []))
        have = {m['id'] for m in manifest}
        for it in items:
            if it.get('id') and it['id'] not in have:
                manifest.append(it)
                have.add(it['id'])
                merged += 1
    order = {c: k for k, c in enumerate(CATEGORIES)}
    manifest = [m for _, m in sorted(enumerate(manifest), key=lambda t: (order.get(t[1].get('category'), 99), t[0]))]
    write(os.path.join(EX, 'manifest.json'), json.dumps(manifest, ensure_ascii=False, indent=1) + '\n')

    # refresh the noscript list in the gallery page
    page = os.path.join(EX, 'index.html')
    if os.path.exists(page):
        with open(page, encoding='utf-8') as f:
            src = f.read()
        a, b = '<!-- noscript:start -->', '<!-- noscript:end -->'
        if a in src and b in src:
            items = []
            for m in manifest:
                e = html.escape
                if m.get('scene'):
                    link = '<a href="/walleye/viewer/?scene=%s&amp;from=%s">%s</a>' % (e(m['scene']), e(m['id']), e(m['title']))
                else:
                    link = e(m['title'])
                items.append('<li id="ns-%s">%s (%s, %s%s). %s</li>' % (
                    e(m['id']), link, e(m.get('category', '')), e(m.get('level', '')),
                    ', seed' if m.get('seed') else '', e(m.get('blurb', ''))))
            block = a + '\n<ul>\n' + '\n'.join(items) + '\n</ul>\n' + b
            src = src[:src.index(a)] + block + src[src.index(b) + len(b):]
            write(page, src)

    total = sum(sizes.values())
    print('%d examples (+%d merged from atlas), scenes total %.1f KB, largest %s %.1f KB' % (
        len(EXAMPLES), merged, total / 1024, max(sizes, key=sizes.get), max(sizes.values()) / 1024))
    for c in CATEGORIES:
        print(c + ':', ', '.join(m['id'] for m in manifest if m.get('category') == c))
    return 0


if __name__ == '__main__':
    sys.exit(main())
