/* Walleye: the viewer page (view.html). One item at a time, two pictures, everything needed to move around drawn inside both.
 *
 *   1  helpers, settings            4  photographs, test card         7  gestures, fused cursor
 *   2  colours and materials        5  layout and painting            8  panels: list, library, fit, about, keys, menus
 *   3  building an item in three.js 6  the view: turn, zoom, spin     9  items, keys, start
 *
 * Settings shared with every Walleye page (mode, eye spacing, screen size, depth) are Walleye.settings; what only this
 * page needs (picture size, gap, nudged photographs, see-through, sides) is kept under 'walleye-view'.
 * Stereo is off-axis: the two cameras are parallel and each picture is shifted, so nothing is ever higher for one eye
 * than for the other. One WebGL renderer draws both eyes, one after the other, and each is copied to its canvas.
 */
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const W = window.Walleye;

/* ------------------------------------------------------------------ 1. helpers, settings */
const $ = id => document.getElementById(id);
const all = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = a => ((((a + 180) % 360) + 360) % 360) - 180;
const num = (x, d) => (x !== null && x !== '' && isFinite(+x) ? +x : d);
const icon = (n, c = '') => `<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const media = q => matchMedia(q);
const still = media('(prefers-reduced-motion: reduce)'),
  coarse = media('(pointer: coarse)');
const disk = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      /* private window */
    }
  },
};
const parse = s => {
  try {
    return JSON.parse(s) || null;
  } catch (e) {
    return null;
  }
};

const MODES = [
  ['parallel', 'Parallel', 'Look through the screen, as if at something far away.'],
  ['cross', 'Cross-eyed', 'Look at a point halfway to the screen. The pictures swap sides.'],
  ['anaglyph', 'Red-cyan', 'One picture, for red-cyan glasses. Red over the left eye.'],
  ['wiggle', 'Wiggle', 'One picture that rocks between the two eyes. Nothing to learn.'],
  ['mono', 'One picture', 'No stereo.'],
];
const modeName = m => MODES.find(x => x[0] === m)[1];
const isPairMode = m => m === 'parallel' || m === 'cross';

const seen = parse(disk.get('walleye-view')),
  old = parse(disk.get('walleye'));
const mine = Object.assign({ sizes: {}, gap: 12, nudge: {}, glass: false, sides: false, fused: true, about: null, met: false, ringed: false }, seen || {});
if (!seen && old)
  Object.assign(mine, {
    nudge: old.nudge || {},
    glass: !!old.glass,
    sides: !!old.orient,
    fused: old.fused !== false,
    gap: num(old.gap, 12),
    met: true,
  });
const keep = () => disk.set('walleye-view', JSON.stringify(mine));

const QS = new URLSearchParams(location.search);
const isSet = !!disk.get('walleye-settings'); // set up already, here or on the set-up page
let mode = MODES.some(m => m[0] === QS.get('mode')) ? QS.get('mode') : isSet ? W.settings.mode : 'parallel';
const pxmm = () => W.settings.pxPerMm;

/* ------------------------------------------------------------------ 2. colours and materials */
// Scene colours by name, for the light and the dark plate (the same values as --wy-scene-* in walleye.css). They are
// here as well because thumbnails are always drawn light, whatever the page is.
const TOKENS = {
  ink: ['#17212b', '#e6ebef'],
  accent: ['#0e6478', '#74c6d8'],
  up: ['#b5371b', '#f28c6e'],
  low: ['#3d57a8', '#9db0f5'],
  surface: ['#c3d3d8', '#8ea3ab'],
  muted: ['#66757f', '#8c9ba6'],
  plain: ['#7a5f12', '#d9c07c'],
  faint: ['#b3bfc7', '#4a5964'],
  'axis-x': ['#b5371b', '#f28c6e'],
  'axis-y': ['#2f7d4a', '#72c48c'],
  'axis-z': ['#3d57a8', '#9db0f5'],
  bg: ['#fbfcfc', '#161e25'],
  near: ['#b5371b', '#f28c6e'],
  far: ['#0e6478', '#74c6d8'],
  net: ['#17212b', '#0b1216'],
  model: ['#dfe6ec', '#93a4b1'],
};
let dark = W.theme.get() === 'dark';
const probe = document.createElement('canvas').getContext('2d');
const lum = c => {
  const f = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const n = parseInt(c.slice(1), 16);
  return 0.2126 * f((n >> 16) / 255) + 0.7152 * f(((n >> 8) & 255) / 255) + 0.0722 * f((n & 255) / 255);
};
const mixHex = (a, b, t) => {
  const p = parseInt(a.slice(1), 16),
    q = parseInt(b.slice(1), 16);
  return (
    '#' +
    [16, 8, 0]
      .map(s =>
        Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
const cssMemo = {};
// a colour for the present theme. thin: a line, a dot or a word, which a colour chosen for white paper may lose on the
// dark plate, so it is lightened there until it shows
function colour(role, thin) {
  if (Array.isArray(role)) return role[dark ? 1 : 0];
  if (TOKENS[role]) return TOKENS[role][dark ? 1 : 0];
  const key = role + (thin ? 1 : 0) + (dark ? 1 : 0);
  if (cssMemo[key]) return cssMemo[key];
  probe.fillStyle = TOKENS.ink[0];
  probe.fillStyle = String(role);
  let c = probe.fillStyle;
  if (c[0] !== '#') {
    const m = c.match(/[\d.]+/g).map(Number);
    c =
      '#' +
      m
        .slice(0, 3)
        .map(v => Math.round(v).toString(16).padStart(2, '0'))
        .join('');
  }
  if (dark && thin) for (let k = 0; k < 8 && (lum(c) + 0.05) / (lum(TOKENS.bg[1]) + 0.05) < 3.2; k++) c = mixHex(c, '#e6ebef', 0.18);
  return (cssMemo[key] = c);
}
function tint(m, role, thin, dim = 1) {
  m.userData.role = role;
  m.userData.thin = !!thin;
  m.userData.dim = dim;
  retint(m);
  return m;
}
function retint(m) {
  const u = m.userData;
  if (u.role) {
    m.color.set(colour(u.role, u.thin));
    if (u.dim !== 1) m.color.multiplyScalar(u.dim);
  }
}

const lineMat = (role, width, o = {}) => {
  const m = tint(new LineMaterial({ linewidth: width, fog: true, ...o }), role, role !== 'net');
  m.userData.w = width;
  return m;
};
function segs(pts, mat, order = 3) {
  const g = new LineSegmentsGeometry();
  g.setPositions(pts);
  const l = new LineSegments2(g, mat);
  l.renderOrder = order;
  return l;
}
// back faces first, then front faces, so that see-through surfaces look right
function surfaceMats(role, { alpha = 1, back = null, flat = false } = {}) {
  const opt = { shininess: 16, specular: 0x222222, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  return [THREE.BackSide, THREE.FrontSide].map((side, k) => {
    const m = tint(flat ? new THREE.MeshBasicMaterial({ side, fog: false }) : new THREE.MeshPhongMaterial({ side, ...opt }), k ? role : back || role, false, k || back || flat ? 1 : 0.86);
    m.userData.surf = true;
    m.userData.alpha = alpha;
    return m;
  });
}
function skin(geo, mats) {
  const g = new THREE.Group();
  mats.forEach((m, k) => {
    const x = new THREE.Mesh(geo, m);
    x.renderOrder = 1 + k;
    g.add(x);
  });
  return g;
}

// words in the picture: text with a halo of the plate's colour. `size` is the letter height in units of the ball at
// first; fitWords() keeps it readable whatever the size of the picture.
const FONT = 'Hyperlegible, system-ui, sans-serif';
function word(text, role, { size = 0.09, weight = 500, at = [0, 0, 0], ax = 0.5, dx = 0, dy = 0 } = {}) {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ depthWrite: false, depthTest: false, transparent: true, fog: false, premultipliedAlpha: true }),
  );
  sp.position.set(...at);
  sp.renderOrder = 9;
  sp.userData.word = { text: String(text), role, size, weight, ax, dx, dy };
  paintWord(sp);
  return sp;
}
function paintWord(sp) {
  const w = sp.userData.word,
    c = document.createElement('canvas'),
    x = c.getContext('2d'),
    px = 40,
    pad = 9,
    font = `${w.weight} ${px}px ${FONT}`;
  x.font = font;
  c.width = Math.ceil(x.measureText(w.text).width) + 2 * pad;
  c.height = Math.ceil(px * 1.2) + 2 * pad;
  x.font = font;
  x.textBaseline = 'middle';
  x.lineJoin = 'round';
  x.lineWidth = 11;
  x.strokeStyle = colour('bg');
  x.strokeText(w.text, pad, c.height / 2 + 2);
  x.fillStyle = colour(w.role, true);
  x.fillText(w.text, pad, c.height / 2 + 2);
  sp.material.map?.dispose();
  const t = new THREE.CanvasTexture(c);
  t.premultiplyAlpha = true;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  sp.material.map = t;
  sp.material.needsUpdate = true;
  w.asp = c.width / c.height;
  w.em = c.height / px;
}

/* ------------------------------------------------------------------ 3. building an item in three.js */
const DIST = 7,
  FILL = 0.4093; // camera distance in radii, and how much of the picture the ball takes
const UNIT = 2.47 / 300; // one "pixel" of a scene's point radius, in units of the ball
const scene3 = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera();
scene3.add(cam);
const head = new THREE.DirectionalLight(0xffffff, 1.5);
head.position.set(0.4, 0.7, 1);
cam.add(head);
scene3.add(new THREE.AmbientLight(0xffffff, 0.95));
const fog = new THREE.Fog(0xffffff, 1, 10);
let gl = null;
try {
  gl = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  gl.setPixelRatio(1);
  gl.domElement.addEventListener('webglcontextlost', ev => {
    ev.preventDefault();
  });
  gl.domElement.addEventListener('webglcontextrestored', () => redraw());
} catch (e) {
  gl = null;
}

const cache = new Map(); // built items by id, the oldest let go first
function remember(id, e) {
  cache.delete(id);
  cache.set(id, e);
  for (const [k, v] of cache) {
    if (cache.size <= 8) break;
    if (v !== now && k !== id) {
      cache.delete(k);
      letGo(v);
    }
  }
}
function letGo(e) {
  e.live?.leave?.();
  [e.obj, e.old].forEach(x =>
    x?.traverse(o => {
      o.geometry?.dispose();
      [].concat(o.material || []).forEach(m => {
        m.map?.dispose();
        m.dispose();
      });
    }),
  );
}
function gather(e) {
  // the parts that change with size, theme and see-through
  e.lines = new Set();
  e.words = [];
  e.surf = new Set();
  e.mats = new Set();
  e.guides = [];
  e.obj.traverse(o => {
    if (o.userData.word) e.words.push(o);
    if (o.userData.guide) e.guides.push(o);
    [].concat(o.material || []).forEach(m => {
      e.mats.add(m);
      if (m.isLineMaterial) e.lines.add(m);
      if (m.userData.surf) e.surf.add(m);
    });
  });
  e.themed = null;
  return e;
}
function dress(e, glass) {
  // theme and see-through, only when they have changed
  if (e.themed !== dark) {
    e.mats.forEach(retint);
    e.words.forEach(paintWord);
    e.mats.forEach(m => {
      if (m.uniforms?.ink) m.uniforms.ink.value.set(colour('ink'));
    });
    e.themed = dark;
  }
  e.surf.forEach(m => {
    if (m.userData.glass === glass) return;
    const a = m.userData.alpha ?? 1;
    m.userData.glass = glass;
    m.transparent = glass || a < 1;
    m.opacity = (glass ? 0.4 : 1) * a;
    m.depthWrite = !m.transparent;
    m.needsUpdate = true;
  });
}
function measure(e, w, h, zoom) {
  // line widths and words follow the picture's size, gently
  const S = Math.min(w, h),
    k = clamp(Math.sqrt(S / 230), 0.9, 1.7) * zoom ** 0.35,
    unit = ((S * FILL) / (DIST / Math.sqrt(DIST * DIST - 1))) * zoom;
  e.lines.forEach(m => {
    m.resolution.set(w, h);
    m.linewidth = m.userData.w * k;
  });
  e.words.forEach(sp => {
    const u = sp.userData.word,
      s0 = sp.userData.scale0 || 1,
      em = clamp((u.size * unit) / zoom ** 0.6, 11.5, 30) / unit / s0,
      H = em * u.em,
      Wd = H * u.asp;
    sp.scale.set(Wd, H, 1);
    sp.center.set(u.ax - (u.dx * em) / Wd, 0.5 - (u.dy * em) / H);
  });
}

async function fetchJSON(src) {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`${src} answered ${r.status}`);
  return r.json();
}
function ring(axis, r, n = 192) {
  const out = [],
    b =
      axis === 0
        ? [
            [0, 1, 0],
            [0, 0, 1],
          ]
        : axis === 1
          ? [
              [1, 0, 0],
              [0, 0, 1],
            ]
          : [
              [1, 0, 0],
              [0, 1, 0],
            ];
  const P = a => [0, 1, 2].map(k => r * (Math.cos(a) * b[0][k] + Math.sin(a) * b[1][k]));
  for (let k = 0; k < n; k++) out.push(...P((2 * Math.PI * k) / n), ...P((2 * Math.PI * (k + 1)) / n));
  return out;
}
function ballObj(equator = true) {
  // a glass ball: hardly there in the middle, a clear outline for each eye
  const g = new THREE.Group(),
    m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ink: { value: new THREE.Color(colour('ink')) } },
      vertexShader:
        'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-p.xyz); gl_Position = projectionMatrix*p; }',
      fragmentShader:
        'uniform vec3 ink; varying vec3 n; varying vec3 v; void main(){ float r = 1.-abs(dot(n,v)); gl_FragColor = vec4(ink, pow(r,7.)*.7+.02); }',
    });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), m);
  s.renderOrder = 5;
  g.add(s);
  if (equator) g.add(segs(ring(2, 1), lineMat('muted', 1, { transparent: true, opacity: 0.6 })));
  return g;
}

// the test sphere, from the stereo set-up of "The critical catenoid, in pictures": a glass ball with a wire cube inside and
// three points, near (vermilion), centre and far (teal), on a diameter. z-up, as in the original.
function sphereObj() {
  const g = new THREE.Group(),
    z = new THREE.Group();
  z.rotation.x = -Math.PI / 2;
  g.add(z);
  const PX = 1 / 220,
    flat = (role, o = {}) => tint(new THREE.MeshBasicMaterial({ fog: false, ...o }), role); // the original drew one unit as 220 px
  const put = (geo, m, order, at) => {
    const x = new THREE.Mesh(geo, m);
    x.renderOrder = order;
    if (at) x.position.set(...at);
    z.add(x);
  };
  put(new THREE.SphereGeometry(1.012, 96, 64), flat('ink', { side: THREE.BackSide, depthWrite: false }), 0); // the ball's outline, seen from either eye
  put(new THREE.SphereGeometry(0.995, 96, 64), flat('bg'), 1); // its depth splits the equator front from back
  z.add(segs(ring(2, 1), lineMat(['#59646d', '#a2b0bb'], 1), 2));
  const dash = lineMat(['#7a8794', '#6d7d8a'], 0.9, { dashed: true, dashSize: 0.02, gapSize: 0.022 });
  dash.depthFunc = THREE.GreaterDepth;
  const back = segs(ring(2, 1), dash, 3);
  back.computeLineDistances();
  z.add(back);
  const c = [],
    h = 0.5; // the cube, drawn over everything as in the original
  for (const i of [0, 1, 2])
    for (const s1 of [-h, h])
      for (const s2 of [-h, h]) {
        const A = [0, 0, 0],
          B = [0, 0, 0];
        A[i] = -h;
        B[i] = h;
        A[(i + 1) % 3] = B[(i + 1) % 3] = s1;
        A[(i + 2) % 3] = B[(i + 2) % 3] = s2;
        c.push(...A, ...B);
      }
  const cube = lineMat('ink', 1.3);
  cube.depthTest = false;
  z.add(segs(c, cube, 4));
  const P = [0.18534, -0.91258, -0.08746];
  [
    [P, 'near', 'near', 1, -0.75, 0.1],
    [[0, 0, 0], 'ink', 'centre', 0, 0.6, -0.45],
    [P.map(v => -v), 'far', 'far', 0, 0.65, 0.2],
  ].forEach(([at, role, t, ax, dx, dy]) => {
    put(new THREE.SphereGeometry(6.7 * PX, 24, 16), flat('bg', { depthTest: false }), 5, at);
    put(new THREE.SphereGeometry(5.5 * PX, 24, 16), flat(role, { depthTest: false }), 6, at);
    z.add(word(t, role, { size: 0.085, at, ax, dx, dy }));
  });
  return g;
}

// front, rear, left, right, top and bottom marked around an item, with the three great circles through them
const SIDES = [
  ['FRONT', [0, 0, 1], ['#b5371b', '#f28c6e']],
  ['REAR', [0, 0, -1], ['#2a5d8c', '#8dbbe6']],
  ['RIGHT', [1, 0, 0], ['#7a4a86', '#cfa6da']],
  ['LEFT', [-1, 0, 0], ['#3c7a54', '#86cfa2']],
  ['TOP', [0, 1, 0], ['#7d5f18', '#dcc07a']],
  ['BOTTOM', [0, -1, 0], ['#5b6976', '#a9b7c3']],
];
let sides = null;
function sidesObj() {
  if (sides) return sides;
  const obj = new THREE.Group();
  obj.add(
    segs([...ring(0, 1), ...ring(1, 1), ...ring(2, 1)], lineMat(['#7a8794', '#6d7d8a'], 0.9, { transparent: true, opacity: 0.55, fog: false })),
  );
  SIDES.forEach(([t, v, role]) => obj.add(word(t, role, { size: 0.075, weight: 650, at: v.map(c => c * 0.97) })));
  return (sides = gather({ obj }));
}

// a computed surface on its parameter grid (data/*.json): rows by columns, the last column repeating the first; z is up
async function gridData(it) {
  const d = await fetchJSON(it.src),
    bin = atob(d.X),
    u8 = Uint8Array.from(bin, c => c.charCodeAt(0));
  d.P = Float32Array.from(new Int16Array(u8.buffer), v => v / d.quant);
  return d;
}
function gridObj(it, d) {
  const X = d.P,
    R = d.rows,
    C = d.cols,
    Cp = C - 1,
    P = (i, j) => 3 * (i * C + j),
    nrm = new Float32Array(X.length);
  for (let i = 0; i < R; i++)
    for (let j = 0; j < C; j++) {
      const a = P(Math.min(R - 1, i + 1), j),
        b = P(Math.max(0, i - 1), j),
        c = P(i, (j + 1) % Cp),
        e = P(i, (j - 1 + Cp) % Cp);
      const t = [0, 1, 2].map(k => X[a + k] - X[b + k]),
        s = [0, 1, 2].map(k => X[c + k] - X[e + k]);
      const n = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]],
        L = Math.hypot(...n) || 1;
      n.forEach((v, k) => {
        nrm[P(i, j) + k] = v / L;
      });
    }
  const idx = new Uint32Array((R - 1) * (C - 1) * 6);
  let t = 0;
  for (let i = 0; i < R - 1; i++)
    for (let j = 0; j < C - 1; j++) {
      const a = i * C + j;
      idx.set([a, a + C, a + 1, a + 1, a + C, a + C + 1], t);
      t += 6;
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(X, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const g = skin(geo, surfaceMats(it.color || 'model')),
    run = (p, n) => {
      const a = [];
      for (let k = 0; k < n; k++) a.push(...X.slice(p(k), p(k) + 3), ...X.slice(p(k + 1), p(k + 1) + 3));
      return a;
    };
  const row = i => run(j => P(i, j), C - 1),
    col = j => run(i => P(i, j), R - 1),
    net = [],
    n = d.n || 1,
    per = (C - 1) / n;
  for (let k = 0; k < n; k++) for (const f of [0, 0.25, 0.5, 0.75]) net.push(...col(Math.round(k * per + f * per) % (C - 1)));
  for (const i of [Math.round((R - 1) * 0.25), Math.round((R - 1) * 0.75)]) net.push(...row(i));
  g.add(
    segs(net, lineMat('net', 0.8, { transparent: true, opacity: 0.45 })),
    segs(row((R - 1) / 2), lineMat('accent', 1.6)),
    segs([...row(0), ...row(R - 1)], lineMat('up', 2.6)),
  );
  g.rotation.x = -Math.PI / 2;
  return g;
}

// a model file: centred, scaled to the unit ball, its up axis turned to the screen's up
const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer;
async function meshObj(it) {
  const f = it.format || (it.src.match(/\.(stl|ply|obj|glb|gltf)$/i) || [0, 'json'])[1].toLowerCase(),
    load = async (file, name) => new (await import(`three/addons/loaders/${file}.js`))[name]().loadAsync(it.src);
  const wear = geo => {
    const mats = surfaceMats(it.color || 'model');
    if (geo.attributes.color)
      mats.forEach(m => {
        m.vertexColors = true;
        tint(m, ['#ffffff', '#ffffff']);
      });
    return skin(geo, mats);
  };
  let obj;
  if (f === 'json') {
    // packed by tools/add_mesh.py
    const d = await fetchJSON(it.src),
      geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b64(d.V)), 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(b64(d.F)), 1));
    if (d.C) geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b64(d.C)), 3, true));
    geo.computeVertexNormals();
    obj = wear(geo);
  } else if (f === 'stl' || f === 'ply') {
    const geo = await (f === 'stl' ? load('STLLoader', 'STLLoader') : load('PLYLoader', 'PLYLoader'));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    obj = wear(geo);
  } else if (f === 'obj') {
    obj = new THREE.Group();
    (await load('OBJLoader', 'OBJLoader')).traverse(o => {
      if (o.isMesh) {
        o.geometry.computeVertexNormals();
        obj.add(wear(o.geometry));
      }
    });
  } else {
    obj = (await load('GLTFLoader', 'GLTFLoader')).scene;
    obj.traverse(o =>
      [].concat(o.material || []).forEach(m => {
        m.userData.surf = true;
        m.userData.alpha = m.opacity;
      }),
    );
  }
  const wrapd = new THREE.Group(),
    outer = new THREE.Group();
  wrapd.add(obj);
  outer.add(wrapd);
  if (it.up === 'z') obj.rotation.x = -Math.PI / 2;
  else if (it.up === 'x') obj.rotation.z = Math.PI / 2;
  wrapd.updateMatrixWorld(true);
  const mid = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()),
    v = new THREE.Vector3();
  let far = 0;
  obj.traverse(o => {
    const p = o.isMesh && o.geometry.attributes.position;
    if (p) for (let i = 0; i < p.count; i++) far = Math.max(far, v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).distanceToSquared(mid));
  });
  wrapd.position.copy(mid).multiplyScalar(-1);
  outer.scale.setScalar(1 / (Math.sqrt(far) || 1));
  return outer;
}

// faces of a scene as triangles with their normals: smooth across a curved surface (also where its two ends meet, and across
// the seam of a one-sided one), sharp at the edges of a solid
function facesGeo(B, list) {
  const V = B.V,
    q = 1e4 / B.radius,
    weld = new Map(),
    id = i => {
      const k = Math.round(V[3 * i] * q) + ',' + Math.round(V[3 * i + 1] * q) + ',' + Math.round(V[3 * i + 2] * q);
      let w = weld.get(k);
      if (w === undefined) {
        w = weld.size;
        weld.set(k, w);
      }
      return w;
    };
  const n = list.length,
    N = new Float64Array(3 * n),
    ids = [],
    at = [],
    memo = new Map();
  let tris = 0;
  list.forEach((f, k) => {
    const I = f.i;
    let x = 0,
      y = 0,
      z = 0;
    for (let a = 0; a < I.length; a++) {
      const p = 3 * I[a],
        r = 3 * I[(a + 1) % I.length];
      x += (V[p + 1] - V[r + 1]) * (V[p + 2] + V[r + 2]);
      y += (V[p + 2] - V[r + 2]) * (V[p] + V[r]);
      z += (V[p] - V[r]) * (V[p + 1] + V[r + 1]);
    }
    N[3 * k] = x;
    N[3 * k + 1] = y;
    N[3 * k + 2] = z;
    tris += I.length - 2;
    ids.push(
      I.map(i => {
        let w = memo.get(i);
        if (w === undefined) {
          w = id(i);
          memo.set(i, w);
        }
        (at[w] || (at[w] = [])).push(k);
        return w;
      }),
    );
  });
  const pos = new Float32Array(9 * tris),
    nor = new Float32Array(9 * tris),
    len = k => Math.hypot(N[3 * k], N[3 * k + 1], N[3 * k + 2]) || 1;
  let o = 0;
  const L = Array.from({ length: n }, (_, k) => len(k));
  list.forEach((f, k) => {
    const lim = f.m ? 0.2 : 0.79,
      ns = ids[k].map(w => {
        let x = 0,
          y = 0,
          z = 0;
        for (const j of at[w]) {
          const d = N[3 * k] * N[3 * j] + N[3 * k + 1] * N[3 * j + 1] + N[3 * k + 2] * N[3 * j + 2];
          if (Math.abs(d) < lim * L[k] * L[j]) continue;
          const s = d < 0 ? -1 : 1;
          x += s * N[3 * j];
          y += s * N[3 * j + 1];
          z += s * N[3 * j + 2];
        }
        const l = Math.hypot(x, y, z) || 1;
        return [x / l, y / l, z / l];
      });
    for (let a = 1; a + 1 < f.i.length; a++)
      for (const c of [0, a, a + 1]) {
        const p = 3 * f.i[c];
        pos[o] = V[p];
        pos[o + 1] = V[p + 1];
        pos[o + 2] = V[p + 2];
        nor.set(ns[c], o);
        o += 3;
      }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return geo;
}
// a scene in the walleye format (reference/scene-format.md), built by lib/walleye.js and drawn here. `mats` keeps the materials
// between rebuilds, which is what makes a slider smooth.
function sceneObj(s, mats) {
  const B = W._buildScene(s),
    V = B.V,
    rad = B.radius || 1,
    g = new THREE.Group(),
    P = i => [V[3 * i], V[3 * i + 1], V[3 * i + 2]];
  const mat = (key, make) => {
    if (!mats.has(key)) mats.set(key, make());
    return mats.get(key);
  };
  const lines = new Map();
  for (let k = 0; k < B.segs.length; k += 3) {
    const st = B.segs[k + 2];
    if (!lines.has(st)) lines.set(st, []);
    lines.get(st).push(...P(B.segs[k]), ...P(B.segs[k + 1]));
  }
  lines.forEach((pts, st) => {
    const S = B.styles[st],
      l = segs(
        pts,
        mat(`l${S.color}|${S.width}|${S.alpha}`, () => lineMat(S.color, S.width, S.alpha < 1 ? { transparent: true, opacity: S.alpha } : {})),
      );
    l.userData.guide = S.guide;
    g.add(l);
  });
  // a scene that draws its own parameter lines (a '...-net' generator, reference/scene-format.md) needs none from us
  if (B.net.length && ![].concat(s.lines || []).some(l => /-net$/.test(l?.generator || ''))) {
    const pts = [];
    B.net.forEach(i => pts.push(V[3 * i], V[3 * i + 1], V[3 * i + 2]));
    g.add(
      segs(
        pts,
        mat('net', () => lineMat('net', 0.8, { transparent: true, opacity: 0.32 })),
      ),
    );
  }
  const faces = new Map();
  B.faces.forEach(f => {
    if (!faces.has(f.s)) faces.set(f.s, []);
    faces.get(f.s).push(f);
  });
  faces.forEach((list, k) => {
    const f = B.faceStyles[k];
    g.add(
      skin(
        facesGeo(B, list),
        mat(`f${f.color}|${f.alpha}|${f.back}|${f.flat}`, () => surfaceMats(f.color, f)),
      ),
    );
  });
  const dots = new Map();
  B.pts.forEach(q => {
    const key = `p${q.color}|${q.radius}|${q.hollow}`;
    if (!dots.has(key)) dots.set(key, []);
    dots.get(key).push(q);
  });
  dots.forEach((list, key) => {
    const q0 = list[0],
      m = mat(key, () => tint(new THREE.MeshPhongMaterial({ shininess: 30, transparent: q0.hollow, opacity: q0.hollow ? 0.35 : 1 }), q0.color, true));
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(q0.radius * UNIT * rad, 20, 14), m, list.length),
      M = new THREE.Matrix4();
    list.forEach((q, k) => {
      M.makeTranslation(...P(q.i));
      mesh.setMatrixAt(k, M);
    });
    mesh.renderOrder = 4;
    g.add(mesh);
    list.forEach(q => {
      if (q.label == null) return;
      const w = word(q.label, q.color, { at: P(q.i), ax: 0, dx: 0.25 + q.radius * 0.055, dy: 0.45 });
      w.userData.scale0 = 1 / rad;
      g.add(w);
    });
  });
  if (B.sphere) {
    const b = ballObj(false);
    b.position.set(...B.sphere.c);
    b.scale.setScalar(B.sphere.r);
    g.add(b);
  }
  const outer = new THREE.Group();
  g.position.set(...B.center.map(c => -c));
  outer.add(g);
  outer.scale.setScalar(1 / rad);
  return outer;
}

const deg = (v, isDeg) => (isDeg ? v : (v * 180) / Math.PI);
function startOf(it, s) {
  // catalog angles are radians, as they always were; scene angles are degrees
  const v = s?.view || {},
    big = Math.abs(num(it.yaw, 0)) > 6.3 || Math.abs(num(it.pitch, 0)) > 1.6;
  return {
    yaw: it.yaw != null ? wrap(deg(+it.yaw, big)) : wrap(num(v.yaw, s ? 30 : 28.65)),
    pitch: clamp(it.pitch != null ? deg(+it.pitch, big) : num(v.pitch, s ? 20 : 21.8), -85, 85),
    zoom: clamp(num(v.zoom, 1), 0.5, 12),
  };
}
// ---- demos and tools: what a module may ask of the viewer
const hostFor = e => ({
  refresh: () => refresh(e),
  say: t => now === e && toast(t),
  steps: () => now === e && capText(),
  panel: () => now === e && about(),
  ease: v => now === e && easeTo({ yaw: view.yaw, pitch: view.pitch, zoom: view.zoom, pan: [0, 0], ...v }),
  spin: on => now === e && spin(on),
  play: on => now === e && play(on),
  view: () => ({ ...view }),
  mode: () => mode,
  mm: () => pxmm(), // CSS px in a millimetre
  size: () => Math.min(PW, PH),
  colour,
  still: () => still.matches,
  open: addItem,
  icon,
  esc,
});
const pack = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function load(L, t) {
  try {
    L.load?.(JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/'))))));
  } catch (e) {
    /* not one of ours */
  }
}
let queued = null;
function refresh(e) {
  // the state of a demo has changed: draw it again, once a frame however often it is asked
  if (queued) return;
  queued = requestAnimationFrame(() => {
    queued = null;
    if (now !== e) return;
    remake(e);
    if (e.slider) e.t = e.slider.knob.get();
    slideText();
    capText();
    paint();
  });
}
function remake(e) {
  if (e.live.photo) e.photo = e.live.photo();
  else {
    e.scene = e.live.scene();
    remesh(e);
  }
}
// the line through a place in a picture (x, y from its middle, in px), in the demo's own measure
function rayAt(E, ev) {
  const r = E.el.getBoundingClientRect(),
    e = now,
    S = Math.min(PW, PH),
    i = eyes.indexOf(E),
    eye = !isPairMode(mode) ? 0 : (mode === 'cross' ? 1 : -1) * (i ? -1 : 1),
    x = ev.clientX - r.left - r.width / 2,
    y = ev.clientY - r.top - r.height / 2,
    at = { u: x / PW + 0.5, v: y / PH + 0.5, eye };
  if (e.photo) {
    // a place on the picture itself, 0 to 1 each way, however it is zoomed
    const w = Math.min(PW, PH * e.photo.aspect) * view.zoom;
    at.u = (x - view.pan[0] * S) / w + 0.5;
    at.v = ((y - view.pan[1] * S) * e.photo.aspect) / w + 0.5;
    return at;
  }
  const D = e.dist,
    f = FILL * S * Math.sqrt(D * D - 1) * view.zoom,
    ex = (eye * baseline(e, S, opts())) / 2,
    a = (view.yaw * Math.PI) / 180,
    b = (view.pitch * Math.PI) / 180,
    back = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)],
    right = [Math.cos(a), 0, -Math.sin(a)],
    up = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]],
    cx = (x - (f * ex) / D - view.pan[0] * S) / f,
    cy = (-y + view.pan[1] * S) / f,
    B = e.scene.bounds || { center: [0, 0, 0], radius: 1 },
    d = [0, 1, 2].map(k => cx * right[k] + cy * up[k] - back[k]),
    l = Math.hypot(...d);
  at.o = [0, 1, 2].map(k => B.center[k] + B.radius * (back[k] * D + right[k] * ex));
  at.d = d.map(v => v / l);
  at.back = back;
  at.right = right;
  at.up = up;
  return at;
}
let mineNo = 0;
function addItem(it) {
  // a file of the reader's own: an item like any other, for this visit only
  const x = { group: 'Your files', level: 'intro', temp: true, note: '', ...it, id: 'your-file-' + ++mineNo };
  items.push(x);
  return go(items.length - 1);
}
async function build(it, first) {
  const e = { it, dist: DIST, base: 1, start: startOf(it), views: [], alt: it.title };
  if (it.kind === 'pair') {
    e.photo = await photoOf(it.src ? { src: it.src, layout: it.layout } : { left: it.L, right: it.R }, document.baseURI);
    return e;
  }
  let s = null,
    d = null;
  if (it.kind === 'live') {
    // a demo or a tool: a module that makes its scene as it goes (reference/live.md)
    const L = (e.live = (await import(new URL(it.src, document.baseURI))).default(hostFor(e)));
    if (first && QS.has('state')) load(L, QS.get('state'));
    e.start = startOf(it, { view: L.view });
    e.alt = L.alt || it.title;
    e.base = num(L.baseline, 1);
    if (L.distance) e.dist = L.distance;
    e.views = L.views || [];
    e.knobs = L.knobs || [];
    const k = e.knobs.find(x => x.play);
    if (k) {
      e.slider = Object.assign({ unit: '' }, k, { knob: k, value: k.get() });
      e.t = e.slider.value;
    }
    if (L.ready) await L.ready;
    if (L.photo) {
      e.photo = L.photo();
      return e;
    }
    s = e.scene = L.scene();
  } else if (it.kind === 'scene') {
    s = it.data || (await fetchJSON(it.src));
    if (!it.title) it.title = s.title || it.id;
    if (!it.note && s.caption) it.note = s.caption;
    if (!it.credit && s.credit) it.credit = s.credit;
    e.scene = s;
    e.start = startOf(it, s);
    e.alt = s.alt || it.title;
    e.base = clamp(num(s.stereo?.baseline, 1), 0, 4);
    if (s.distance) e.dist = clamp(+s.distance, 1.5, 50);
    e.views = (Array.isArray(s.views) ? s.views : []).filter(v => v && typeof v === 'object').slice(0, 6);
    if (s.pair) {
      e.photo = await photoOf(s.pair, new URL(it.src, document.baseURI).href);
      return e;
    }
    if (!(s.points || s.lines || s.mesh || s.surface || s.atlas))
      throw new Error(s.seed ? 'This one is only an idea so far: there is nothing to draw yet.' : 'This scene has nothing in it to draw.');
    if (s.slider) {
      e.slider = Object.assign({ min: 0, max: 1, label: 'Change', unit: '' }, s.slider);
      e.slider.value = num(s.slider.value, e.slider.min);
      W.applySlider(s, e.slider.value);
      e.t = e.slider.value;
    }
  } else if (it.kind === 'grid') d = await gridData(it);
  if (!gl) {
    e.flat = await flatOf(it, s, d);
    return e;
  }
  e.mats2 = new Map();
  const g = new THREE.Group();
  g.add(it.kind === 'sphere' ? sphereObj() : s ? sceneObj(s, e.mats2) : d ? gridObj(it, d) : await meshObj(it));
  if (it.ball) g.add(ballObj());
  e.obj = g;
  e.foggy = !!s;
  return gather(e);
}
function reshape(e, value) {
  // the slider moved: new geometry, same camera, same framing
  e.t = value;
  if (e.live) {
    e.slider.knob.set(value);
    remake(e);
    if (e === now) capText();
    return;
  }
  W.applySlider(e.scene, value);
  remesh(e);
}
function remesh(e) {
  if (e.flat) {
    e.flat = W._buildScene(e.scene);
    return;
  }
  // the parts just replaced are let go one step later: freed at once, the last user of a shader would take the shader with it,
  // and compiling it again takes a hundred times longer than the new geometry
  const was = e.obj.children[0],
    th = e.themed;
  e.old?.traverse(o => {
    o.geometry?.dispose();
    if (o.isSprite) {
      o.material.map?.dispose();
      o.material.dispose();
    }
    if (o.material?.uniforms?.ink) o.material.dispose();
  });
  e.old = was;
  e.obj.remove(was);
  e.obj.add(sceneObj(e.scene, e.mats2));
  gather(e);
  e.themed = th === dark ? th : null;
}
// without WebGL: the same item as a scene for the library's canvas drawing
async function flatOf(it, s, d) {
  if (s) return W._buildScene(s);
  const none = { axes: false, floor: false };
  if (it.kind === 'sphere') {
    const h = 0.5,
      v = [],
      P = [0.18534, -0.08746, 0.91258];
    for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) v.push([x, y, z]);
    return W._buildScene({
      guides: { ...none, sphere: 1 },
      bounds: { center: [0, 0, 0], radius: 1 },
      points: [P, [0, 0, 0], P.map(x => -x)],
      pointStyle: { radius: 4, labels: ['near', 'centre', 'far'] },
      mesh: {
        vertices: v,
        faces: [
          [0, 1, 3, 2],
          [4, 5, 7, 6],
          [0, 1, 5, 4],
          [2, 3, 7, 6],
        ],
        wire: 'only',
      },
    });
  }
  if (d) {
    const X = [],
      sj = Math.max(1, Math.ceil(d.cols / 90)),
      si = Math.max(1, Math.ceil(d.rows / 28));
    for (let j = 0; j < d.cols; j = j === d.cols - 1 ? d.cols : Math.min(d.cols - 1, j + sj)) {
      const r = [];
      for (let i = 0; i < d.rows; i = i === d.rows - 1 ? d.rows : Math.min(d.rows - 1, i + si)) {
        const p = 3 * (i * d.cols + j);
        r.push([d.P[p], d.P[p + 2], -d.P[p + 1]]);
      }
      X.push(r);
    }
    return W._buildScene({
      guides: { ...none, sphere: it.ball ? 1 : false },
      bounds: { center: [0, 0, 0], radius: 1 },
      surface: { type: 'grid', X },
    });
  }
  throw new Error('This model needs WebGL, which this browser has turned off. The scenes and photographs still work.');
}

/* ------------------------------------------------------------------ 4. photographs, test card */
const pictures = new Map();
function picture(url) {
  if (!pictures.has(url))
    pictures.set(
      url,
      new Promise((ok, no) => {
        const im = new Image();
        im.onload = () => ok(im);
        im.onerror = () => {
          pictures.delete(url);
          no(new Error(`${url.split('/').pop()} did not load.`));
        };
        im.src = url;
      }),
    );
  return pictures.get(url);
}
async function photoOf(p, base) {
  // one side-by-side file (src, layout) or two files (left, right), as in the scene format
  const get = async src => {
    const u = new URL(src, base).href;
    try {
      return await picture(u);
    } catch (e) {
      if (/^([a-z]+:|\/)/i.test(src) || !/\/scenes\/[^/]*$/.test(base)) throw e;
      return picture(new URL('../' + src, base).href);
    }
  };
  const whole = im => ({ im, x: 0, y: 0, w: im.naturalWidth, h: im.naturalHeight });
  let L, R;
  if (p.left && p.right) [L, R] = (await Promise.all([get(p.left), get(p.right)])).map(whole);
  else {
    const im = await get(p.src),
      w = im.naturalWidth / 2,
      h = im.naturalHeight,
      a = { im, x: 0, y: 0, w, h },
      b = { im, x: w, y: 0, w, h };
    [L, R] = p.layout === 'rl' ? [b, a] : [a, b];
  }
  return { L, R, shift: num(p.shift, 0), dy: num(p.dy, 0), aspect: L.w / L.h };
}
function drawPhoto(x, w, h, eye, e, o) {
  const p = e.photo,
    s = eye > 0 ? p.R : p.L,
    fit = (o.cover ? Math.max : Math.min)(w / s.w, h / s.h),
    k = fit * o.zoom,
    S = Math.min(w, h),
    nd = o.nudge || [0, 0];
  x.fillStyle = o.plate || colour('bg');
  x.fillRect(0, 0, w, h);
  x.imageSmoothingQuality = 'high';
  const cx = w / 2 + o.pan[0] * S + (eye * p.shift * k) / 2 + (eye > 0 ? (nd[0] / 1000) * s.w * k : 0),
    cy = h / 2 + o.pan[1] * S + (eye > 0 ? p.dy * k + (nd[1] / 1000) * s.h * k : 0);
  x.drawImage(s.im, s.x, s.y, s.w, s.h, cx - (s.w * k) / 2, cy - (s.h * k) / 2, s.w * k, s.h * k);
}
let testing = false;
function drawTest(x, w, h, eye) {
  const f = `650 ${Math.round(w * 0.06)}px ${FONT}`,
    near = -0.025 * w * eye,
    far = 0.012 * w * eye; // the left eye sees near things further right
  x.fillStyle = colour('bg');
  x.fillRect(0, 0, w, h);
  x.strokeStyle = colour('ink');
  x.lineWidth = w * 0.012;
  x.strokeRect(w * 0.04, h * 0.04, w * 0.92, h * 0.92);
  x.lineWidth = w * 0.006;
  x.beginPath();
  x.moveTo(w * 0.44, h / 2);
  x.lineTo(w * 0.56, h / 2);
  x.moveTo(w / 2, h * 0.44);
  x.lineTo(w / 2, h * 0.56);
  x.stroke();
  x.fillStyle = colour('near');
  x.fillRect(w * 0.14 + near, h * 0.16, w * 0.28, w * 0.26);
  x.fillStyle = colour('far');
  x.beginPath();
  x.arc(w * 0.7 + far, h * 0.71, w * 0.14, 0, 7);
  x.fill();
  x.fillStyle = colour('bg');
  x.font = f;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('FRONT', w * 0.28 + near, h * 0.16 + w * 0.13);
  x.fillText('BACK', w * 0.7 + far, h * 0.71);
}

/* ------------------------------------------------------------------ 5. layout and painting */
const stage = $('stage'),
  fuse = $('fuse'),
  eyes = [0, 1].map(i => {
    const el = $('eye' + i);
    return { el, cv: el.querySelector('canvas'), msg: el.querySelector('.msg'), menu: el.querySelector('.menu') };
  });
const huds = [$('hud0'), $('hud1')], // the name, over each picture
  overs = [$('over0'), $('over1')], // the controls, inside each picture
  caps = [$('cap0'), $('cap1')], // what a demo says, with its steps, under each picture
  slides = [$('slide0'), $('slide1')], // the sliders, under that
  fcur = all('.fcur');
let items = [],
  cur = -1,
  now = null; // the catalog, where we are in it, the built item on show
let PW = 300,
  PH = 300,
  apart = 312; // one picture's width and height, and centre to centre, in CSS px
const dpr = () => Math.min(2, devicePixelRatio || 1);
const flow = media('(max-width: 899px) and (orientation: portrait), (max-width: 599px)'),
  low = media('(max-height: 520px) and (min-width: 600px)');

function layout() {
  const two = isPairMode(mode),
    cs = getComputedStyle(stage),
    Wd = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
    Hd = stage.clientHeight;
  fuse.classList.toggle('one', !two);
  slides[0].parentNode.hidden = (low.matches || !!now?.live) && !rows.length; // elsewhere its room is kept, so that the pair stays put from item to item
  const hudH = huds[0].offsetHeight + caps[0].offsetHeight + slides[0].offsetHeight, // the name above, the words and the sliders below
    dots = two ? 20 : 6,
    edge = low.matches || flow.matches ? 4 : 14,
    strip = flow.matches || (low.matches && now?.live) ? 0 : $('strip').offsetHeight || (low.matches ? 44 : 56);
  const coachH = !flow.matches && !low.matches && !$('coach').hidden ? $('coach').offsetHeight + 12 : 0,
    room = Hd - dots - hudH - strip - 2 * edge,
    side = flow.matches ? 8 : 16;
  const mm = pxmm(),
    want = mine.sizes[mode] ? mine.sizes[mode] * mm : Infinity,
    ph = now?.photo && !testing ? now.photo.aspect : 1;
  const fitIn = tall => {
    if (!two) {
      const w = Math.min(Wd - 2 * side, tall * ph, want);
      return [w, w / ph];
    }
    const cap = W.settings.separationMm * mm,
      gap = Math.min(mine.gap, mode === 'parallel' ? 0.25 * cap : 1e9),
      across = (Wd - 2 * side - gap) / 2;
    let s = Math.min(across, tall, want);
    if (mode === 'parallel')
      s = Math.min(s, cap - gap); // the centres are never farther apart than the eyes allow
    else if (W.settings.crossMaxMm > 0) s = Math.min(s, W.settings.crossMaxMm * mm);
    else if (want === Infinity) s = Math.min(s, 110 * mm); // bigger is possible (Fit), but it asks the eyes to cross harder
    return [s, s];
  };
  let [w, h] = fitIn(room),
    top = (Hd - (dots + h + hudH)) / 2;
  if (coachH && top < coachH) {
    [w, h] = fitIn(room - coachH);
    top = Math.max(coachH, (Hd - strip - (dots + h + hudH)) / 2);
  }
  top = Math.max(edge, Math.min(top, Hd - strip - edge - (dots + h + hudH)));
  PW = Math.max(110, Math.floor(w));
  PH = Math.max(80, Math.floor(h));
  const gap = two ? mine.gap : 0;
  apart = PW + (mode === 'parallel' ? Math.min(gap, Math.max(0, W.settings.separationMm * mm - PW)) : gap);
  fuse.style.top = Math.round(top) + 'px';
  $('strip').style.setProperty('--lift', flow.matches ? '0' : Math.max(0, Math.round(Hd - top - dots - PH - hudH - strip - 28)) + 'px');
  fuse.style.setProperty('--pw', PW + 'px');
  fuse.style.setProperty('--ph', PH + 'px');
  fuse.style.setProperty('--gap', Math.round(apart - PW) + 'px');
  fuse.style.setProperty('--hw', (two ? PW : clamp(PW, 200, 340)) + 'px');
  if (flow.matches) document.documentElement.style.setProperty('--below', Math.round(stage.getBoundingClientRect().bottom + scrollY) + 'px');
  eyes.forEach(E => {
    const r = dpr(),
      a = Math.round(PW * r),
      b = Math.round(PH * r);
    if (E.cv.width !== a || E.cv.height !== b) {
      E.cv.width = a;
      E.cv.height = b;
    }
  });
  titles();
  capText(); // the size of its letters depends on the width
  lean();
  dial.hide();
  paint();
  if (!$('fit').hidden) fitSync();
}

const view = { yaw: 0, pitch: 0, zoom: 1, pan: [0, 0] };
const spare = [0, 1].map(() => document.createElement('canvas'));
// one eye's picture (-1 left, 1 right, 0 between) at w by h CSS px, r device px each
function drawEye(cv, e, eye, w, h, r, o) {
  const x = cv.getContext('2d', { alpha: false });
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.globalAlpha = 1;
  if (o.test) return drawTest(x, cv.width, cv.height, eye);
  if (!e) {
    x.fillStyle = colour('bg');
    x.fillRect(0, 0, cv.width, cv.height);
    return;
  }
  if (e.photo) return drawPhoto(x, cv.width, cv.height, eye, e, o);
  const S = Math.min(w, h),
    b = baseline(e, S, o);
  if (e.flat)
    return W._paintEye(x, e.flat, {
      w,
      h,
      dpr: r,
      eye,
      yaw: o.yaw,
      pitch: o.pitch,
      zoom: o.zoom,
      pan: o.pan,
      distance: e.dist,
      baseline: e.base,
      mode,
      tokens: Object.fromEntries(Object.keys(TOKENS).map(k => [k, colour(k)])),
    });
  const D = e.dist,
    f = FILL * S * Math.sqrt(D * D - 1) * o.zoom,
    ex = (eye * b) / 2,
    shift = (f * ex) / D,
    n = D * 0.12,
    far = D + 6,
    q = n / f;
  if (gl.domElement.width !== cv.width || gl.domElement.height !== cv.height) gl.setSize(cv.width, cv.height, false);
  // off-axis: the camera stands ex to the side, looking straight ahead, and its window slides so that the centre of the object stays put
  const y = (o.yaw * Math.PI) / 180,
    p = (o.pitch * Math.PI) / 180,
    dir = new THREE.Vector3(Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y));
  cam.position.copy(dir).multiplyScalar(D);
  cam.up.set(0, 1, 0);
  cam.lookAt(0, 0, 0);
  cam.translateX(ex);
  cam.updateMatrixWorld(true);
  const px = o.pan[0] * S,
    py = o.pan[1] * S;
  cam.projectionMatrix.makePerspective(q * (-w / 2 - shift - px), q * (w / 2 - shift - px), q * (h / 2 + py), q * (-h / 2 + py), n, far);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const plate = o.plate || colour('bg');
  gl.setClearColor(plate, 1);
  if (e.foggy) {
    fog.color.set(plate);
    fog.near = D - 0.5;
    fog.far = D + 3.6;
    scene3.fog = fog;
  } else scene3.fog = null;
  dress(e, !!o.glass);
  measure(e, w, h, o.zoom);
  e.guides.forEach(g => {
    g.visible = !o.bare;
  });
  scene3.add(e.obj);
  let s = null;
  if (o.sides && e.it.kind !== 'sphere') {
    s = sidesObj();
    dress(s, false);
    measure(s, w, h, o.zoom);
    scene3.add(s.obj);
  }
  gl.render(scene3, cam);
  scene3.remove(e.obj);
  if (s) scene3.remove(s.obj);
  x.drawImage(gl.domElement, 0, 0);
}
// eye separation in radii: 6% of the distance, times the scene's own factor and the reader's; held so that nothing comes out more
// than 8% of a picture's width, and so that in parallel viewing the far side never asks the eyes to turn outward
function baseline(e, S, o) {
  const D = e.dist,
    f = FILL * S * Math.sqrt(D * D - 1) * o.zoom;
  let b = 0.06 * D * e.base * (o.depth ?? W.settings.baseline);
  if (!(b > 0)) return 0;
  const near = f * b * (1 / (D - 1) - 1 / D),
    far = f * b * (1 / D - 1 / (D + 1));
  let k = Math.min(1, (0.08 * S) / near);
  const lim = o.farMax ?? (mode === 'parallel' ? Math.max(2, W.settings.eyeMm * pxmm() - apart) : Infinity);
  if (far * k > lim) k = lim / far;
  return b * k;
}
let flip = -1,
  warm = false; // which eye wiggle is showing; whether `spare` holds both eyes as they are now
const opts = () => ({ ...view, glass: mine.glass, sides: mine.sides, test: testing, nudge: mine.nudge[items[cur]?.id] });
function paint() {
  if (raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  const o = opts(),
    r = dpr(),
    c0 = eyes[0].cv,
    e = now;
  if (isPairMode(mode)) {
    const s = mode === 'cross' ? 1 : -1;
    drawEye(c0, e, s, PW, PH, r, o);
    drawEye(eyes[1].cv, e, -s, PW, PH, r, o);
  } else if (mode === 'mono') drawEye(c0, e, 0, PW, PH, r, o);
  else {
    spare.forEach((c, i) => {
      if (c.width !== c0.width || c.height !== c0.height) {
        c.width = c0.width;
        c.height = c0.height;
      }
      drawEye(c, e, i ? 1 : -1, PW, PH, r, o);
    });
    warm = true;
    const x = c0.getContext('2d', { alpha: false });
    if (mode === 'wiggle') x.drawImage(spare[flip > 0 ? 1 : 0], 0, 0);
    else redCyan(x, spare, c0.width, c0.height);
  }
}
function redCyan(x, two, w, h) {
  // each eye in grey, the left through red, the right through cyan, added
  two.forEach((c, i) => {
    const y = c.getContext('2d', { alpha: false });
    y.globalCompositeOperation = 'saturation';
    y.fillStyle = '#808080';
    y.fillRect(0, 0, w, h);
    y.globalCompositeOperation = 'multiply';
    y.fillStyle = i ? '#00ffff' : '#ff0000';
    y.fillRect(0, 0, w, h);
    y.globalCompositeOperation = 'source-over';
  });
  x.globalCompositeOperation = 'source-over';
  x.drawImage(two[0], 0, 0);
  x.globalCompositeOperation = 'lighter';
  x.drawImage(two[1], 0, 0);
  x.globalCompositeOperation = 'source-over';
}
let raf = 0;
const redraw = () => {
  if (!raf)
    raf = requestAnimationFrame(() => {
      raf = 0;
      paint();
    });
};
let wig = 0;
function wiggling() {
  // about six changes a second; never by itself under reduced motion
  const on = mode === 'wiggle' && !still.matches && !document.hidden;
  if (on && !wig)
    wig = setInterval(() => {
      flip = -flip;
      if (warm) eyes[0].cv.getContext('2d').drawImage(spare[flip > 0 ? 1 : 0], 0, 0);
    }, 165);
  if (!on && wig) {
    clearInterval(wig);
    wig = 0;
  }
}
function otherEye() {
  if (mode !== 'wiggle') return;
  flip = -flip;
  paint();
  say(flip < 0 ? 'Left eye' : 'Right eye');
  hud();
}

/* ------------------------------------------------------------------ 6. the view: turn, zoom, spin, slide */
const solid = () => !!now && !now.photo && !testing;
let anim = 0;
const halt = () => {
  if (anim) {
    cancelAnimationFrame(anim);
    anim = 0;
  }
};
function moved() {
  redraw();
  lean();
  zoomText();
  chipsMark();
  announce();
}
function turn(dyaw, dpitch) {
  halt();
  view.yaw = wrap(view.yaw + dyaw);
  view.pitch = clamp(view.pitch + dpitch, -85, 85);
  moved();
}
function panBy(dx, dy) {
  halt();
  const m = 0.5 * view.zoom + 0.2;
  view.pan = [clamp(view.pan[0] + dx, -m, m), clamp(view.pan[1] + dy, -m, m)];
  moved();
}
function zoomBy(k, at) {
  // at: a place in the picture, from its middle, in picture sizes; it stays put
  halt();
  const z = clamp(view.zoom * k, 0.5, 12),
    q = z / view.zoom;
  view.zoom = z;
  const p = at || [0, 0];
  view.pan = [p[0] + (view.pan[0] - p[0]) * q, p[1] + (view.pan[1] - p[1]) * q];
  panBy(0, 0);
}
function easeTo(v) {
  halt();
  const a = { yaw: view.yaw, pitch: view.pitch, z: Math.log(view.zoom), pan: view.pan },
    b = {
      yaw: a.yaw + wrap(num(v.yaw, a.yaw) - a.yaw),
      pitch: clamp(num(v.pitch, a.pitch), -85, 85),
      z: Math.log(clamp(num(v.zoom, view.zoom), 0.5, 12)),
      pan: v.pan || [0, 0],
    };
  const put = t => {
    view.yaw = wrap(a.yaw + (b.yaw - a.yaw) * t);
    view.pitch = a.pitch + (b.pitch - a.pitch) * t;
    view.zoom = Math.exp(a.z + (b.z - a.z) * t);
    view.pan = [0, 1].map(k => a.pan[k] + (b.pan[k] - a.pan[k]) * t);
  };
  if (still.matches) {
    put(1);
    return moved();
  }
  const t0 = performance.now(),
    step = t => {
      const s = clamp((t - t0) / 420, 0, 1);
      put(s < 0.5 ? 4 * s ** 3 : 1 - (2 - 2 * s) ** 3 / 2);
      paint();
      zoomText();
      if (s < 1) anim = requestAnimationFrame(step);
      else {
        anim = 0;
        moved();
      }
    };
  anim = requestAnimationFrame(step);
}
const atStart = () => {
  const s = now?.start;
  return (
    !s ||
    (Math.abs(view.zoom - s.zoom) < 0.01 &&
      Math.hypot(...view.pan) < 0.005 &&
      (now.photo || (Math.abs(wrap(view.yaw - s.yaw)) < 0.5 && Math.abs(view.pitch - s.pitch) < 0.5)))
  );
};
function reset() {
  if (!now) return;
  if (spinning) spin(false);
  if (now.photo && atStart() && mine.nudge[now.it.id]) {
    delete mine.nudge[now.it.id];
    keep();
    redraw();
    fitSync();
    return toast('The two photographs are back as they came.');
  }
  easeTo(now.start);
}
function nudge(dx, dy) {
  if (!now?.photo) return;
  const id = now.it.id,
    n = mine.nudge[id] || [0, 0];
  if (dx === 0 && dy === 0) delete mine.nudge[id];
  else mine.nudge[id] = [n[0] + dx, n[1] + dy];
  keep();
  redraw();
  fitSync();
}
let spinning = false,
  spun = 0;
function spin(on = !spinning) {
  if (on && !solid()) return;
  spinning = on;
  marks();
  if (on) {
    halt();
    spun = performance.now();
    requestAnimationFrame(spinStep);
  } else announce();
}
function spinStep(t) {
  if (!spinning) return;
  const dt = Math.min(0.1, (t - spun) / 1000);
  spun = t;
  if (!drag && !document.hidden) {
    view.yaw = wrap(view.yaw + (still.matches ? 6 : 18) * dt);
    paint();
  }
  requestAnimationFrame(spinStep);
}
let playing = false,
  way = 1,
  played = 0;
function play(on = !playing) {
  if (!now?.slider || now.slider.hide?.()) on = false;
  playing = on;
  all('[data-do="play"]', fuse).forEach(b => {
    b.innerHTML = icon(on ? 'pause' : 'play');
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? 'Pause' : 'Play');
    b.title = (on ? 'Pause' : 'Play') + ' (Space)';
  });
  if (on) {
    if (now.slider.loop === 'once') {
      way = 1;
      if (now.t >= now.slider.max) slideTo(now.slider.min, true);
    }
    played = performance.now();
    requestAnimationFrame(playStep);
  }
}
function playStep(t) {
  if (!playing || !now?.slider) return;
  const s = now.slider,
    dt = Math.min(0.1, (t - played) / 1000),
    span = s.max - s.min;
  played = t;
  let v = now.t + (way * span * dt) / num(s.knob?.seconds?.call ? s.knob.seconds() : s.seconds, 6);
  if (s.loop === 'wrap') {
    if (v > s.max) v = s.min + ((v - s.min) % span);
  } else if (v >= s.max && s.loop === 'once') {
    slideTo(s.max, true);
    return play(false);
  } else if (v >= s.max) {
    v = s.max;
    way = -1;
  } else if (v <= s.min) {
    v = s.min;
    way = 1;
  }
  slideTo(v, true);
  requestAnimationFrame(playStep);
}
function slideTo(v, smooth) {
  const s = now?.slider;
  if (!s) return;
  if (!smooth) v = Math.round((v - s.min) / s.step) * s.step + s.min;
  v = clamp(v, s.min, s.max);
  if (v === now.t && smooth !== 'force') return;
  reshape(now, +v.toFixed(6));
  slideText();
  redraw();
}
const printed = (v, r) => {
  if (r.text) return r.text(v);
  const d = Math.min(3, (String(r.step).split('.')[1] || '').length);
  return v.toFixed(d).replace('-', '\u2212') + (r.unit ? (/^[°%]/.test(r.unit) ? '' : ' ') + r.unit : '');
};
function slideText() {
  rows.forEach((r, k) => {
    const v = r.knob || !r.get ? now.t : r.get();
    slides.forEach(el => {
      const q = el.children[k];
      q.hidden = !!r.hide?.(); // a demo may show one slider at a time
      q.querySelector('input').value = v;
      q.querySelector('output').textContent = printed(v, r);
    });
  });
}
const slideBy = d => {
  if (!now?.slider) return;
  play(false);
  const s = now.slider;
  if (s.hide?.()) { // the slider that shows is another one
    const r = rows.find(r => r !== s && !r.hide?.());
    if (r) {
      r.set(clamp(r.get() + d * Math.max(r.step, (r.max - r.min) / 40), r.min, r.max));
      refresh(now);
    }
    return;
  }
  slideTo(now.t + d * Math.max(s.step, (s.max - s.min) / 40));
};

let said = 0,
  lastSay = 0;
const say = t => {
  $('live').textContent = t;
};
function announce() {
  if (said || spinning || !solid()) return;
  said = setTimeout(
    () => {
      said = 0;
      lastSay = Date.now();
      if (solid()) say(W.describeView(view));
    },
    Math.max(500, lastSay + 1200 - Date.now()),
  );
}
let toastT = 0;
function toast(t) {
  // over a pair the message is drawn in both pictures, so that reading it does not pull the eyes away
  const both = isPairMode(mode) && !testing && !list.open && !document.querySelector('dialog[open]'),
    els = all('.fnote', fuse),
    show = both ? els : [$('toast')];
  [...els, $('toast')].forEach(el => {
    el.hidden = !show.includes(el);
  });
  show.forEach(el => {
    el.textContent = t;
  });
  if (both) say(t);
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    show.forEach(el => {
      el.hidden = true;
    });
  }, 3200 + 40 * Math.max(0, t.length - 30));
}

/* ------------------------------------------------------------------ 7. gestures, fused cursor */
let drag = null,
  pinch = null,
  tap = null;
const ptr = new Map();
const spot = (E, x, y) => {
  const r = E.el.getBoundingClientRect(),
    S = Math.min(PW, PH);
  return [(x - r.left - r.width / 2) / S, (y - r.top - r.height / 2) / S];
};
eyes.forEach(E => {
  const el = E.el,
    busy = ev => ev.target.closest('.menu, .msg button') || testing || !now;
  el.addEventListener('pointerdown', ev => {
    if (busy(ev) || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    try {
      el.setPointerCapture(ev.pointerId);
    } catch (e) {
      /* gone */
    }
    ptr.set(ev.pointerId, [ev.clientX, ev.clientY]);
    halt();
    closePops();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    const hold = ptr.size === 1 && now.live?.grab?.(rayAt(E, ev));
    if (hold) refresh(now);
    if (ptr.size === 1)
      drag = {
        hold, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, on: false, pan: ev.shiftKey, touch: ev.pointerType !== 'mouse' };
    if (ptr.size === 2) {
      pinch = span();
      if (drag?.hold) now.live.drop?.(true);
      drag = null;
      tap = null;
      dial.hide();
    }
    fuse.classList.add('held');
  });
  el.addEventListener('pointermove', ev => {
    if (!ptr.size && now?.live?.hover && !testing && ev.pointerType === 'mouse' && now.live.hover(rayAt(E, ev))) refresh(now);
    if (!ptr.has(ev.pointerId)) return;
    ptr.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (pinch && ptr.size >= 2) {
      const q = span(),
        S = Math.min(PW, PH);
      zoomBy(q.d / pinch.d, spot(E, q.x, q.y));
      panBy((q.x - pinch.x) / S, (q.y - pinch.y) / S);
      pinch = q;
      return;
    }
    if (!drag) return;
    const dx = ev.clientX - drag.x,
      dy = ev.clientY - drag.y;
    if (!drag.on && Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < (drag.touch ? 6 : 3)) return;
    drag.on = true;
    dial.hide();
    if (drag.hold) {
      now.live.drag(rayAt(E, ev));
      return refresh(now);
    }
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    const S = Math.min(PW, PH);
    if (now?.photo || drag.pan) panBy(dx / S, dy / S);
    else turn((-dx * 180) / Math.max(180, S) / view.zoom ** 0.5, (dy * 180) / Math.max(180, S) / view.zoom ** 0.5);
  });
  const up = ev => {
    if (!ptr.delete(ev.pointerId)) return;
    const was = drag;
    if (ptr.size === 1) {
      const [x, y] = [...ptr.values()][0];
      drag = { x, y, x0: x, y0: y, on: true, touch: true };
      pinch = null;
      return;
    }
    if (ptr.size) return;
    drag = null;
    pinch = null;
    fuse.classList.remove('held');
    if (was?.hold) {
      now.live?.drop?.(was.on);
      refresh(now);
      if (was.on || was.hold === 'only') return;
    }
    if (ev.type !== 'pointerup' || !was || was.on) {
      tap = null;
      return;
    }
    if (!dial.open && now.live?.press?.(rayAt(E, ev), ev.pointerType)) {
      tap = null;
      return refresh(now);
    }
    const t = performance.now();
    if (tap && t - tap.t < 350 && Math.hypot(ev.clientX - tap.x, ev.clientY - tap.y) < 26) {
      tap = null;
      dial.hide();
      reset();
      return;
    }
    tap = { t, x: ev.clientX, y: ev.clientY };
    if (mode === 'wiggle' && still.matches) return otherEye();
    if (dial.open) return dial.hide();
    const b = el.getBoundingClientRect();
    dial.show(ev.clientX - b.left, ev.clientY - b.top);
  };
  ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, up));
  el.addEventListener(
    'wheel',
    ev => {
      if (E.menu.contains(ev.target)) return;
      ev.preventDefault();
      if (busy(ev)) return;
      const d = ev.deltaY * (ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 400 : 1);
      zoomBy(Math.exp(-clamp(d, -240, 240) * (ev.ctrlKey ? 0.01 : 0.0016)), spot(E, ev.clientX, ev.clientY));
    },
    { passive: false },
  );
});
function span() {
  const [a, b] = [...ptr.values()];
  return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
}
overs[0].parentNode.addEventListener(
  'wheel',
  ev => {
    // the wheel zooms over the controls too
    ev.preventDefault();
    if (now && !testing) zoomBy(Math.exp(-clamp(ev.deltaY * (ev.deltaMode === 1 ? 16 : 1), -240, 240) * (ev.ctrlKey ? 0.01 : 0.0016)));
  },
  { passive: false },
);
let rolled = 0,
  rollT = 0;
$('hud0').parentNode.addEventListener(
  'wheel',
  ev => {
    // over the name the wheel goes from item to item
    ev.preventDefault();
    const t = performance.now();
    if (t - rollT > 400) rolled = 0;
    rollT = t;
    rolled += ev.deltaY * (ev.deltaMode === 1 ? 30 : 1);
    if (Math.abs(rolled) < 60) return;
    const d = Math.sign(rolled);
    rolled = 0;
    list.open ? list.move(d) : step(d);
  },
  { passive: false },
);

const fusing = () => mine.fused && isPairMode(mode);
let twins = [];
fuse.addEventListener('pointermove', ev => {
  const on = fusing() && ev.pointerType === 'mouse' && !ev.target.closest('.over button, .cap button'), // a control lights up instead
    r = eyes.map(E => E.el.getBoundingClientRect()),
    b = fuse.getBoundingClientRect();
  const i = isPairMode(mode) && ev.clientX > (r[0].right + r[1].left) / 2 ? 1 : 0,
    dx = ev.clientX - r[i].left;
  fcur.forEach((f, k) => {
    f.hidden = !on;
    if (on) {
      f.style.left = r[k].left - b.left + dx + 'px';
      f.style.top = ev.clientY - b.top + 'px';
    }
  });
  const h = ev.target.closest('.over button, .slide button, .cap button'),
    hot = h ? (h.closest('.over') ? overs : h.closest('.cap') ? caps : slides).map(x => x.querySelector(`[data-do="${h.dataset.do}"]`)) : []; // a button lights up in both pictures
  if (hot[0] !== twins[0]) {
    twins.forEach(x => x?.classList.remove('hot'));
    twins = hot;
    hot.forEach(x => x?.classList.add('hot'));
    dial.name(h);
  }
});
fuse.addEventListener('pointerleave', () => {
  fcur.forEach(f => {
    f.hidden = true;
  });
  twins.forEach(x => x?.classList.remove('hot'));
  twins = [];
});
const fusedClass = () => {
  fuse.classList.toggle('fused', fusing());
  if (!fusing())
    fcur.forEach(f => {
      f.hidden = true;
    });
};

/* ------------------------------------------------------------------ 8. panels */
// ---- the controls, twice: arrows at the sides of each picture, and a ring that opens where you click. Reading or reaching for
// anything below the pictures makes the eyes let go, so nothing that is needed while looking is down there.
let leaning = 0; // how far the controls in the first picture are moved sideways, in px; those in the second go the other way
function lean() {
  // as near as the nearest part of the shape: drawn over it at the depth of the frame, they would seem to be inside it
  let d = 0;
  if (isPairMode(mode) && now && !testing) {
    const S = Math.min(PW, PH),
      D = now.dist;
    d = now.photo ? 0.03 * S : FILL * S * Math.sqrt(D * D - 1) * view.zoom * baseline(now, S, opts()) * (1 / (D - 1) - 1 / D);
    d = Math.round(Math.min(d, 0.08 * S) / 2);
  }
  leaning = mode === 'cross' ? -d : d;
  overs.forEach((o, i) => {
    o.style.setProperty('--lean', (i ? -leaning : leaning) + 'px');
    o.style.setProperty('--in', Math.abs(leaning) + 'px');
  });
}
const twinned = (els, html) =>
  els.forEach((el, i) => {
    el.innerHTML = html;
    if (i)
      all('button, input', el).forEach(x => {
        x.tabIndex = -1;
      });
  });
twinned(
  overs,
  `<button type="button" class="go-prev" data-do="prev" aria-label="Previous" title="Previous (P)">${icon('prev')}</button>
  <button type="button" class="go-next" data-do="next" aria-label="Next" title="Next (N)">${icon('next')}</button>
  <div class="ring" role="group" aria-label="Controls" hidden></div><p class="fnote" hidden></p>`,
);
let rows = []; // the sliders under the pictures: a scene's own, or the knobs of a demo
slides.forEach(el => {
  el.addEventListener('input', ev => {
    const r = rows[+ev.target.closest('.row').dataset.k],
      v = +ev.target.value;
    play(false);
    if (r.knob || !r.get) return slideTo(v);
    r.set(clamp(Math.round((v - r.min) / r.step) * r.step + r.min, r.min, r.max));
    refresh(now);
  });
});
function setRows() {
  const s = now?.slider;
  rows = !now ? [] : now.live ? now.knobs.map(k => (s && k === s.knob ? s : k)) : s ? [s] : [];
  slides.forEach(el => {
    el.className = 'slide' + (now?.live ? ' tight' : rows.length ? '' : ' none');
  });
  twinned(
    slides,
    rows
      .map(
        (r, k) =>
          `<div class="row" data-k="${k}"${r.hide?.() ? ' hidden' : ''}>${(r.knob || !r.get) && r.play !== false ? `<button type="button" class="ib" data-do="play" aria-pressed="false">${icon('play')}</button>` : ''}<input type="range" min="${r.min}" max="${r.max}" step="any" aria-label="${esc(r.label)}"><p><span>${esc(r.label)}</span> <output></output></p></div>`,
      )
      .join('') || '<div class="row"></div>',
  );
  const L = now?.live,
    cap = !!L?.line;
  caps[0].parentNode.hidden = !cap;
  caps.forEach(el => el.classList.toggle('stack', !!L?.buttons));
  document.body.classList.toggle('demo', !!L);
  if (cap)
    twinned(
      caps,
      `${L.step ? '<button type="button" data-do="back"></button>' : ''}<p></p>${L.step ? '<button type="button" data-do="on"></button>' : ''}`,
    );
  capText();
}
function capText() {
  const L = now?.live;
  if (!L?.line) return;
  const t = L.line(),
    c = L.count?.(),
    words = L.buttons?.(); // what the two buttons say, where they are not just arrows
  caps.forEach(el => {
    if (L.step)
      ['back', 'on'].forEach((d, k) => {
        const b = el.querySelector(`[data-do="${d}"]`),
          t = words ? words[k] : '';
        if (b.dataset.t === String(t)) return;
        b.dataset.t = t;
        b.hidden = t === null;
        b.classList.toggle('txt', !!t);
        b.innerHTML = t ? `<span>${esc(t)}</span>` : icon(k ? 'next' : 'prev');
        b.title = t || (k ? 'Next step' : 'Step back');
        b.setAttribute('aria-label', b.title);
      });
    const p = el.querySelector('p');
    if (p.textContent !== t) p.textContent = t;
    p.style.fontSize = '';
    const room = Math.min(el.clientHeight, parseFloat(getComputedStyle(p).maxHeight) || 1e3) + 1;
    for (let q = 15; q > 11 && p.scrollHeight > room; ) p.style.fontSize = (q -= 0.5) + 'px';
    if (!c || words) return;
    el.querySelector('[data-do="back"]').disabled = c[0] === 0;
    el.querySelector('[data-do="on"]').disabled = c[0] === c[1] - 1;
  });
}
function hud() {
  const one = items.length < 2;
  all('.go-prev, .go-next', fuse).forEach(b => {
    b.hidden = one;
  });
  dial.hide();
  titles();
}
const dial = {
  open: false,
  t: 0, // when it opened
  pressed: false, // whether a press has begun on it since
  // [what it does, icon, name, on or off, where: degrees clockwise from the top]
  parts() {
    if (now.photo)
      return [
        ['up', 'up', 'Right picture up', , 0],
        ['fit', 'fit', 'Fit to your eyes', !$('fit').hidden, 45],
        ['farther', 'farther', 'Push back', , 90],
        ['down', 'dn', 'Right picture down', , 180],
        ['nearer', 'nearer', 'Bring forward', , 270],
        ['list', 'list', 'List', , 315],
      ];
    const ball = now.it.kind === 'sphere'; // it has marks of its own
    return [
      ['views', 'views', 'Next view', , 30],
      ball ? null : ['sides', 'sides', 'Sides', mine.sides, 90],
      now.slider && now.slider.play !== false ? ['play', playing ? 'pause' : 'play', playing ? 'Pause' : 'Play', playing, 150] : ['fit', 'fit', 'Fit to your eyes', !$('fit').hidden, 150],
      ['spin', 'spin', 'Spin', spinning, 210],
      gl ? ['glass', 'glass', 'See-through', mine.glass, 270] : null,
      ['list', 'list', 'List', , 330],
    ].filter(Boolean);
  },
  show(x = PW / 2, y = PH / 2) {
    if (!now || testing || list.open) return;
    lean();
    const S = Math.min(PW, PH),
      b = S < 160 ? 32 : coarse.matches ? 44 : 38,
      r = Math.min(58, (S - b) / 2 - Math.abs(leaning) - 3),
      m = r + b / 2 + Math.abs(leaning) + 2,
      cy = clamp(y, m, PH - m);
    const one = ([d, i, l, p, a]) =>
      `<button type="button" data-do="${d}" aria-label="${l}"${p === undefined ? '' : ` aria-pressed="${p}"`} style="--x:${Math.round(r * Math.sin((a * Math.PI) / 180))}px;--y:${Math.round(-r * Math.cos((a * Math.PI) / 180))}px">${icon(i)}</button>`;
    all('.ring', fuse).forEach((el, i) => {
      el.innerHTML = one(['reset', 'reset', 'Reset', , 0]).replace(/--x.*px/, '--x:0px;--y:0px') + this.parts().map(one).join('') + '<span class="lbl" hidden></span>';
      el.style.cssText = `left:${Math.round(clamp(x, m, PW - m))}px;top:${Math.round(cy)}px;--b:${b}px;--l:${cy + m + 26 < PH || cy < PH / 2 ? m + 2 : -m - 26}px`;
      el.hidden = false;
      if (i)
        all('button', el).forEach(q => {
          q.tabIndex = -1;
        });
    });
    fcur.forEach(f => {
      f.hidden = true;
    });
    this.open = true;
    this.t = performance.now();
    this.pressed = false;
    fuse.classList.add('ringing');
    if (!mine.ringed) {
      mine.ringed = true;
      keep();
      all('.fnote', fuse).forEach(el => {
        el.hidden = true;
      });
    }
  },
  hide() {
    if (!this.open) return;
    const had = overs[0].querySelector('.ring').contains(document.activeElement);
    this.open = false;
    all('.ring', fuse).forEach(el => {
      el.hidden = true;
    });
    fuse.classList.remove('ringing');
    if (had) stage.focus({ preventScroll: true });
  },
  name(b) {
    // what the button under the pointer is called, or what it just did
    const t = typeof b === 'string' ? b : b?.closest('.ring') ? b.getAttribute('aria-label') : '';
    all('.lbl', fuse).forEach(el => {
      el.textContent = t;
      el.hidden = !t;
    });
  },
  stays: /^(views|up|down|nearer|farther|prev|next)$/, // these are pressed several times running
  key(k) {
    const bs = all('.ring button', overs[0]),
      i = bs.indexOf(document.activeElement),
      d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k];
    if (k === 'Escape') return (this.hide(), true);
    if (!d || i < 0) return false;
    const b = bs[(i + d + bs.length) % bs.length];
    b.focus({ preventScroll: true });
    this.name(b);
    return true;
  },
};
// a second click on the same spot goes back to the start, whichever button the ring has put there; and the click that
// a touch screen sends after the tap that opened the ring is not a press of the button now under the finger
overs[0].parentNode.addEventListener('pointerdown', () => {
  dial.pressed = true;
});
overs[0].parentNode.addEventListener(
  'click',
  ev => {
    if (!dial.open || !ev.detail || !ev.target.closest('.ring')) return;
    const quick = performance.now() - dial.t < 350;
    if (dial.pressed && !quick) return;
    ev.stopPropagation();
    if (!dial.pressed) return;
    dial.hide();
    reset();
  },
  true,
);
const ruler = document.createElement('canvas').getContext('2d');
// the name on one line: the full title if it fits, else the short one, in a letter a little smaller if need be, else the
// title on two lines. Never cut off with dots.
function named(it, w, px) {
  const full = testing ? 'Test card' : it.title || it.id,
    tries = testing || !it.short ? [full] : [full, it.short];
  const wide = (s, p) => {
    ruler.font = `600 ${p}px ${FONT}`;
    return ruler.measureText(s).width;
  };
  for (const p of [px, px - 1, px - 2]) for (const s of tries) if (wide(s, p) <= w) return [s, p, false];
  return [tries.find(s => wide(s, 13) < 1.75 * w) || tries[tries.length - 1], 13, true];
}
function titles() {
  const it = items[cur];
  if (!it) return;
  huds.forEach(h => {
    const el = h.firstChild;
    const [s, p, two] = named(it, h.clientWidth - 6, 16);
    el.textContent = s;
    el.style.fontSize = p + 'px';
    el.classList.toggle('two', two);
    for (let q = p; two && q > 10.5 && el.offsetHeight > h.clientHeight + 1; ) el.style.fontSize = (q -= 0.5) + 'px';
  });
}
function marks() {
  const on = {
      spin: spinning,
      glass: mine.glass,
      sides: mine.sides,
      fit: !$('fit').hidden,
      about: !$('about').hidden,
      full: !!(document.fullscreenElement || document.webkitFullscreenElement),
      cursor: mine.fused,
    },
    flat = !!now?.photo;
  all('[data-do]').forEach(b => {
    const k = b.dataset.do;
    if (b.hasAttribute('aria-pressed') && k in on) b.setAttribute('aria-pressed', String(on[k]));
    if (b.closest('.tools') && b.classList.contains('solid'))
      b.disabled = flat || (k === 'sides' && now?.it.kind === 'sphere') || (k !== 'spin' && !gl);
  });
  all('#modes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  $('modebtn').innerHTML = `${icon('m-' + mode)}<span class="l">${modeName(mode)}</span>${icon('down', 'sm')}`;
}
const zoomText = () => {
  const z = view.zoom / (now?.start.zoom || 1);
  $('zoom-out').textContent = Math.round(z * 100) + '%';
};

// ---- the list inside both pictures
const list = {
  open: false,
  q: '',
  sel: 0,
  rows: [],
  show() {
    if (testing) test(false);
    dial.hide();
    this.open = true;
    this.q = '';
    this.sel = cur;
    this.draw();
    fuse.classList.add('listing');
    say('List open. Type to find, arrows and Enter to choose, Escape to close.');
  },
  hide() {
    this.open = false;
    eyes.forEach(E => {
      E.menu.hidden = true;
      E.menu.innerHTML = '';
    });
    fuse.classList.remove('listing');
  },
  draw() {
    let g = null,
      h = '';
    const hits = found(this.q);
    this.rows = hits.map(it => items.indexOf(it));
    if (this.q) this.sel = items.indexOf(best(hits, this.q));
    else if (!this.rows.includes(this.sel)) this.sel = this.rows[0] ?? -1;
    this.rows.forEach(i => {
      const it = items[i];
      if (it.group !== g) {
        g = it.group;
        h += `<li class="sec">${esc(g || '')}</li>`;
      }
      h += `<li data-i="${i}"${i === cur ? ' class="here"' : ''}>${esc((it.title || it.id).length > 26 && it.short ? it.short : it.title || it.id)}</li>`;
    });
    eyes.forEach(E => {
      E.menu.innerHTML = `<div class="q">${this.q ? 'Find <b>' + esc(this.q) + '</b>' : coarse.matches ? 'Go to' : 'Go to (type to find)'}</div><ol>${h || '<li class="sec">Nothing by that name</li>'}</ol>`;
      E.menu.hidden = false;
      const ol = E.menu.querySelector('ol');
      ol.addEventListener('scroll', () =>
        eyes.forEach(F => {
          const o = F.menu.querySelector('ol');
          if (o && o !== ol && Math.abs(o.scrollTop - ol.scrollTop) > 1) o.scrollTop = ol.scrollTop;
        }),
      );
    });
    this.mark(true);
  },
  mark(jump) {
    eyes.forEach(E => {
      const ol = E.menu.querySelector('ol');
      if (!ol) return;
      all('li', ol).forEach(li => li.classList.toggle('on', +li.dataset.i === this.sel));
      const on = ol.querySelector('.on');
      if (!on) return;
      const a = on.offsetTop - ol.offsetTop,
        b = a + on.offsetHeight;
      if (jump === true && !this.q) ol.scrollTop = a - ol.clientHeight / 2;
      else if (jump !== null) {
        if (a < ol.scrollTop + 24) ol.scrollTop = a - 24;
        if (b > ol.scrollTop + ol.clientHeight - 6) ol.scrollTop = b - ol.clientHeight + 6;
      }
    });
  },
  move(d) {
    const k = this.rows.indexOf(this.sel);
    this.sel = this.rows[clamp(k + d, 0, this.rows.length - 1)] ?? -1;
    this.mark();
    if (items[this.sel]) say(items[this.sel].title);
  },
  pick(i) {
    this.hide();
    if (items[i]) go(i);
  },
  key(ev) {
    const k = ev.key,
      m = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8, Home: -1e6, End: 1e6 }[k];
    if (m) return (this.move(m), true);
    if (k === 'Escape') return (this.hide(), true);
    if (k === 'Enter') return (this.pick(this.sel), true);
    if (k === 'Backspace') {
      this.q = this.q.slice(0, -1);
      this.draw();
      return true;
    }
    if (k.length === 1 && !(k === '/' && !this.q) && !(k === ' ' && !this.q)) {
      this.q += k;
      this.draw();
    }
    return k.length === 1;
  },
};
eyes.forEach(E => {
  E.menu.addEventListener('click', ev => {
    const li = ev.target.closest('li[data-i]');
    if (li) list.pick(+li.dataset.i);
  });
  E.menu.addEventListener('pointermove', ev => {
    const li = ev.target.closest('li[data-i]');
    if (li && ev.pointerType === 'mouse' && +li.dataset.i !== list.sel) {
      list.sel = +li.dataset.i;
      list.mark(null);
    }
  });
});
const plain = s =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
function found(q) {
  const w = plain(q).split(/\s+/).filter(Boolean);
  return w.length
    ? items.filter(it => {
        const t = plain([it.title, it.short, it.group, it.id, it.note, it.look, (it.tags || []).join(' ')].join(' '));
        return w.every(x => t.includes(x));
      })
    : items;
}

// of several finds, the one to offer first: a title that starts with the words, else one that has them, else the first
function best(its, q) {
  const w = plain(q).trim(),
    named = it => [plain(it.title), plain(it.short)];
  return (
    its.find(it => named(it).some(t => t.replace(/^(the|a|an) /, '').startsWith(w))) || its.find(it => named(it).some(t => t.includes(w))) || its[0]
  );
}

// ---- the library drawer
const lib = $('library'),
  libQ = $('lib-q'),
  libL = $('lib-list');
let groups = [],
  pickAt = -1,
  drawn = null;
function libDraw() {
  const hits = new Set(found(libQ.value)),
    known = groups.map(g => g.name),
    names = [...known, ...new Set(items.map(i => i.group || '').filter(g => !known.includes(g)))];
  let h = '';
  names.forEach((n, k) => {
    const its = items.filter(i => (i.group || '') === n && hits.has(i));
    if (!its.length) return;
    const blurb = groups.find(g => g.name === n)?.blurb;
    h +=
      `<div role="group" aria-labelledby="lg${k}"><div class="lg" id="lg${k}"><h3>${esc(n || 'Pictures')}</h3>${blurb && !libQ.value ? `<p>${esc(blurb)}</p>` : ''}</div>` +
      its
        .map(it => {
          const i = items.indexOf(it);
          const here = i === cur;
          const img = `<img src="${esc(it.thumb || '')}" alt="" loading="lazy" decoding="async">`;
          const thumb = it.thumb ? `<span class="th${mode === 'cross' ? ' x' : ''}">${img}${img}</span>` : '';
          return `<div class="lo" role="option" id="lo${i}" data-i="${i}" aria-selected="false"${here ? ' aria-current="true"' : ''}>
            ${thumb}<span class="lt">${esc(it.title || it.id)}</span>${here ? '<span class="lh">On show</span>' : ''}</div>`;
        })
        .join('') +
      '</div>';
  });
  libL.innerHTML = h || `<p class="none">Nothing matches \u201c${esc(libQ.value)}\u201d.</p>`;
  all('img', libL).forEach(im => im.addEventListener('error', () => im.closest('.th')?.remove()));
  const o = all('.lo', libL),
    first = libQ.value ? items.indexOf(best(o.map(x => items[+x.dataset.i]), libQ.value)) : cur;
  libMark(o.find(x => +x.dataset.i === first) || o[0], !libQ.value);
}
function libMark(o, mid) {
  libL.querySelector('.lo.on')?.classList.remove('on');
  all('[aria-selected=true]', libL).forEach(x => x.setAttribute('aria-selected', 'false'));
  pickAt = o ? +o.dataset.i : -1;
  if (!o) {
    libQ.removeAttribute('aria-activedescendant');
    return;
  }
  o.classList.add('on');
  o.setAttribute('aria-selected', 'true');
  libQ.setAttribute('aria-activedescendant', o.id);
  if (mid !== null) o.scrollIntoView({ block: mid ? 'center' : 'nearest' });
}
function libOpen() {
  closePops();
  if (list.open) list.hide();
  libQ.value = '';
  lib.showModal();
  libDraw();
  if (coarse.matches) libL.focus({ preventScroll: true });
  else libQ.focus();
}
libQ.addEventListener('input', () => {
  if (libQ.value) libL.scrollTop = 0;
  libDraw();
});
lib.addEventListener('keydown', ev => {
  const o = all('.lo', libL),
    k = o.findIndex(x => +x.dataset.i === pickAt),
    d = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[ev.key];
  if (d) {
    ev.preventDefault();
    libMark(o[clamp(k + d, 0, o.length - 1)]);
  } else if (ev.key === 'Enter' && !ev.target.closest('a, button') && pickAt >= 0) {
    ev.preventDefault();
    lib.close();
    go(pickAt);
  }
});
libL.addEventListener('click', ev => {
  const o = ev.target.closest('.lo');
  if (o) {
    lib.close();
    go(+o.dataset.i);
  }
});
libL.addEventListener('pointermove', ev => {
  const o = ev.target.closest('.lo');
  if (o && ev.pointerType === 'mouse' && +o.dataset.i !== pickAt) libMark(o, null);
});
all('dialog').forEach(d =>
  d.addEventListener('click', ev => {
    if (ev.target === d || ev.target.closest('[data-close]')) d.close();
  }),
);

// ---- about this picture
const HOW = {
  parallel:
    'Look through the screen, as if at something far behind it, until the two dots above the pictures become three. The middle picture is the solid one.',
  cross: 'Hold a fingertip halfway to the screen and look at it until the pictures behind it make three. Then look at the middle one.',
  anaglyph: 'Put on red-cyan glasses, with the red lens over your left eye.',
  wiggle: 'The picture rocks between what the left eye and the right eye see. Near things move against far ones.',
  mono: 'This is one picture with no stereo. Choose another way of looking to see it in depth.',
};
function about() {
  const it = items[cur],
    el = $('about');
  if (!it) return;
  const a = it.align,
    links = (it.links || []).filter(l => l && /^(https?:|\/|[\w.])/i.test(l.url || '') && !/^javascript:/i.test(l.url));
  const group = items.filter(x => x.group === it.group);
  const place = items.length > 1 ? `${it.group ? ', ' : ''}${group.indexOf(it) + 1} of ${group.length}` : '';
  const how =
    mode === 'wiggle' && still.matches
      ? 'Your system asks for less motion, so the picture stays still. Tap it, or press W, to see it with the other eye.'
      : HOW[mode];
  const lined = a
    ? `The two shots were lined up from ${a.matches} matched points: turned ${num(a.rot_deg, 0).toFixed(2)}\u00b0, ` +
      `scaled ${num(a.scale, 1).toFixed(3)}, with ${Math.abs(num(a.v_residual_px, 0)).toFixed(2)} px of height difference left.`
    : '';
  const close = `<button type="button" class="ib" data-do="about" aria-label="Close" title="Close (I)">${icon('close')}</button>`;
  el.innerHTML = [
    `<header><h1>${esc(it.title || it.id)}</h1>${close}</header>`,
    `<p class="meta">${esc(it.group || '')}${place}</p>`,
    now?.it === it && now.live?.panel && '<div class="live" id="demo"></div>',
    it.look && `<div class="look"><h2>Look for</h2><p>${esc(it.look)}</p></div>`,
    it.note && `<p class="note">${esc(it.note)}</p>`,
    links.length && `<ul class="links">${links.map(l => `<li><a href="${esc(l.url)}">${esc(l.label || l.url)}</a></li>`).join('')}</ul>`,
    `<div class="how"><h2>${esc(modeName(mode))}</h2><p>${esc(how)}${isPairMode(mode) ? ' <a href="setup/">Practice</a>' : ''}</p></div>`,
    it.credit && `<p class="credit">${esc(it.credit)}</p>`,
    lined && `<p class="credit">${lined}</p>`,
  ]
    .filter(Boolean)
    .join('');
  if ($('demo')) now.live.panel($('demo'));
}
function side(which, on) {
  // About and Fit share one place beside the pictures; neither ever covers them
  const A = $('about'),
    F = $('fit');
  if (which === 'about' && flow.matches) {
    A.hidden = false;
    F.hidden = true;
    if (on !== false) A.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' });
    return marks();
  }
  const el = which === 'fit' ? F : A,
    show = on ?? el.hidden,
    held = el.contains(document.activeElement);
  if (which === 'about') {
    if (now?.live?.panel) now.shut = !show;
    else {
      mine.about = show;
      keep();
    }
  }
  F.hidden = !(which === 'fit' && show);
  A.hidden = flow.matches ? false : which === 'fit' ? show || !wantAbout() : !show;
  document.body.classList.toggle('sided', !F.hidden || !A.hidden);
  document.body.classList.toggle('fitting', !F.hidden);
  if (which === 'fit' && show) {
    if (flow.matches) scrollTo({ top: 0, behavior: 'instant' });
    fitSync();
    $('fit-h').focus({ preventScroll: true });
  }
  if (which === 'fit' && !show && testing) test(false);
  if (!show && held)
    all(`.tools [data-do="${which}"], #about-btn-rail`)
      .find(b => b.offsetParent && b.dataset.do === which)
      ?.focus({ preventScroll: true });
  marks();
  hud();
  layout();
}
const wantAbout = () => !!(now?.live?.panel && !low.matches && !now.shut) || (mine.about ?? (!low.matches && innerWidth >= 1100)); // the panel of a demo holds its controls

