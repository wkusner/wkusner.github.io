/* Open your own: a 3D model, a molecule, points, a scene file or a stereo photograph. The file is read here and sent nowhere. */
import { h, button, plain, sub, len, box, arrow } from './kit.js';
import { table } from './plot.js';

// radii (in angstrom) that decide which atoms are joined, and colors in the usual scheme
const ATOM = { H: [0.31, '#b9c4cc', 0.7], C: [0.76, '#4b5560', 1], N: [0.71, '#3b5fc4', 1], O: [0.66, '#cc3322', 1], F: [0.57, '#5fae4a', 1], P: [1.07, '#e08a2b', 1.2], S: [1.05, '#d6b52c', 1.2], CL: [1.02, '#4aa64a', 1.2], BR: [1.2, '#8f3a22', 1.25], I: [1.39, '#7a3a9a', 1.35], NA: [1.66, '#7d4fc0', 1.3], MG: [1.41, '#5d9b3b', 1.3], CA: [1.76, '#5d9b3b', 1.4], FE: [1.32, '#c26a2b', 1.3], ZN: [1.22, '#7078a8', 1.3] };
export function atomsOf(text, ext) {
  const out = [];
  if (ext === 'xyz') {
    const L = text.split(/\r?\n/), n = parseInt(L[0], 10);
    for (const l of L.slice(2, 2 + (n || L.length))) { const p = l.trim().split(/\s+/); if (p.length >= 4) out.push({ e: p[0].toUpperCase(), at: p.slice(1, 4).map(Number) }); }
  } else {
    for (const l of text.split(/\r?\n/)) {
      if (/^ENDMDL/.test(l)) break;
      if (!/^(ATOM  |HETATM)/.test(l) || l.slice(17, 20) === 'HOH' || !/[ A1]/.test(l[16] || ' ')) continue;
      const name = l.slice(12, 16);
      out.push({ e: (l.slice(76, 78).trim() || name.replace(/[^A-Za-z]/g, '')[0] || 'C').toUpperCase(), at: [l.slice(30, 38), l.slice(38, 46), l.slice(46, 54)].map(Number), ca: name.trim() === 'CA' && /^ATOM/.test(l), chain: l[21] });
    }
  }
  return out.filter(a => a.at.every(Number.isFinite));
}
export function molecule(atoms, name) {
  const L = [], P = [], big = atoms.length > 1200;
  if (big) {
    // a protein: the thread through its backbone, a color for each chain
    const col = ['accent', 'up', 'low', '#e0a53c', '#5f9e6e', '#a9609a'], chains = {};
    atoms.filter(a => a.ca).forEach(a => (chains[a.chain] ??= []).push(a.at));
    Object.values(chains).forEach((c, i) => {
      let run = [];
      const flush = () => { if (run.length > 1) L.push({ pts: smooth(run), color: col[i % 6], tube: 0.55, sides: 6 }); run = []; };
      c.forEach(p => { if (run.length && len(sub(p, run[run.length - 1])) > 4.5) flush(); run.push(p); });
      flush();
    });
  }
  if (!big || !L.length) {
    const cell = new Map(), key = p => p.map(v => Math.floor(v / 3)), list = atoms.slice(0, 1500);
    list.forEach((a, i) => { const k = key(a.at).join(); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(i); });
    const bond = {};
    list.forEach((a, i) => {
      const k = key(a.at);
      for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const j of cell.get([k[0] + x, k[1] + y, k[2] + z].join()) || []) {
        if (j <= i) continue;
        const b = list[j], d = len(sub(a.at, b.at));
        if (d < 0.4 || d > (ATOM[a.e]?.[0] ?? 0.9) + (ATOM[b.e]?.[0] ?? 0.9) + 0.4) continue;
        const m = a.at.map((v, q) => (v + b.at[q]) / 2);
        (bond[a.e] ??= []).push([a.at, m]); (bond[b.e] ??= []).push([m, b.at]);
      }
    });
    for (const e in bond) for (const pts of bond[e]) L.push({ pts, color: ATOM[e]?.[1] ?? '#a9609a', ...(list.length < 220 ? { tube: 0.13, sides: 8 } : { width: 3 }) });
    list.forEach(a => P.push({ at: a.at, a }));
  }
  const all = big && L.length ? L.flatMap(l => l.pts) : atoms.map(a => a.at), lo = [0, 1, 2].map(k => all.reduce((m, p) => Math.min(m, p[k]), 1e9)), hi = [0, 1, 2].map(k => all.reduce((m, p) => Math.max(m, p[k]), -1e9)), mid = lo.map((v, k) => (v + hi[k]) / 2), R = all.reduce((m, p) => Math.max(m, len(sub(p, mid))), 1) + 0.6;
  return { ...plain(P.map(({ at, a }) => ({ at, color: ATOM[a.e]?.[1] ?? '#a9609a', radius: Math.max(1.5, ((ATOM[a.e]?.[2] ?? 1.2) * 0.36) / R / (2.47 / 300)) })), L, [], R, mid), title: name };
}
function smooth(p) {
  // a curve through the given places (Catmull-Rom)
  const out = [];
  for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < 4; k++) { const t = k / 4; out.push(b.map((v, q) => 0.5 * (2 * v + (c[q] - a[q]) * t + (2 * a[q] - 5 * v + 4 * c[q] - d[q]) * t * t + (3 * v - a[q] - 3 * c[q] + d[q]) * t * t * t))); } }
  out.push(p[p.length - 1]);
  return out;
}
export default host => {
  let msg = '', two = null;
  const fail = t => { msg = t; host.panel(); host.refresh(); };
  const url = f => URL.createObjectURL(f);
  async function take(files) {
    files = [...files];
    if (!files.length) return;
    msg = '';
    const f = files[0], ext = (f.name.match(/\.([^.]+)$/) || ['', ''])[1].toLowerCase(), title = f.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Your file', it = { title, short: title.slice(0, 24), credit: 'Your own file. It stays on this device.' };
    try {
      const pics = files.filter(x => /^image\//.test(x.type) || /\.(jpe?g|png|webp|gif|avif|jps)$/i.test(x.name));
      if (pics.length > 1) {
        const [a, b] = pics.slice(0, 2).sort((p, q) => p.name.localeCompare(q.name, 'en', { numeric: true }));
        // "left" and "right" in the names decide; otherwise the first by name is taken for the left eye
        const swap = /(^|[^a-z])(r|right)([^a-z]|$)/i.test(a.name.replace(/\.[^.]+$/, '')) && !/(^|[^a-z])(r|right)([^a-z]|$)/i.test(b.name.replace(/\.[^.]+$/, ''));
        return void (await host.open({ ...it, kind: 'pair', L: url(swap ? b : a), R: url(swap ? a : b) }));
      }
      if (pics.length) { two = { ...it, src: url(pics[0]) }; msg = ''; return host.panel(); }
      if (/^(stl|ply|obj|glb|gltf)$/.test(ext)) return void (await host.open({ ...it, kind: 'mesh', src: url(f), format: ext, up: /^(stl|ply)$/.test(ext) ? 'z' : undefined }));
      if (f.size > 60e6) return fail('This file is too large to read here.');
      const text = await f.text();
      if (/^(pdb|ent|xyz)$/.test(ext)) {
        const a = atomsOf(text, ext === 'xyz' ? 'xyz' : 'pdb');
        if (a.length < 2) return fail(`No atoms found in ${f.name}.`);
        return void (await host.open({ ...it, kind: 'scene', data: molecule(a, title), note: `${a.length.toLocaleString('en')} atoms.` }));
      }
      if (ext === 'json') {
        const s = JSON.parse(text);
        if (!(s.points || s.lines || s.mesh || s.surface)) return fail('This JSON file is not a Walleye scene: it has no points, lines, mesh or surface.');
        return void (await host.open({ ...it, title: s.title || title, kind: 'scene', data: s }));
      }
      if (/^(csv|tsv|txt|dat|asc)$/.test(ext) || !ext) {
        const t = table(text);
        if (t.pts.length < 2) return fail(`I found no rows of three numbers in ${f.name}.`);
        const step = Math.ceil(t.pts.length / 20000), p = t.pts.filter((_, i) => i % step === 0), lo = [0, 1, 2].map(k => p.reduce((m, q) => Math.min(m, q[k]), 1e99)), hi = [0, 1, 2].map(k => p.reduce((m, q) => Math.max(m, q[k]), -1e99)), mid = lo.map((v, k) => (v + hi[k]) / 2), R = p.reduce((m, q) => Math.max(m, len(sub(q, mid))), 1e-9);
        const turn = q => [q[0] - mid[0], q[2] - mid[2], -(q[1] - mid[1])];
        return void (await host.open({ ...it, kind: 'scene', data: plain(p.map(q => ({ at: turn(q), radius: p.length > 3000 ? 0.9 : p.length > 400 ? 1.8 : 3.5, color: 'accent' })), [], [], R), note: `${t.pts.length.toLocaleString('en')} points${step > 1 ? `, of which every ${step === 2 ? 'second' : step + 'th'} is drawn` : ''}. The third column is up.` }));
      }
      fail(`I cannot open .${ext} files. See the list for what works.`);
    } catch (e) { fail(`${f.name} could not be read. ${e.message || ''}`); }
  }
  const stop = ev => { ev.preventDefault(); };
  const onDrop = ev => { ev.preventDefault(); if (ev.dataTransfer?.files?.length) take(ev.dataTransfer.files); };
  const me = {
    view: { yaw: 30, pitch: 22 },
    alt: 'An open box with an arrow going into it.',
    enter() { addEventListener('dragover', stop); addEventListener('drop', onDrop); },
    leave() { removeEventListener('dragover', stop); removeEventListener('drop', onDrop); },
    line: () => msg || (two ? 'One picture. Say in the panel how the two views lie in it.' : 'Drop a file anywhere here, or choose one in the panel.'),
    scene() {
      const c = '#c9a45c', o = { color: c, back: '#a8854a', wire: true, edgeColor: 'ink' }, w = 0.75, t = 0.05;
      return plain([], [], [box([-w, -0.8, -w], [w, -0.8 + t, w], o), box([-w, -0.8, -w], [-w + t, 0.1, w], o), box([w - t, -0.8, -w], [w, 0.1, w], o), box([-w, -0.8, -w], [w, 0.1, -w + t], o), box([-w, -0.8, w - t], [w, 0.1, w], o), ...arrow([0, 1.05, 0], [0, -0.35, 0], 0.075, { color: 'up' })], 1.25);
    },
    panel(el) {
      const pick = h('input', { type: 'file', multiple: true, hidden: true, accept: '.stl,.ply,.obj,.glb,.gltf,.pdb,.ent,.xyz,.csv,.tsv,.txt,.dat,.json,.jps,image/*', onchange: () => take(pick.files) });
      if (two) {
        const go = layout => () => { const { src, ...it } = two; two = null; host.open({ ...it, kind: 'pair', src, layout }); };
        el.append(h('h2', {}, 'How do the two views lie?'), h('img', { src: two.src, alt: '', style: 'max-width:100%' }),
          h('div', { class: 'btns' }, button('Left eye on the left', go('lr')), button('Left eye on the right', go('rl')), button('Cancel', () => { two = null; host.panel(); host.refresh(); })),
          h('p', { class: 'muted' }, 'Pairs made for crossed eyes have the left eye\u2019s view on the right. If the depth comes out inside out, choose the other one.'));
        return;
      }
      el.append(h('div', { class: 'drop' }, button('Choose a file', () => pick.click()), h('p', {}, 'or drop it anywhere on this page'), pick), msg ? h('p', { class: 'bad', role: 'alert' }, msg) : '',
        h('h2', {}, 'What works'),
        h('ul', {}, h('li', {}, '3D models: STL, PLY, OBJ, GLB'), h('li', {}, 'Molecules: PDB, XYZ'), h('li', {}, 'Points: CSV or text with three numbers on a line'), h('li', {}, 'Photographs: two pictures at once, or one with both views side by side'), h('li', {}, 'Scenes made for Walleye: JSON')),
        h('p', { class: 'muted' }, 'The file is opened by your browser on this device. It is not uploaded, and it is gone when you close the page.'));
    },
  };
  return me;
};