// ---- fit to your eyes
const FIT = [
  [
    'depth',
    'Depth',
    () => [0, 2.5, 0.05],
    () => W.settings.baseline,
    v => W.saveSettings(chosen({ baseline: v })),
    v => (v ? Math.round(v * 100) + '%' : 'flat'),
  ],
  [
    'size',
    'Picture size',
    () => [20, Math.max(24, Math.round(biggest() / pxmm())), 1],
    () => Math.round(PW / pxmm()),
    (v, el) => {
      if (v >= +el.max) {
        if (mode === 'parallel') delete mine.sizes[mode];
        else mine.sizes[mode] = v;
      } else mine.sizes[mode] = v;
      keep();
      layout();
    },
    v => v + ' mm',
  ],
  [
    'gap',
    'Gap between them',
    () => [0, 80, 2],
    () => mine.gap,
    v => {
      mine.gap = v;
      keep();
      layout();
    },
    v => (v / pxmm()).toFixed(1) + ' mm',
  ],
  [
    'eye',
    'Between your eyes',
    () => [50, 75, 1],
    () => W.settings.eyeMm,
    v => {
      const d = clamp(W.settings.eyeMm - W.settings.separationMm, 1, 20);
      W.saveSettings(chosen({ eyeMm: v, separationMm: v - d }));
    },
    v => v + ' mm',
  ],
];
const chosen = o => ({ mode, ...o });
function biggest() {
  const Wd = stage.clientWidth - 32,
    tall = stage.clientHeight - huds[0].offsetHeight - caps[0].offsetHeight - slides[0].offsetHeight - (flow.matches ? 28 : 100);
  return mode === 'parallel'
    ? Math.min((Wd - mine.gap) / 2, tall, W.settings.separationMm * pxmm() - Math.min(mine.gap, 0.25 * W.settings.separationMm * pxmm()))
    : mode === 'cross'
      ? Math.min((Wd - mine.gap) / 2, tall, W.settings.crossMaxMm > 0 ? W.settings.crossMaxMm * pxmm() : 1e9)
      : Math.min(Wd, tall * (now?.photo?.aspect || 1));
}
function fitSync() {
  const box = $('fit-rows');
  if (!box.firstChild) {
    box.innerHTML = FIT.map(
      ([k, l]) =>
        `<div class="fr"><label for="fit-${k}">${l}</label><output for="fit-${k}" id="fito-${k}"></output><input type="range" id="fit-${k}"></div>`,
    ).join('');
    FIT.forEach(([k, , , , put]) => {
      const el = $('fit-' + k);
      el.addEventListener('input', () => {
        put(+el.value, el);
        fitSync();
      });
    });
  }
  FIT.forEach(([k, , range, get, , fmt]) => {
    const el = $('fit-' + k),
      [a, b, s] = range(),
      v = get();
    el.min = a;
    el.max = b;
    el.step = s;
    if (document.activeElement !== el || +el.value !== v) el.value = v;
    $('fito-' + k).textContent = fmt(v);
    el.closest('.fr').hidden =
      (k === 'gap' && !isPairMode(mode)) || (k === 'eye' && mode !== 'parallel') || (k === 'depth' && (!!now?.photo || mode === 'mono'));
  });
  const c = Math.round(apart / pxmm()),
    measured = Math.abs(pxmm() - W.defaults.pxPerMm) > 0.01;
  $('fit-note').innerHTML =
    (mode === 'parallel'
      ? `The middles of the two pictures are ${c} mm apart. They are never set wider than your eyes, because that would make your eyes turn outward.`
      : mode === 'cross'
        ? `The middles of the two pictures are ${c} mm apart. Small and close together is easier; bigger asks your eyes to cross more.`
        : `${modeName(mode)} shows a single picture, so nothing here can strain your eyes.`) +
    (measured
      ? ' <a href="setup/">Measure this screen again</a>'
      : ' The millimetres are a guess until you <a href="setup/">measure this screen</a> with a bank card.');
  const p = !!now?.photo && !testing;
  $('fit-photo').hidden = !p;
  if (p) {
    const n = mine.nudge[now.it.id];
    $('fit-nudge').textContent = n
      ? `Moved ${(Math.abs(n[0]) / 10).toFixed(1)}% ${n[0] < 0 ? 'forward' : 'back'} and ${(Math.abs(n[1]) / 10).toFixed(1)}% ${n[1] < 0 ? 'up' : 'down'}.`
      : 'As it came.';
  }
  const b = $('test-card');
  b.setAttribute('aria-pressed', String(testing));
  b.textContent = testing ? 'Hide the test card' : 'Show the test card';
  $('test-sphere').hidden = !items.some(i => i.kind === 'sphere');
}
function test(on) {
  testing = on;
  if (on) {
    play(false);
    spinning = false;
    if (list.open) list.hide();
  }
  hud();
  marks();
  layout();
  fitSync();
}
$('test-card').addEventListener('click', () => test(!testing));
$('test-sphere').addEventListener('click', () => {
  const i = items.findIndex(x => x.kind === 'sphere');
  if (i >= 0) go(i);
});
$('fit-reset').addEventListener('click', () => {
  mine.sizes = {};
  mine.gap = 12;
  keep();
  const d = W.defaults;
  W.saveSettings(chosen({ baseline: d.baseline, eyeMm: d.eyeMm, separationMm: d.separationMm, crossMaxMm: d.crossMaxMm }));
  fitSync();
});
all('[data-nudge]').forEach(b =>
  b.addEventListener('click', () => {
    const [x, y] = b.dataset.nudge.split(',').map(Number);
    y === undefined ? nudge(0, 0) : nudge(x * 2, y * 2);
  }),
);

// ---- the first visit
function coach(step) {
  const el = $('coach');
  if (step === 'off') {
    el.hidden = true;
    mine.met = true;
    keep();
    document.body.classList.remove('coached');
    layout();
    return hint();
  }
  el.hidden = false;
  document.body.classList.add('coached');
  const other = step === 'cross' ? 'parallel' : 'cross';
  const next = isPairMode(step)
    ? `If near and far look swapped, <button type="button" class="ln" data-c="${other}">try ${modeName(other).toLowerCase()}</button>.
      <a href="setup/">Practice in Set up</a>`
    : 'You can change this at any time below.';
  el.innerHTML = step
    ? `<p><b>${esc(modeName(step))}.</b> ${esc(HOW[step])} ${next}</p><button type="button" class="b go" data-c="off">Got it</button>`
    : `<p><b>How would you like to look?</b> The two pictures join into one solid one.</p><div class="ways">
      <button type="button" data-c="parallel">${icon('m-parallel')}<span><b>Parallel</b> Look through the screen, as if far away</span></button>
      <button type="button" data-c="cross">${icon('m-cross')}<span><b>Cross-eyed</b> Look at a fingertip held in front of it</span></button>
      <button type="button" data-c="wiggle">${icon('m-wiggle')}<span><b>Wiggle</b> One moving picture, nothing to learn</span></button></div><button type="button" class="ib x" data-c="off" aria-label="Not now">${icon('close')}</button>`;
  layout();
}
$('coach').addEventListener('click', ev => {
  const b = ev.target.closest('[data-c]');
  if (!b) return;
  if (b.dataset.c === 'off') return coach('off');
  setMode(b.dataset.c);
  mine.met = true;
  keep();
  coach(b.dataset.c);
  $('coach').querySelector('.go')?.focus({ preventScroll: true });
});

// ---- keys
const KEYS = [
  [
    'Move',
    [
      ['Drag, or \u2190 \u2192 \u2191 \u2193', 'Turn. Shift with an arrow turns faster'],
      ['Wheel, pinch, or + \u2212', 'Zoom, toward the pointer'],
      ['Shift and drag, or two fingers', 'Slide the picture'],
      ['Click or tap, or R', 'The controls, where you are looking'],
      ['C, 0 or double-click', 'Back to the start'],
      ['V', 'Next view'],
      ['1 2 3', 'From the front, the top, the side'],
      ['4 to 9', 'The picture\u2019s own views'],
      [', .', 'Move its slider'],
      ['Space', 'Play the slider, or spin'],
    ],
  ],
  [
    'Go',
    [
      ['N P, or Page Down and Up', 'Next, previous'],
      ['The arrows in the pictures', 'Next, previous. So does the wheel over the name'],
      ['G or /', 'The list inside the pictures: type, \u2191 \u2193, Enter'],
      ['L', 'The library'],
    ],
  ],
  [
    'See',
    [
      ['M', 'Next way of looking'],
      ['X', 'Swap parallel and cross-eyed'],
      ['W', 'The other eye, when wiggle is still'],
      ['A', 'Spin'],
      ['T', 'See-through'],
      ['O', 'Mark the sides'],
      ['F', 'The fused cursor'],
      ['Shift and F', 'Full screen'],
    ],
  ],
  [
    'Fit',
    [
      ['S', 'Fit to your eyes'],
      ['[ ]', 'Smaller, bigger pictures'],
      ['I', 'About this picture'],
      ['?', 'These keys'],
      ['Esc', 'Close, or stop'],
    ],
  ],
  [
    'Photographs',
    [
      ['\u2190 \u2192', 'Bring the scene forward, push it back'],
      ['\u2191 \u2193', 'Right picture up or down'],
      ['C twice', 'Undo both'],
    ],
  ],
];
$('keys-body').innerHTML = KEYS.map(
  ([h, r]) =>
    `<section><h3>${h}</h3><table>${r.map(([k, d]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(d)}</td></tr>`).join('')}</table></section>`,
).join('');

// ---- the two small menus
let popFrom = null;
function closePops(back) {
  let was = false;
  all('.pop').forEach(p => {
    if (!p.hidden) {
      p.hidden = true;
      was = true;
    }
  });
  if (was) {
    all('[aria-haspopup=true]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    if (back) popFrom?.focus({ preventScroll: true });
  }
  return was;
}
function pop(el, from, html) {
  const open = !el.hidden;
  closePops();
  if (open) return;
  el.innerHTML = html;
  el.hidden = false;
  popFrom = from;
  from.setAttribute('aria-expanded', 'true');
  if (!flow.matches) {
    const r = from.getBoundingClientRect(),
      w = el.offsetWidth,
      h = el.offsetHeight;
    if (low.matches) {
      el.style.left = 'auto';
      el.style.right = innerWidth - r.left + 6 + 'px';
      el.style.top = clamp(r.top, 6, innerHeight - h - 6) + 'px';
    } else {
      el.style.right = 'auto';
      el.style.left = clamp(r.right - w, 8, innerWidth - w - 8) + 'px';
      el.style.top = Math.max(8, r.top - h - 8) + 'px';
    }
  } else el.removeAttribute('style');
  (el.querySelector('[aria-checked=true]') || el.querySelector('button')).focus({ preventScroll: true });
}
const mi = (d, i, l, on) =>
  `<button type="button" role="${on === undefined ? 'menuitem' : 'menuitemcheckbox'}" data-do="${d}"${on === undefined ? '' : ` aria-checked="${on}"`}>${icon(i)}<span>${l}</span></button>`;
function morePop() {
  const s = solid(),
    tight = getComputedStyle(document.querySelector('.tools .x')).display === 'none',
    fs = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  pop(
    $('morepop'),
    $('morebtn'),
    (tight
      ? (s
          ? mi('spin', 'spin', 'Spin', spinning) +
            mi('glass', 'glass', 'See-through', mine.glass) +
            (now?.it.kind === 'sphere' ? '' : mi('sides', 'sides', 'Mark the sides', mine.sides))
          : '') +
        mi('about', 'info', 'About this picture') +
        (fs ? mi('full', 'full', 'Full screen') : '') +
        '<hr>'
      : '') +
      (now?.it.kind !== 'pair' && s
        ? [
            ['Front', 1],
            ['Top', 2],
            ['Side', 3],
          ]
            .map(
              ([n, k]) =>
                `<button type="button" role="menuitem" data-view="${k}"><span class="k">${k}</span><span>From the ${n.toLowerCase()}</span></button>`,
            )
            .join('') + '<hr>'
        : '') +
      mi('copy', 'link', 'Copy a link to this view') +
      mi('save', 'save', 'Save the picture') +
      (coarse.matches ? '' : mi('cursor', 'cursor', 'Fused cursor', mine.fused)) +
      mi('keys', 'keys', 'Keys and gestures') +
      (flow.matches || low.matches
        ? '<hr>' +
          [
            ['examples/#' + encodeURIComponent(items[cur]?.id || ''), 'Library page'],
            ['setup/', 'Set up'],
            ['how-to/', 'Guide'],
          ]
            .map(([u, l]) => `<a role="menuitem" href="${u}">${l}</a>`)
            .join('')
        : ''),
  );
}
const modePop = () =>
  pop(
    $('modepop'),
    $('modebtn'),
    MODES.map(
      ([m, l, d]) =>
        `<button type="button" role="menuitemradio" aria-checked="${m === mode}" data-mode="${m}">${icon('m-' + m)}<span><b>${l}</b>${d}</span></button>`,
    ).join(''),
  );
all('.pop').forEach(p => {
  p.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    closePops(true);
    if (b.dataset.view) namedView(+b.dataset.view);
  });
  p.addEventListener('keydown', ev => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
    if (!d) return;
    ev.preventDefault();
    ev.stopPropagation();
    const b = all('button, a', p);
    b[(b.indexOf(document.activeElement) + d + b.length) % b.length].focus();
  });
});
document.addEventListener('pointerdown', ev => {
  if (!ev.target.closest('.pop, #modebtn, #morebtn')) closePops();
});

/* ------------------------------------------------------------------ 9. items, keys, start */
function setMode(m, save = true) {
  if (!MODES.some(x => x[0] === m)) return;
  mode = m;
  flip = -1;
  if (QS.has('mode')) {
    QS.delete('mode');
    address();
  }
  if (save) W.saveSettings({ mode: m });
  fusedClass();
  wiggling();
  hud();
  marks();
  about();
  layout();
  say(modeName(m));
  if (lib.open) libDraw();
}
const nextMode = d => setMode(MODES[(MODES.findIndex(x => x[0] === mode) + d + MODES.length) % MODES.length][0]);
function address(hash) {
  const q = QS.toString().replace(/%2F/g, '/');
  history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + (hash ?? location.hash));
}
const VIEWS = { 1: { yaw: 0, pitch: 0 }, 2: { yaw: 0, pitch: 85 }, 3: { yaw: 90, pitch: 0 } };
function namedView(k) {
  if (!solid()) return;
  if (spinning) spin(false);
  const v = VIEWS[k] || now.views[k - 4];
  if (v) easeTo({ zoom: k < 4 ? view.zoom : 1, ...v });
}
function nextView() {
  // the picture's own views, then front, top and side, in turn
  if (!solid()) return;
  const all = [...now.views.map((v, i) => [i + 4, v.name || 'View ' + (i + 1)]), [1, 'Front'], [2, 'Top'], [3, 'Side']];
  now.nth = ((now.nth ?? -1) + 1) % all.length;
  namedView(all[now.nth][0]);
  dial.open ? dial.name(all[now.nth][1]) : toast(all[now.nth][1]);
  say(all[now.nth][1]);
}
function strip() {
  const s = now?.slider,
    v = now?.photo ? [] : now?.views || [];
  $('chips').hidden = !v.length;
  $('strip').hidden = !v.length;
  if (now) now.nth = -1;
  if (s) {
    s.step = num(s.step, (s.max - s.min) / 100);
    way = 1;
  }
  setRows();
  play(false);
  slideText();
  $('chips').innerHTML = v
    .map(
      (x, i) =>
        `<button type="button" class="chip" data-view="${i + 4}" title="${esc(x.name || 'View ' + (i + 1))} (${i + 4})">${esc(x.name || 'View ' + (i + 1))}</button>`,
    )
    .join('');
  chipsMark();
}
function chipsMark() {
  if (!now?.views.length) return;
  all('#chips button').forEach((b, i) => {
    const v = now.views[i];
    b.classList.toggle('on', Math.abs(wrap(view.yaw - num(v.yaw, view.yaw))) < 0.6 && Math.abs(view.pitch - num(v.pitch, view.pitch)) < 0.6);
  });
}
$('chips').addEventListener('click', ev => {
  const b = ev.target.closest('[data-view]');
  if (b) namedView(+b.dataset.view);
});

function message(html) {
  eyes.forEach((E, i) => {
    E.msg.hidden = !html;
    E.msg.innerHTML = html || '';
    if (i)
      all('button', E.msg).forEach(b => {
        b.tabIndex = -1;
      });
  });
}
const building = new Map();
function built(it, first) {
  const c = cache.get(it.id);
  if (c) {
    remember(it.id, c);
    return Promise.resolve(c);
  }
  if (!building.has(it.id))
    building.set(
      it.id,
      build(it, first)
        .then(e => {
          remember(it.id, e);
          return e;
        })
        .finally(() => building.delete(it.id)),
    );
  return building.get(it.id);
}
const PLACE = ['yaw', 'pitch', 'zoom', 'pan', 'at', 'state']; // the part of an address that says how a picture is held
let turnNo = 0;
async function go(i, first) {
  if (!items.length) return false;
  i = (i + items.length) % items.length;
  const it = items[i],
    my = ++turnNo;
  cur = i;
  testing = false;
  play(false);
  if (spinning) spin(false);
  halt();
  now?.live?.pause?.();
  if (!first) PLACE.forEach(k => QS.delete(k));
  if ((!ONE || items.length > 1) && !it.temp) address('#' + encodeURIComponent(it.id));
  const title = () => {
    document.title = `${it.title || it.id} · Walleye`;
    const name = it.short && (it.title || '').length > (flow.matches ? 22 : 60) ? it.short : it.title || it.id;
    $('now-name').textContent = name;
    document.body.classList.toggle('long', name.length > 22); // on a phone the title then takes the room of the word Walleye
  };
  title();
  $('to-library').href = $('lib-page').href = 'examples/#' + encodeURIComponent(it.id);
  hud();
  about();
  const wait = setTimeout(() => {
    if (my === turnNo) message('<p>Loading</p>');
  }, 200);
  try {
    const e = await built(it, first);
    if (my !== turnNo) return false;
    clearTimeout(wait);
    now = e;
    message('');
    title();
    Object.assign(view, { yaw: e.start.yaw, pitch: e.start.pitch, zoom: e.start.zoom, pan: [0, 0] });
    if (first) {
      view.yaw = wrap(num(QS.get('yaw'), view.yaw));
      view.pitch = clamp(num(QS.get('pitch'), view.pitch), -85, 85);
      view.zoom = clamp(num(QS.get('zoom'), view.zoom), 0.5, 12);
      const pan = (QS.get('pan') || '').split(',').map(Number);
      if (pan.length === 2 && pan.every(isFinite)) view.pan = pan.map(v => clamp(v, -6.2, 6.2));
      if (e.slider && QS.has('at')) reshape(e, clamp(num(QS.get('at'), e.t), e.slider.min, e.slider.max));
    } else if (e.slider && e.t !== e.slider.value) reshape(e, e.slider.value);
    strip();
    hud();
    $('about').hidden = flow.matches ? false : !$('fit').hidden || !wantAbout();
    document.body.classList.toggle('sided', !$('fit').hidden || !$('about').hidden);
    marks();
    about();
    zoomText();
    e.live?.enter?.();
    if (flow.matches === false) $('about').scrollTop = 0;
    layout();
    eyes[0].el.setAttribute('aria-label', e.alt || it.title);
    if (!first) say(it.title);
    else hint();
    const nx = items[(i + 1) % items.length];
    if (nx !== it)
      setTimeout(() => {
        if (my === turnNo) built(nx).catch(() => {});
      }, 400);
    return true;
  } catch (err) {
    clearTimeout(wait);
    if (my !== turnNo) return false;
    now = null;
    strip();
    marks();
    layout();
    console.warn('Walleye:', err);
    const final = /nothing|WebGL|only an idea/.test(err.message); // trying again would not help
    const why = /fetch/i.test(err.message) ? 'The connection may be down.' : err.message.replace(/ Known: .*/, '');
    message(
      final
        ? `<p>${esc(err.message)}</p>`
        : `<p>This picture did not load. ${esc(why)}</p><button type="button" class="b" data-do="retry">Try again</button>`,
    );
    say('This picture did not load.');
    return false;
  }
}
function hint() {
  if (!mine.ringed && $('coach').hidden && !(mode === 'wiggle' && still.matches)) toast(`${coarse.matches ? 'Tap' : 'Click'} the picture for its controls`);
}
const step = d => {
  if (items.length > 1) go(cur + d);
};

function linkHere() {
  const q = new URLSearchParams(QS);
  PLACE.forEach(k => q.delete(k));
  q.set('mode', mode);
  if (now && !now.photo) {
    q.set('yaw', view.yaw.toFixed(1));
    q.set('pitch', view.pitch.toFixed(1));
  }
  if (Math.abs(view.zoom - (now?.start.zoom ?? 1)) > 0.01) q.set('zoom', view.zoom.toFixed(2));
  if (Math.hypot(...view.pan) > 0.005) q.set('pan', view.pan.map(v => v.toFixed(3)).join(','));
  if (now?.live?.save) q.set('state', pack(now.live.save()));
  else if (now?.slider) q.set('at', String(+now.t.toFixed(4)));
  return location.origin + location.pathname + '?' + q.toString().replace(/%2F/g, '/') + (ONE ? '' : '#' + encodeURIComponent(items[cur].id));
}
async function copyLink() {
  const u = linkHere();
  try {
    await navigator.clipboard.writeText(u);
    toast('Link copied.');
  } catch (e) {
    const t = document.createElement('textarea');
    t.value = u;
    document.body.append(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (x) {
      /* no */
    }
    t.remove();
    if (ok) toast('Link copied.');
    else prompt('Copy this link', u);
  }
}
function savePicture() {
  if (!now && !testing) return;
  const two = isPairMode(mode),
    r = Math.max(2, dpr()),
    w = Math.round(PW * r),
    h = Math.round(PH * r),
    g = two ? Math.round((apart - PW) * r) : 0,
    m = Math.round(12 * r),
    o = opts(),
    c = document.createElement('canvas'),
    x = c.getContext('2d'),
    one = eye => {
      const k = document.createElement('canvas');
      k.width = w;
      k.height = h;
      drawEye(k, now, eye, PW, PH, r, o);
      return k;
    };
  c.width = (two ? 2 * w + g : w) + 2 * m;
  c.height = h + 2 * m;
  x.fillStyle = getComputedStyle(document.body).backgroundColor;
  x.fillRect(0, 0, c.width, c.height);
  if (two) {
    const s = mode === 'cross' ? 1 : -1;
    x.drawImage(one(s), m, m);
    x.drawImage(one(-s), m + w + g, m);
  } else if (mode === 'anaglyph') {
    const k = document.createElement('canvas');
    k.width = w;
    k.height = h;
    redCyan(k.getContext('2d'), [one(-1), one(1)], w, h);
    x.drawImage(k, m, m);
  } else x.drawImage(one(mode === 'wiggle' ? flip : 0), m, m);
  paint();
  c.toBlob(b => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = `walleye-${items[cur].id}-${mode}.png`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Picture saved.');
  }, 'image/png');
}
function full() {
  const d = document,
    r = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else {
    const p = (r.requestFullscreen || r.webkitRequestFullscreen)?.call(r);
    p?.catch?.(() => {});
  }
}
function resize(d) {
  const el = [20, biggest() / pxmm()],
    v = Math.round(PW / pxmm()) + d * 3;
  mine.sizes[mode] = clamp(v, el[0], el[1]);
  if (v >= el[1] && mode === 'parallel') delete mine.sizes[mode];
  keep();
  layout();
  toast(`Pictures ${Math.round(PW / pxmm())} mm wide`);
}
const stepTo = d => {
  if (!now?.live?.step) return;
  now.live.step(d);
  refresh(now);
  requestAnimationFrame(() => say(now.live.line()));
};
const DO = {
  prev: () => step(-1),
  next: () => step(1),
  list: () => (list.open ? list.hide() : list.show()),
  reset,
  spin: () => spin(),
  play: () => play(),
  views: nextView,
  nearer: () => nudge(-2, 0),
  farther: () => nudge(2, 0),
  back: () => stepTo(-1),
  on: () => stepTo(1),
  up: () => nudge(0, -2),
  down: () => nudge(0, 2),
  eye: otherEye,
  sides: () => {
    mine.sides = !mine.sides;
    keep();
    marks();
    redraw();
  },
  glass: () => {
    mine.glass = !mine.glass;
    keep();
    marks();
    redraw();
  },
  'zoom-in': () => zoomBy(1.25),
  'zoom-out': () => zoomBy(0.8),
  fit: () => side('fit'),
  about: () => side('about'),
  full,
  more: morePop,
  copy: copyLink,
  save: savePicture,
  retry: () => go(cur),
  cursor: () => {
    mine.fused = !mine.fused;
    keep();
    fusedClass();
    toast(mine.fused ? 'Fused cursor on' : 'Fused cursor off');
  },
  keys: () => {
    closePops();
    $('keys').showModal();
  },
};
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-do]');
  if (b && DO[b.dataset.do]) {
    if (b.closest('.ring') && !dial.stays.test(b.dataset.do)) dial.hide();
    DO[b.dataset.do]();
  } else if (dial.open && !ev.target.closest('.fuse')) dial.hide();
  const m = ev.target.closest('[data-mode]');
  if (m) setMode(m.dataset.mode);
});
$('modebtn').addEventListener('click', modePop);
$('now').addEventListener('click', libOpen);
$('modes').innerHTML = MODES.map(
  ([m, l, d]) => `<button type="button" data-mode="${m}" title="${esc(d)}" aria-pressed="false">${icon('m-' + m)}<span>${l}</span></button>`,
).join('');

document.addEventListener('keydown', ev => {
  if (ev.ctrlKey || ev.metaKey || ev.defaultPrevented || document.querySelector('dialog[open]')) return;
  const k = ev.key,
    t = ev.target,
    tag = t.tagName,
    range = tag === 'INPUT' && t.type === 'range',
    press = /^(BUTTON|A)$/.test(tag);
  if ((tag === 'INPUT' && !range) || tag === 'TEXTAREA') return;
  if (range && /^(Arrow|Page|Home|End)/.test(k)) return;
  if (press && (k === 'Enter' || k === ' ')) return;
  if (!all('.pop').every(p => p.hidden)) {
    if (k === 'Escape') {
      ev.preventDefault();
      closePops(true);
    }
    return;
  }
  if (list.open && list.key(ev)) {
    ev.preventDefault();
    return;
  }
  if (now?.live?.key && !ev.altKey && now.live.key(k, ev)) {
    ev.preventDefault();
    return refresh(now);
  }
  if (dial.open && dial.key(k)) {
    ev.preventDefault();
    return;
  }
  if (/^Arrow/.test(k)) {
    const x = { ArrowLeft: -1, ArrowRight: 1 }[k] || 0,
      y = { ArrowUp: -1, ArrowDown: 1 }[k] || 0;
    ev.preventDefault();
    if (ev.altKey) panBy(x * 0.06, y * 0.06);
    else if (now?.photo) nudge(x * (ev.shiftKey ? 5 : 1), y * (ev.shiftKey ? 5 : 1));
    else if (solid()) turn(-x * (ev.shiftKey ? 15 : 5), y * (ev.shiftKey ? 15 : 5));
    return;
  }
  if (ev.altKey) return;
  const l = k.length === 1 ? k.toLowerCase() : k,
    act =
      {
        c: reset,
        0: reset,
        Home: reset,
        n: DO.next,
        PageDown: DO.next,
        p: DO.prev,
        PageUp: DO.prev,
        g: DO.list,
        '/': DO.list,
        Enter: DO.list,
        l: libOpen,
        m: () => nextMode(ev.shiftKey ? -1 : 1),
        x: () => setMode(mode === 'parallel' ? 'cross' : 'parallel'),
        s: DO.fit,
        i: DO.about,
        r: () => {
          if (dial.open) return dial.hide();
          dial.show();
          overs[0].querySelector('.ring button')?.focus({ preventScroll: true });
        },
        v: nextView,
        a: DO.spin,
        t: DO.glass,
        o: DO.sides,
        f: ev.shiftKey ? full : DO.cursor,
        w: () => {
          if (still.matches) otherEye();
        },
        '?': DO.keys,
        k: DO.keys,
        '+': DO['zoom-in'],
        '=': DO['zoom-in'],
        '-': DO['zoom-out'],
        _: DO['zoom-out'],
        ',': () => slideBy(-1),
        '.': () => slideBy(1),
        '<': () => slideBy(-5),
        '>': () => slideBy(5),
        '[': () => resize(-1),
        ']': () => resize(1),
        ' ': () => (now?.slider ? play() : spin()),
        Escape: () => {
          if (playing) play(false);
          else if (spinning) spin(false);
          else if (testing) test(false);
          else if (!$('fit').hidden) side('fit', false);
          else if (!$('coach').hidden) coach('off');
        },
      }[l] || (/^[1-9]$/.test(l) ? () => namedView(+l) : null);
  if (act) {
    ev.preventDefault();
    act();
  }
});

window.addEventListener('walleye:settings', ev => {
  const m = ev.detail.mode;
  if (m !== mode && !QS.has('mode') && disk.get('walleye-settings')) {
    mode = m;
    fusedClass();
    wiggling();
    hud();
    marks();
    about();
  }
  layout();
});
const themed = () => {
  const d = W.theme.get() === 'dark';
  if (d !== dark) {
    dark = d;
    redraw();
  }
};
new MutationObserver(themed).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
media('(prefers-color-scheme: dark)').addEventListener('change', themed);
still.addEventListener('change', () => {
  wiggling();
  hud();
  about();
});
document.addEventListener('visibilitychange', () => {
  wiggling();
  if (document.hidden) play(false);
});
['fullscreenchange', 'webkitfullscreenchange'].forEach(t =>
  document.addEventListener(t, () => {
    document.body.classList.toggle('full', !!(document.fullscreenElement || document.webkitFullscreenElement));
    marks();
    layout();
  }),
);
[flow, low].forEach(m =>
  m.addEventListener('change', () => {
    closePops();
    arrange();
  }),
);
new ResizeObserver(() => layout()).observe(stage);
window.addEventListener('hashchange', () => {
  const i = items.findIndex(x => x.id === hashId());
  if (i >= 0 && i !== cur) go(i);
});
let aliases = {}; // old addresses: id -> the item that shows it now
const hashId = () => {
  let id = location.hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch (e) {
    /* as it stands */
  }
  return aliases[id] || id;
};
function arrange() {
  $('fit').hidden = true;
  $('about').hidden = flow.matches ? false : !wantAbout();
  document.body.classList.toggle('sided', !$('about').hidden);
  document.body.classList.remove('fitting');
  marks();
  layout();
}

const ONE = (p => (p && !/^[a-z][a-z0-9+.-]*:|^\/\/|\\|\.\.(\/|$)/i.test(p) ? p : null))(QS.get('scene')); // ?scene=path opens one scene file of this site by itself
const MAIN = 'catalog.json',
  CAT = (p => (!p || p === 'examples/catalog.json' ? MAIN : p))(QS.get('catalog')); // the examples used to have a catalog of their own
async function start() {
  fusedClass();
  wiggling();
  marks();
  arrange();
  document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen || document.body.classList.add('nofull');
  try {
    await Promise.race([document.fonts.load(`600 40px Hyperlegible`), new Promise(r => setTimeout(r, 1200))]);
  } catch (e) {
    /* system font */
  }
  try {
    const c = ONE
      ? {
          items: [
            {
              id: ONE.split('/')
                .pop()
                .replace(/\.json$/, ''),
              title: '',
              kind: 'scene',
              src: ONE,
            },
          ],
        }
      : await fetchJSON(CAT);
    aliases = c.aliases || {};
    const id = hashId();
    groups = Array.isArray(c.groups) ? c.groups : [];
    const order = groups.map(g => g.name);
    items = c.items.filter(x => x && x.id);
    if (order.length)
      items = items
        .map((x, i) => [x, i])
        .sort((a, b) => (order.indexOf(a[0].group) + 1 || 999) - (order.indexOf(b[0].group) + 1 || 999) || a[1] - b[1])
        .map(x => x[0]);
    if (CAT !== MAIN && c.title) $('lib-h').textContent = c.title;
    if (!isSet && !mine.met) coach();
    const i = items.findIndex(x => x.id === id),
      ok = await go(Math.max(0, i), true);
    if (id && i < 0 && !ONE) toast(`There is no picture called \u201c${id}\u201d here.`);
    return ok;
  } catch (e) {
    message(`<p>The list of pictures did not load.</p><button type="button" class="b" data-do="again">Try again</button>`);
    DO.again = () => location.reload();
    layout();
    console.warn('Walleye:', e);
    return false;
  }
}
const ready = start();

window.walleyeView = {
  ready,
  go: async id => {
    await ready;
    const i = items.findIndex(x => x.id === id);
    return i < 0 ? false : i === cur && now ? true : go(i);
  },
  live: () => now?.live,
  refresh: () => refresh(now), // after its state was changed from outside
  ray: (i, x, y) => {
    const r = eyes[i].el.getBoundingClientRect();
    return rayAt(eyes[i], { clientX: r.left + r.width * x, clientY: r.top + r.height * y });
  },
  item: () => items[cur],
  items: () => items.slice(),
  setMode: m => setMode(m, false),
  getMode: () => mode,
  getView: () => ({ yaw: view.yaw, pitch: view.pitch, zoom: view.zoom, pan: view.pan.slice(), at: now?.t }),
  setView(v = {}) {
    halt();
    if (v.yaw != null) view.yaw = wrap(+v.yaw);
    if (v.pitch != null) view.pitch = clamp(+v.pitch, -85, 85);
    if (v.zoom != null) view.zoom = clamp(+v.zoom, 0.5, 12);
    if (v.pan) view.pan = v.pan.slice();
    if (v.at != null && now?.slider) reshape(now, clamp(+v.at, now.slider.min, now.slider.max));
    paint();
    zoomText();
  },
  // one eye of the item as it opens, always in light colours, with no floor ring, marks or see-through: what thumbnails are made from
  snapshot({ width = 320, height = 320, eye = 'left', plate = TOKENS.bg[0] } = {}) {
    if (!now) throw new Error('nothing on show');
    const was = dark,
      k = 2,
      big = document.createElement('canvas'),
      out = document.createElement('canvas'),
      n = eye === 'right' ? 1 : eye === 'left' ? -1 : 0;
    big.width = width * k;
    big.height = height * k;
    out.width = width;
    out.height = height;
    if (now.slider && !now.live && now.t !== now.slider.value) reshape(now, now.slider.value);
    dark = false;
    try {
      drawEye(big, now, n, width, height, k, {
        yaw: now.start.yaw,
        pitch: now.start.pitch,
        zoom: now.photo ? 1 : now.start.zoom,
        pan: [0, 0],
        plate,
        bare: true,
        cover: true,
        depth: 1,
        farMax: 0.03 * Math.min(width, height),
        nudge: mine.nudge[now.it.id],
      });
    } finally {
      dark = was;
    }
    const x = out.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(big, 0, 0, width, height);
    paint();
    return out;
  },
};
