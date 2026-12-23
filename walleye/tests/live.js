#!/usr/bin/env node
/* Checks the demos and tools (kind "live") and the hidden-picture maker in Chromium.   node docs/tests/live.js [id ...]
 *  - each one opens, and every slider end, step, button of the panel and a link copied from it works, without an error;
 *  - captions and sliders are the same in both pictures, fit, and stay clear of the pictures, on a laptop, a phone and a phone held sideways;
 *  - dragging a corner, tapping a peg, drawing a line and answering a question do what they should;
 *  - what the demos claim is true: 35 pieces and 11 cubes, 76 lines, one solid for three letters, equal dots at the right distance apart;
 *    the film and the ball at a right angle when it breaks, equal slices, one linked pair, one way through the maze, two crooked photographs put level.
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const DOCS = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (/^\/(ga\.js|favicon)/.test(p)) { r.writeHead(200); return r.end(); }
  p = path.join(DOCS, p.replace(/^\/walleye/, ''));
  if (p.startsWith(DOCS) && fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!p.startsWith(DOCS) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(r);
});
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (info !== '' && info !== undefined ? '  (' + info + ')' : '')); };
const SIZES = { laptop: { viewport: { width: 1366, height: 800 } }, phone: { viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true }, sideways: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/walleye/`;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (size, url, mode = 'cross') => {
    const ctx = await browser.newContext(SIZES[size]);
    await ctx.addInitScript(m => { localStorage.setItem('walleye-settings', JSON.stringify({ mode: m })); localStorage.setItem('walleye-view', '{"met":true,"ringed":true}'); }, mode);
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(url + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(url + ': ' + m.text()); });
    await page.goto(base + url);
    if (/view\.html/.test(url)) await page.waitForFunction(() => window.walleyeView).then(() => page.evaluate(() => walleyeView.ready));
    return page;
  };
  const only = process.argv.slice(2);
  const ids = JSON.parse(fs.readFileSync(path.join(DOCS, 'catalog.json'), 'utf8')).items.filter(i => i.kind === 'live' && (!only.length || only.includes(i.id))).map(i => i.id);

  // every demo, every control, at one size
  const all = async size => {
    const p = await open(size, 'view.html'), fail = [];
    for (const id of ids) {
      const before = errors.length;
      const r = await p.evaluate(async id => {
        const wait = ms => new Promise(r => setTimeout(r, ms)), out = [];
        if (!(await walleyeView.go(id))) return ['did not open'];
        const fits = when => {
          const e = [...document.querySelectorAll('.eye')].map(x => x.getBoundingClientRect()), caps = [0, 1].map(i => document.getElementById('cap' + i));
          if (document.documentElement.scrollWidth > innerWidth) out.push(when + ': scrolls sideways');
          if (caps[0].textContent !== caps[1].textContent) out.push(when + ': captions differ');
          caps.forEach((c, i) => {
            const b = c.getBoundingClientRect(), q = c.querySelector('p');
            if (!b.height) return;
            if (b.top < e[i].bottom - 1) out.push(when + ': caption over the picture');
            if (b.left < e[i].left - 8 || b.right > e[i].right + 8) out.push(when + ': caption wider than the picture');
            if (q.scrollHeight > Math.min(c.clientHeight, parseFloat(getComputedStyle(q).maxHeight) || 1e3) + 2) out.push(when + ': caption cut off: ' + q.textContent);
          });
        };
        await wait(60);
        fits('at first');
        const L = walleyeView.live(), start = JSON.stringify(L.save?.() ?? null);
        for (const k of L.knobs || []) {
          const was = k.get();
          for (const v of [k.min, k.max, was]) { k.set(v); if (L.scene) L.scene(); else L.photo(); L.line?.(); }
        }
        if (L.step) for (let i = 0; i < 9; i++) { const b = document.querySelector('#cap0 [data-do="on"]'); if (b.disabled || b.hidden) break; b.click(); await wait(25); fits('step ' + i); }
        if (L.count) { const [at, of] = L.count(); if (of <= 10 && at !== of - 1) out.push(`the arrow stops at ${at + 1} of ${of}`); const was = JSON.stringify(L.save()); L.step(1); if (L.count()[0] !== at || JSON.stringify(L.save()) !== was) out.push('there is more past the last step'); }
        // every button of the panel, one after the other
        const count = document.querySelectorAll('#demo .btns button, #demo .pick button').length;
        for (let i = 0; i < count; i++) {
          const b = document.querySelectorAll('#demo .btns button, #demo .pick button')[i];
          if (!b || /Choose a file/.test(b.textContent)) continue;
          b.click();
          await wait(25);
          fits('after ' + b.textContent);
        }
        if (L.save) { const s = JSON.stringify(L.save()); L.load(JSON.parse(s)); if (L.scene) L.scene(); else L.photo(); L.load(JSON.parse(start)); }
        return [...new Set(out)].slice(0, 3);
      }, id).catch(e => [e.message.split('\n')[0]]);
      if (errors.length > before) r.push(errors[errors.length - 1]);
      if (r.length) fail.push(id + ': ' + r.join('; '));
    }
    check(`${size}: ${ids.length} demos, every control`, !fail.length, fail.join(' | '));
    await p.context().close();
  };

  // the place in a picture (0 left, 1 right) where a point of the scene is drawn
  const seat = (p, i, at) => p.evaluate(([i, at]) => {
    const r = document.querySelectorAll('.eye')[i].getBoundingClientRect();
    let best = [9, 0, 0];
    for (let k = 0; k < 3; k++) {
      const [, cx, cy] = best, w = k ? r.width / 12 ** k : r.width / 2, ox = k ? cx : r.left + r.width / 2, oy = k ? cy : r.top + r.height / 2;
      best = [9, ox, oy];
      for (let a = -15; a <= 15; a++) for (let b = -15; b <= 15; b++) {
        const x = ox + (a * w) / 15, y = oy + (b * w) / 15, q = walleyeView.ray(i, (x - r.left) / r.width, (y - r.top) / r.height), m = at.map((v, j) => v - q.o[j]), t = m[0] * q.d[0] + m[1] * q.d[1] + m[2] * q.d[2], d = Math.hypot(...m.map((v, j) => v - t * q.d[j]));
        if (d < best[0]) best = [d, x, y];
      }
    }
    return best.slice(1);
  }, [i, at]);
  const cap = p => p.evaluate(() => document.querySelector('#cap0 p').textContent);

  const acts = {
    async stereonet() {
      const p = await open('laptop', 'view.html?state=' + Buffer.from(JSON.stringify({ s: 40, d: 35, n: 5 })).toString('base64url') + '#stereonet');
      check('stereonet: a copied link brings back strike, dip and step', /pencil/.test(await cap(p)) && (await p.evaluate(() => walleyeView.live().knobs.map(k => k.get()).join())) === '40,35');
      const pole = await p.evaluate(() => walleyeView.live().scene().points.find(q => q.label === 'pole').at);
      const [x, y] = await seat(p, 1, pole);
      await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 30, y + 5, { steps: 4 }); await p.mouse.up();
      await p.waitForTimeout(120);
      const v = await p.evaluate(() => walleyeView.live().knobs.map(k => k.get()));
      check('stereonet: the pencil can be dragged', v[0] !== 40 || v[1] !== 35, v.join());
      // the arc on the lid, against the formula in the books
      const off = await p.evaluate(async () => {
        const L = walleyeView.live(), D = Math.PI / 180; let worst = 0;
        for (const [s, d] of [[0, 30], [40, 35], [200, 70], [310, 5]]) {
          L.knobs[0].set(s); L.knobs[1].set(d);
          const arc = L.scene().lines.filter(l => l.color === 'accent' && l.width === 4.4)[0].pts, dd = (s + 90) * D;
          for (const q of arc) { // each point, taken back to a direction, lies in the plane
            const X = q[0], Y = -q[2], r2 = X * X + Y * Y, e = (2 * X) / (1 + r2), no = (2 * Y) / (1 + r2), down = (1 - r2) / (1 + r2);
            worst = Math.max(worst, Math.abs(e * Math.sin(dd) * Math.sin(d * D) + no * Math.cos(dd) * Math.sin(d * D) - down * Math.cos(d * D)));
          }
        }
        return worst;
      });
      check('stereonet: the arc is the plane, on an equal-angle net', off < 1e-6, off.toExponential(1));
      await p.context().close();
    },
    async 'ball-triangle'() {
      const p = await open('laptop', 'view.html#ball-triangle');
      const at = await p.evaluate(() => walleyeView.live().scene().points[2].at), was = await cap(p);
      const [x, y] = await seat(p, 0, at);
      await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 25, y - 50, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(120);
      check('triangle: a corner follows the pointer', (await cap(p)) !== was, await cap(p));
      await p.context().close();
    },
    async 'four-in-a-row'() {
      const p = await open('laptop', 'view.html#four-in-a-row');
      const peg = await p.evaluate(() => walleyeView.live().scene().lines[5].pts[1]), [x, y] = await seat(p, 0, peg);
      await p.mouse.move(x, y); await p.waitForTimeout(80); await p.mouse.click(x, y);
      await p.waitForFunction(() => walleyeView.live().save().log.length === 2, null, { timeout: 4000 }).catch(() => 0);
      const log = await p.evaluate(() => walleyeView.live().save().log);
      check('four in a row: a click drops a ball on that peg and the computer answers', log.length === 2 && log[0] === 5, log.join());
      const t = await open('phone', 'view.html#four-in-a-row'), [u, v] = await seat(t, 0, peg);
      await t.touchscreen.tap(u, v); await t.waitForTimeout(500);
      const one = await t.evaluate(() => walleyeView.live().save().log.length);
      await t.touchscreen.tap(u, v); await t.waitForTimeout(1200);
      check('four in a row: a finger taps twice, first to aim', one === 0 && (await t.evaluate(() => walleyeView.live().save().log.length)) === 2);
      const [lines, blocks] = await p.evaluate(async () => {
        const m = await import('/walleye/live/four.js'), B = new Array(64).fill(0);
        B[0] = B[1] = B[2] = 1;
        const c = m.choose(B, 2, 1); B[0] = B[1] = B[2] = 2; const w = m.choose(B, 2, 1);
        return [m.LINES.length, c === 3 && w === 3];
      });
      check('four in a row: 76 lines; the computer blocks and wins when it can', lines === 76 && blocks);
      await p.context().close(); await t.context().close();
    },
    async 'draw-in-space'() {
      const p = await open('laptop', 'view.html#draw-in-space'), b = await p.locator('.eye').first().boundingBox(), v0 = await p.evaluate(() => JSON.stringify(walleyeView.getView()));
      await p.mouse.move(b.x + b.width * 0.4, b.y + b.height * 0.4); await p.mouse.down(); await p.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.6, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(120);
      const s = await p.evaluate(() => walleyeView.live().save().s);
      check('drawing: a stroke is kept, and the shape does not turn', s.length === 1 && s[0].p.length > 5 && v0 === (await p.evaluate(() => JSON.stringify(walleyeView.getView()))), s[0]?.p.length + ' points');
      await p.context().close();
    },
    async 'cube-nets'() {
      const p = await open('laptop', 'view.html#cube-nets');
      const c = await p.evaluate(async () => (await import('/walleye/live/nets.js')).check());
      check('cube nets: 35 pieces, 11 of them cubes', c.join() === '35,11', c.join());
      await p.click('#cap1 [data-do="on"]');
      await p.waitForFunction(() => /^Piece 1 of 35\. (Yes|No)/.test(document.querySelector('#cap0 p').textContent), null, { timeout: 7000 }).catch(() => 0);
      check('cube nets: an answer folds the piece and gives the result', /Yes|No/.test(await cap(p)), await cap(p));
      await p.context().close();
    },
    async 'knotted-or-not'() {
      const p = await open('laptop', 'view.html#knotted-or-not');
      const r = await p.evaluate(async () => {
        const { puzzle } = await import('/walleye/live/knots.js'); let weak = 0, slow = 0;
        for (let i = 1; i <= 24; i++) { const t = performance.now(), q = puzzle(i); slow = Math.max(slow, performance.now() - t); if (q.d < 0.045 || q.n < 6) weak++; }
        return [weak, Math.round(slow)];
      });
      check('knots: the rope keeps clear of itself all the way, and looks tangled', r[0] <= 1, `${r[0]} of 24 weak, slowest ${r[1]} ms`);
      await p.context().close();
    },
    async 'plot-your-own'() {
      const p = await open('laptop', 'view.html#plot-your-own');
      await p.fill('#demo input', 'x^2 +'); await p.waitForTimeout(80);
      check('plot: a mistake is said in words, and the last plot stays', /stops too early/.test(await cap(p)));
      await p.fill('#demo input', '3x - y'); await p.waitForTimeout(80);
      const r = await p.evaluate(async () => {
        const { formula: f } = await import('/walleye/live/formula.js'), T = [['2x^2', 18], ['-x^2', -9], ['sin^2 x + cos^2 x', 1], ['2^3^2', 512], ['|x-5|/2', 1], ['xy', 12], ['x(y+1)', 15], ['max(x,y)', 4], ['e^0', 1], ['sqrt(x^2+y^2)', 5]];
        const wrong = T.filter(([s, w]) => Math.abs(f(s, ['x', 'y'])([3, 4]) - w) > 1e-9).map(t => t[0]);
        for (const s of ['constructor', 'alert(1)', 'x)', '(x', 'x $', '']) try { f(s, ['x', 'y']); wrong.push('accepts ' + s); } catch (e) { /* as it should */ }
        return wrong;
      });
      check('plot: formulas are read as in books, and nothing else is accepted', !r.length && /3x - y/.test(await cap(p)), r.join());
      await p.context().close();
    },
    async 'open-your-own'() {
      const p = await open('laptop', 'view.html#open-your-own'), tri = 'solid t\n' + [[0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 0, 0, 0, 1, 0, 0, 0, 1], [0, 0, 0, 0, 0, 1, 1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0]].map(v => `facet normal 0 0 0\nouter loop\nvertex ${v.slice(0, 3).join(' ')}\nvertex ${v.slice(3, 6).join(' ')}\nvertex ${v.slice(6).join(' ')}\nendloop\nendfacet`).join('\n') + '\nendsolid t';
      const png = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d').fillRect(10, 10, 20, 20); return c.toDataURL().split(',')[1]; }), 'base64');
      const files = [['corner.stl', tri], ['water.xyz', '3\nwater\nO 0 0 0\nH 0.96 0 0\nH -0.24 0.93 0'], ['walk.csv', 'x,y,z\n1,2,3\n2,3,4\n3,5,1'], ['corner.obj', 'v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3\nf 1 3 4\nf 1 4 2\nf 2 4 3'], ['scene.json', '{"version":1,"title":"One line","lines":[{"pts":[[0,0,0],[1,1,1]]}]}'], ['pair', png]];
      const got = [];
      for (const [name, body] of files) {
        await p.evaluate(() => walleyeView.go('open-your-own'));
        const f = name === 'pair' ? ['view_L.png', 'view_R.png'].map(n => ({ name: n, mimeType: 'image/png', buffer: body })) : { name, mimeType: 'text/plain', buffer: Buffer.from(body) };
        await p.setInputFiles('#demo input[type=file]', f);
        await p.waitForFunction(() => /Your files/.test(document.getElementById('about')?.textContent || document.body.textContent), null, { timeout: 5000 }).catch(() => got.push(name));
      }
      check('open your own: STL, XYZ, CSV, OBJ, a scene and a pair of pictures', !got.length, got.join());
      await p.evaluate(() => walleyeView.go('open-your-own'));
      await p.setInputFiles('#demo input[type=file]', { name: 'notes.docx', mimeType: 'text/plain', buffer: Buffer.from('x') });
      await p.waitForTimeout(150);
      check('open your own: a file it cannot read is refused in words', /cannot open/.test(await cap(p)), await cap(p));
      await p.context().close();
    },
    async 'spot-the-change'() {
      const p = await open('laptop', 'view.html#spot-the-change');
      const ok = await p.evaluate(async () => { // the only places where the two pages differ are near one star
        const L = walleyeView.live(), e = L.photo(), px = q => q.im.getContext('2d').getImageData(0, 0, q.w, q.h).data, a = px(e.L), b = px(e.R), w = e.L.w; let lo = [w, w], hi = [0, 0];
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 20) { const x = (i / 4) % w, y = Math.floor(i / 4 / w); lo = [Math.min(lo[0], x), Math.min(lo[1], y)]; hi = [Math.max(hi[0], x), Math.max(hi[1], y)]; }
        return { u: (lo[0] + hi[0]) / 2 / w, v: (lo[1] + hi[1]) / 2 / w, size: Math.max(hi[0] - lo[0], hi[1] - lo[1]) };
      });
      const b = await p.locator('.eye').first().boundingBox();
      await p.mouse.click(b.x + ok.u * b.width, b.y + ok.v * b.height); await p.waitForTimeout(120);
      check('spot the change: one star differs, and a click on it is right', ok.size > 0 && ok.size < 40 && /Found it/.test(await cap(p)), await cap(p));
      await p.context().close();
    },
    async 'three-shadows'() {
      const p = await open('laptop', 'view.html#three-shadows');
      const t = await p.evaluate(() => { const L = walleyeView.live(), o = {}; for (const w of ['GEB', 'RED', 'CAT']) { L.load({ t: w }); o[w] = L.line().split(/[:.]/)[0]; } return o; });
      check('three letters: RED fits exactly, CAT does not, and it says so', /^One solid/.test(t.RED) && /^These three spoil/.test(t.CAT), JSON.stringify(t));
      await p.context().close();
    },
    async 'soap-film'() {
      const p = await open('laptop', 'view.html#soap-film');
      const r = await p.evaluate(async () => {
        const m = await import('/walleye/live/soap.js'), L = walleyeView.live(), k = L.knobs[0], f = m.film(m.LAST), out = [];
        // area of the film as drawn, against the formula
        k.set(0.5); const M = L.scene().mesh[0], g = m.film(0.5); let A = 0;
        for (const q of M.faces) for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { const [a, b, c] = t.map(i => M.vertices[i]), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); A += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; }
        if (Math.abs(A / m.area(g) - 1) > 0.003) out.push('area ' + A + ' ' + m.area(g));
        if (Math.abs(2 * m.LAST - 1.32549) > 1e-4) out.push('last gap');
        if (m.meets(m.LAST, f) > 0.001 || m.meets(m.LAST - 0.01, m.film(m.LAST - 0.01)) < 1) out.push('right angle');
        k.set(m.LAST - 0.001); const a = /let go/.test(L.line()) && !/It let go/.test(L.line()); k.set(m.LAST + 0.001); const b = /It let go/.test(L.line()); k.set(0.4); const c = /It let go/.test(L.line()); k.set(0.06); const d = !/It let go/.test(L.line());
        if (!b || !c || !d) out.push('break and join ' + [a, b, c, d]);
        return out;
      });
      check('soap film: breaks at 1.3255 radii, there it meets the ball squarely, and it joins again only when pushed together', !r.length, r.join('; '));
      await p.context().close();
    },
    async 'push-the-balls'() {
      const p = await open('laptop', 'view.html#push-the-balls');
      const b = await p.locator('.eye').first().boundingBox();
      let worst = -1, n = 0;
      for (const [x, y, u, v] of [[0.63, 0.55, 0.45, 0.5], [0.42, 0.4, 0.7, 0.75], [0.3, 0.55, 0.6, 0.2], [0.5, 0.8, 0.5, 0.4]]) {
        const was = await p.evaluate(() => JSON.stringify(walleyeView.live().save()));
        await p.mouse.move(b.x + x * b.width, b.y + y * b.height); await p.mouse.down(); await p.mouse.move(b.x + u * b.width, b.y + v * b.height, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60);
        const [now, t] = await p.evaluate(async () => { const s = walleyeView.live().save(), m = await import('/walleye/live/twelve.js'); return [JSON.stringify(s), m.tightest(s.q)]; });
        if (now !== was) n++;
        worst = Math.max(worst, t);
      }
      check('twelve balls: they can be dragged, and never overlap', n >= 3 && worst < 0.5002, `${n} of 4 drags moved, cosine at most ${worst.toFixed(4)}`);
      const r = await p.evaluate(async () => { const m = await import('/walleye/live/twelve.js'), L = walleyeView.live(); L.step(-1); for (let i = 0; i < 4; i++) L.step(1); const q = L.save().q; return [m.hole(m.FCC).size, m.hole(m.ICO).size, m.hole(q).size, m.tightest(q)]; });
      check('twelve balls: the gaps are 41.4% in a pile of oranges and 25.8% spread evenly; pushing opens one without overlap', Math.abs(r[0] - (Math.SQRT2 - 1)) < 1e-9 && Math.abs(r[1] - 0.2584) < 1e-3 && r[2] > 0.41 && r[2] < 0.49 && r[3] < 0.5002, r.map(v => v.toFixed(4)).join());
      await p.context().close();
    },
    async 'push-the-balls, held and tied'() {
      const p = await open('laptop', 'view.html#push-the-balls');
      const b = await p.locator('.eye').first().boundingBox(), tap = (x, y) => p.mouse.click(b.x + x * b.width, b.y + y * b.height), save = () => p.evaluate(() => walleyeView.live().save());
      await tap(0.4, 0.42); await p.waitForTimeout(80);
      const a1 = await save();
      await tap(0.4, 0.42); await tap(0.68, 0.55); await tap(0.68, 0.55); await p.waitForTimeout(80);
      const a2 = await save(), words = await p.locator('.cap p').first().textContent().catch(() => '');
      check('twelve balls: one tap holds a ball, two tie it', a1.hold?.join() === '0' && a2.tie?.join() === '0,8' && !a2.hold, JSON.stringify([a1.hold, a2.tie, words]));
      const shown = () => p.evaluate(() => [[...document.querySelectorAll('#slide0 .row')].map(r => +!r.hidden).join(''), Math.round(document.querySelector('.eye').getBoundingClientRect().top)].join());
      const tied = await shown(); await p.keyboard.press('.'); await p.waitForTimeout(80);
      const byKey = await p.evaluate(() => [walleyeView.live().knobs[1].get(), walleyeView.live().save().move ?? null].join());
      await p.locator('[data-do="back"]').first().click(); await p.waitForTimeout(80);
      const loose = await shown();
      check('twelve balls: one slider at a time, the pictures stay put, and the keys move the one that shows', tied.startsWith('01,') && loose.startsWith('10,') && tied.slice(2) === loose.slice(2) && byKey === '9,', [tied, loose, byKey].join(' '));
      const r = await p.evaluate(async () => {
        const m = await import('/walleye/live/twelve.js'), k = await import('/walleye/live/kit.js'), L = walleyeView.live(), ang = (u, v) => Math.acos(Math.min(1, k.dot(u, v))) / k.DEG, out = {};
        const from = o => { L.load({ q: m.ICO, hold: [], tie: [], ...o }); }, all = [];
        // two tied balls go half way round, so each ends where the other was
        from({ tie: [0, 8] }); L.knobs[1].set(1); const s = L.save().q; L.knobs[1].set(180); let e = L.save().q; all.push(m.tightest(e));
        out.turn = [L.knobs[1].get(), ang(k.unit(e[0]), k.unit(k.add(k.mul(m.ICO[8], 1), [0, 0, 0]))), ang(k.unit(e[8]), m.ICO[0]), ang(k.unit(s[0]), k.unit(s[8]))];
        // one held, its neighbors go round it, and the held one has not moved
        from({ hold: [0] }); L.knobs[1].set(72); e = L.save().q; all.push(m.tightest(e)); out.round = [L.knobs[1].get(), ang(k.unit(e[0]), m.ICO[0])];
        // dragging a tied ball takes the group along unchanged, and held balls stay through it
        from({ tie: [0, 8], hold: [3] }); const eye = [0.3, 0.2, 40], ray = q => { const d = k.unit(k.sub(k.mul(q, 2.5), eye)); return { o: eye, d }; };
        out.grab = L.grab(ray(m.ICO[0])); const g = k.unit([-0.5, 0.2, 0.85]); for (let i = 0; i < 12; i++) L.drag(ray(g)); L.drop(true); e = L.save().q; all.push(m.tightest(e));
        out.drag = [ang(k.unit(e[0]), m.ICO[0]), Math.abs(ang(k.unit(e[0]), k.unit(e[8])) - ang(m.ICO[0], m.ICO[8])), ang(k.unit(e[3]), m.ICO[3])];
        // pushing another ball into a tied pair moves it as one
        let q = m.ICO.slice(); q[1] = k.unit(k.add(m.ICO[1], m.ICO[0], 0.12)); const w = m.settle(q, 1, 0.5, 2000, null, 1, [0, 8]); out.pushed = [Math.abs(ang(w[0], w[8]) - ang(m.ICO[0], m.ICO[8])), ang(w[0], m.ICO[0]), m.tightest(w)];
        out.tight = Math.max(...all);
        return out;
      });
      check('twelve balls: a tied pair turns half way round and has changed places', Math.abs(r.turn[0] - 180) < 1e-6 && r.turn[1] < 3 && r.turn[2] < 3, r.turn.map(v => v.toFixed(2)).join());
      check('twelve balls: five neighbors go round a held ball, which stays', Math.abs(r.round[0] - 72) < 1e-6 && r.round[1] < 0.01, r.round.join());
      check('twelve balls: a tied group keeps its shape when it is dragged or pushed, and held balls stay', r.grab && r.drag[0] > 5 && r.drag[1] < 0.02 && r.drag[2] < 0.01 && r.pushed[0] < 1e-3 && r.pushed[1] > 0.5 && r.pushed[2] < 0.5002 && r.tight < 0.5002, JSON.stringify(r));
      await p.context().close();
    },
    async 'push-the-balls, moves'() {
      const p = await open('laptop', 'view.html#push-the-balls');
      const r = await p.evaluate(async () => {
        const m = await import('/walleye/live/twelve.js'), { MOVES, moveAt } = await import('/walleye/live/moves.js'), { dot } = await import('/walleye/live/kit.js');
        const near = q => q.map(v => { let b = -2, k; m.ICO.forEach((s, i) => { const d = dot(s, v); if (d > b) { b = d; k = i; } }); return [k, b]; }), close = q => q.map((v, i) => q.map((_, j) => j).filter(j => j !== i && dot(v, q[j]) > 0.3)), A = close(m.ICO);
        return MOVES.map(v => { let worst = -1, step = 1, was = m.ICO; for (let i = 0; i <= 800; i++) { const { q } = moveAt(v, i / 800); worst = Math.max(worst, m.tightest(q)); q.forEach((x, k) => (step = Math.min(step, dot(x, was[k])))); was = q; } const e = near(was), B = close(was), half = moveAt(v, 0.5).q;
          return { id: v.id, worst, step, to: e.map(x => x[0] + 1).join(), off: Math.min(...e.map(x => x[1])), lost: A.map((l, i) => l.filter(j => !B[i].includes(j)).length).join(''), five: B.every(l => l.length === 5), touch: half.map((x, i) => half.filter((y, j) => j !== i && dot(x, y) > 0.4999).length).join(''), long: [...v.says, v.end].filter(t => t.length > 90) }; });
      });
      const by = Object.fromEntries(r.map(v => [v.id, v]));
      check('twelve balls: no two overlap in any move, and none jumps', r.every(v => v.worst < 0.5001 && v.step > Math.cos(0.03) && v.five && !v.long.length), JSON.stringify(r.map(v => [v.id, v.worst, v.step, v.long])));
      check('twelve balls: after the swap only gold and teal (balls 1 and 9) have changed places', by.swap.to === '9,2,3,4,5,6,7,8,1,10,11,12' && by.swap.off > 1 - 1e-6, by.swap.to);
      check('twelve balls: passing a neighbor moves six others on by one', by.past.to === '9,7,3,4,6,10,11,8,1,2,5,12', by.past.to);
      const wrong = await p.evaluate(async to => { const { MOVES } = await import('/walleye/live/moves.js'); return MOVES.filter(m => m.paint && !m.rings && to[m.id].split(',').some((x, i) => (+x !== i + 1) !== !!m.paint[i] && !(m.id === 'twist' && i === 0))).map(m => m.id); }, Object.fromEntries(r.map(v => [v.id, v.to])));
      check('twelve balls: the colored balls are the ones that move', !wrong.length, wrong.join());
      check('twelve balls: the twist moves the five round 1, and the squash goes through the pile of oranges', by.twist.to === '1,9,3,4,6,10,7,8,5,2,11,12' && by.squash.touch === '444444444444' && by.squash.lost === '111111111111', by.twist.to + ' ' + by.squash.lost);
      const told = await p.evaluate(async () => {
        const { MOVES } = await import('/walleye/live/moves.js'), { len, sub, unit } = await import('/walleye/live/kit.js'), L = walleyeView.live(), m = MOVES.find(v => v.rings), look = i => m.paint[i] + m.belt.includes(i);
        const mean = l => l.reduce((a, b) => a.map((x, j) => x + b[j] / l.length), [0, 0, 0]);
        L.load({ move: 'swap', t: 0.5 }); const early = L.scene().lines.filter(l => l.tube).length;
        L.load({ move: 'swap', t: 1 }); const s = L.scene(), balls = s.points.slice(1, 13), rings = s.lines.filter(l => l.tube);
        const off = rings.map((r, i) => { const c = unit(mean(r.pts)), b = balls.reduce((a, q) => (len(sub(unit(q.at), c)) < len(sub(unit(a.at), c)) ? q : a)); return b.color === r.color ? '' : i + 1; }).filter(Boolean).join();
        L.load({ move: 'past', t: 0 }); L.step(-1); L.step(-1);
        return [new Set([...Array(12).keys()].map(look)).size, early, rings.length, off, s.mesh.length].join(' ');
      });
      check('twelve balls: in the swap all twelve look different, and at the end only two sit in a ring of another color', told === '12 0 12 1,9 5', told);
      // the slider under the pictures plays a move, "Stop" leaves the balls where they are
      await p.locator('.slide [data-do="play"]').first().click(); await p.waitForTimeout(700);
      const mid = await p.evaluate(() => walleyeView.live().save()); await p.locator('[data-do="back"]').first().click(); await p.waitForTimeout(120);
      const end = await p.evaluate(() => walleyeView.live().save());
      check('twelve balls: a move plays from under the pictures and can be stopped half way', mid.move === 'past' && mid.t > 0 && mid.t < 1 && !end.move && end.q.some((v, i) => v.some((x, k) => Math.abs(x - mid.q[i][k]) < 0.2)), JSON.stringify([mid.move, mid.t, end.move]));
      await p.context().close();
    },
    async 'tetrahedra-gap'() {
      const p = await open('laptop', 'view.html#tetrahedra-gap');
      const r = await p.evaluate(async () => {
        const m = await import('/walleye/live/tetra.js'), { dot, cross, sub, len } = await import('/walleye/live/kit.js'), O = [0, 0, 0], N = [0, 1, 0], S = [0, -1, 0], d = (a, b) => len(sub(a, b));
        const edges = [...m.TWENTY, ...m.FIVE].flatMap(t => [d(t[0], t[1]), d(t[1], t[2]), d(t[0], t[2]), ...t.map(v => d(v, O))]);
        // two tetrahedra with a common corner are apart when some plane through it has one on either side
        const apart = (a, b) => [...a, ...b].some((_, i, all) => all.some((__, j) => { if (j <= i) return false; const n = cross(all[i], all[j]); if (len(n) < 1e-9) return false; const u = a.map(v => dot(n, v)), w = b.map(v => dot(n, v)); return (Math.min(...u) >= -1e-9 && Math.max(...w) <= 1e-9) || (Math.max(...u) <= 1e-9 && Math.min(...w) >= -1e-9); }));
        let clash = 0; for (const l of [m.TWENTY, m.FIVE]) l.forEach((a, i) => l.slice(0, i).forEach(b => { if (!apart(a, b)) clash++; }));
        const ring = Math.max(...[0, 1, 2, 3, 4].flatMap(k => [d(m.upper(k), N), d(m.lower(k, 17), S), len(m.upper(k)), len(m.lower(k, 17))].map(v => Math.abs(v - 1))));
        const red = [], blue = []; for (let t = 0; t <= 36; t++) { const [a, b] = m.reds(t); red.push(a); blue.push(b); }
        const L = walleyeView.live(), long = []; for (let n = 0; n < L.count()[1]; n++) { L.load({ n }); const t = L.line(); if (t.length > 90) long.push(t); }
        return { edges: Math.max(...edges.map(v => Math.abs(v - 1))), n: m.TWENTY.length, clash, ring, start: [red[0], blue[0]], end: [red[36], blue[36]], mono: red.every((v, i) => !i || v < red[i - 1]) && blue.every((v, i) => !i || v > blue[i - 1]), side: d(m.upper(0), m.upper(1)), long };
      });
      check('tetrahedra: twenty regular ones, none overlapping, and five round an edge', r.n === 20 && r.edges < 1e-9 && r.clash === 0, JSON.stringify([r.n, r.edges, r.clash]));
      check('tetrahedra: both rings keep touching, red goes from 1.134 to 1 and blue from 1.134 to 1.427, all the way in one direction', r.ring < 1e-9 && r.mono && Math.abs(r.start[0] - Math.sqrt(1 + 1.5 * (1 - Math.cos(Math.PI / 5)))) < 1e-9 && Math.abs(r.start[0] - r.start[1]) < 1e-9 && Math.abs(r.end[0] - 1) < 1e-9 && Math.abs(r.end[1] ** 2 - 1 - r.side ** 2) < 1e-9 && Math.abs(r.side - 1.018) < 5e-4, JSON.stringify(r));
      check('tetrahedra: every caption is short enough', !r.long.length, r.long.join(' | '));
      await p.evaluate(() => walleyeView.live().load({ n: 0 }));
      for (let i = 0; i < 7; i++) { await p.locator('[data-do="on"]').first().click(); await p.waitForTimeout(60); }
      check('tetrahedra: the arrow reaches the last step', (await p.evaluate(() => walleyeView.live().save().n)) === 7);
      await p.context().close();
    },
    async 'equal-slices'() {
      const p = await open('laptop', 'view.html#equal-slices');
      const r = await p.evaluate(async () => { const m = await import('/walleye/live/slices.js'); let off = 0; for (const q of m.PAIRS) for (let k = 1; k < 50; k++) { const y = q.lo + ((q.hi - q.lo) * k) / 50; off = Math.max(off, Math.abs(m.at(q, 'a', y).area - m.at(q, 'b', y).area)); } const v = m.volume(m.PAIRS[2], 'a'), w = m.volume(m.PAIRS[0], 'a'); return [off, v, w]; });
      check('equal slices: every pair agrees at every height, with the volumes in the books', r[0] < 1e-9 && Math.abs(r[1] - 16 / 3) < 1e-4 && Math.abs(r[2] - (2 * Math.PI) / 3) < 0.005, r.join());
      await p.context().close();
    },
    async hillside() {
      const p = await open('laptop', 'view.html#hillside');
      const r = await p.evaluate(async () => {
        const m = await import('/walleye/live/hill.js'), out = [], e = 1e-5;
        for (const [x, z] of [[0.3, 0.1], [-0.5, 0.2], [0.8, -0.6]]) { const g = m.slope(x, z); if (Math.abs((m.up(x + e, z) - m.up(x - e, z)) / 2 / e - g[0]) > 1e-6 || Math.abs((m.up(x, z + e) - m.up(x, z - e)) / 2 / e - g[1]) > 1e-6) out.push('slope'); }
        const L = walleyeView.live();
        L.load({ x: m.TOP[0], z: m.TOP[1], a: 0 }); if (!/very top/.test(L.line())) out.push(L.line());
        L.load({ x: m.PASS[0], z: m.PASS[1], a: 0 }); if (!/pass/.test(L.line())) out.push(L.line());
        return out;
      });
      check('hillside: the slopes are right, the top is a top and the pass a pass', !r.length, r.join());
      const b = await p.locator('.eye').first().boundingBox();
      await p.mouse.click(b.x + b.width * 0.35, b.y + b.height * 0.6); await p.waitForTimeout(100);
      const s = await p.evaluate(() => walleyeView.live().save());
      check('hillside: a click on the ground takes you there', s.x < 0 && s.z > 0, JSON.stringify(s));
      await p.context().close();
    },
    async 'crystal-planes'() {
      const p = await open('laptop', 'view.html#crystal-planes');
      const r = await p.evaluate(async () => { const m = await import('/walleye/live/crystal.js'), c = (k, q) => m.layers(k, q).crowd; const L = walleyeView.live(); L.load({ p: [2, 1, 0], kind: 'simple', t: 1 }); const a = L.line(); L.load({ p: [1, -1, 0], kind: 'simple', t: 1 }); return [c('face-centered', [1, 1, 1]) - 4 / Math.sqrt(3), c('body-centered', [1, 1, 0]) - Math.SQRT2, c('simple', [1, 1, 1]) - 1 / Math.sqrt(3), c('face-centered', [1, 0, 0]) - 2, a, L.line()]; });
      check('crystal planes: crowding as in the books, and the cuts read right', r.slice(0, 4).every(v => Math.abs(v) < 1e-9) && /x at 1\/2 and y at 1, and misses/.test(r[4]) && /x at 1 and y at \u22121/.test(r[5]), r.slice(4).join(' | '));
      await p.context().close();
    },
    async 'moon-phases'() {
      const p = await open('laptop', 'view.html#moon-phases');
      const r = await p.evaluate(async () => { const m = await import('/walleye/live/moon.js'), L = walleyeView.live(), side = t => { L.load({ t }); const M = L.scene().mesh.filter(q => q.color === '#e3c56a'), b = M[M.length - 1].vertices; return b.reduce((s, v) => s + v[0], 0) / b.length; }; return [m.phase(0.25), m.phase(0.5), m.phase(0.75), m.lit(0.5), m.lit(0.25), side(0.25) > 0.1, side(0.75) < -0.1, m.high(0.5), m.high(0.25)].join(); });
      check('Moon: the light grows from the right and fades from the right; the full moon is high at midnight', r === 'First quarter,Full moon,Last quarter,1,0.5,true,true,midnight,6 in the evening' || /^First quarter,Full moon,Last quarter,1,0\.(5|49999)\d*,true,true,midnight,6 in the evening$/.test(r), r);
      await p.context().close();
    },
    async 'butterfly-swarm'() {
      const p = await open('laptop', 'view.html#butterfly-swarm');
      const r = await p.evaluate(async () => { const m = await import('/walleye/live/swarm.js'); return m.FIRST.map((_, k) => m.swarm(k)).map((s, k) => [s.lost, s.wide[0] / m.FIRST[k]]); });
      check('two hundred twins: the closer they start, the longer they stay together', r.every((v, k) => v[0] > 0 && v[1] <= 1 && (!k || v[0] >= r[k - 1][0])), r.map(v => v[0].toFixed(1)).join());
      await p.context().close();
    },
    async 'passing-through'() {
      const p = await open('laptop', 'view.html#passing-through');
      const r = await p.evaluate(async () => {
        const m = await import('/walleye/live/visitor.js'), L = walleyeView.live(), n = ['five', 'eight', 'sixteen', 'twentyfour', 'six'].map(k => m.solid(k).cells.length), open = [];
        const shape = o => { L.load(o); return L.scene().lines.map(l => l.pts); };
        for (let k = 0; k < 5; k++) for (const [, how] of m.HEADS) for (const t of [0.13, 0.37, 0.61, 0.88]) { // each edge of the slice belongs to two of its sides
          const seen = {}, key = q => q.map(v => Math.round(v * 1e5) + 0).join(); for (const f of shape({ k, how, t })) f.forEach((a, i) => { const s = [key(a), key(f[(i + 1) % f.length])].sort().join('|'); seen[s] = (seen[s] || 0) + 1; });
          if (Object.values(seen).some(v => v !== 2)) open.push([k, how, t].join());
        }
        const mid = shape({ k: 1, how: 'corner', t: 0.5 }), side = shape({ k: 1, how: 'cell', t: 0.3 });
        return [n.join(), open.join(' '), mid.length, side.length + ':' + side[0].length];
      });
      check('4D visitor: 5, 8, 16, 24 and 600 cells, every slice closed, a cube when the tesseract comes cell first', r[0] === '5,8,16,24,600' && !r[1] && r[2] === 8 && r[3] === '6:4', r.join(' | '));
      await p.context().close();
    },
    async 'linked-rings'() {
      const p = await open('laptop', 'view.html?state=' + Buffer.from('{"n":7}').toString('base64url') + '#linked-rings');
      const r = await p.evaluate(async () => { // against the linking number of Gauss, added up along both rings
        const m = await import('/walleye/live/linked.js'), { frame, add, sub, cross, dot, len } = await import('/walleye/live/kit.js'), T = 2 * Math.PI, N = 90; let wrong = 0, tight = 9;
        const ring = r => { const [u, v] = frame(r.n); return Array.from({ length: N }, (_, i) => { const t = (T * i) / N; return [add(add(r.c, u, r.r * Math.cos(t)), v, r.r * Math.sin(t)), add(u.map(x => -x * r.r * Math.sin(t)), v, r.r * Math.cos(t))]; }); };
        for (let s = 1; s <= 14; s++) { const q = m.puzzle(s), R = q.rings.map(ring); tight = Math.min(tight, q.d); for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) { let g = 0; for (const [a, da] of R[i]) for (const [b, db] of R[j]) { const d = sub(a, b); g += dot(d, cross(da, db)) / len(d) ** 3; } g = Math.abs((g * (T / N) ** 2) / (4 * Math.PI)); const is = q.pair.join() === [j, i].join(); if (Math.abs(g - (is ? 1 : 0)) > 0.25) wrong++; } }
        return [wrong, tight];
      });
      check('linked rings: just one pair is linked, by the linking number', r[0] === 0 && r[1] > 0.041, `${r[0]} wrong, nearest ${r[1].toFixed(3)}`);
      for (const k of [0, 1]) { // tap a place on each ring that no other ring is near
        const at = await p.evaluate(async k => { const { puzzle } = await import('/walleye/live/linked.js'), q = puzzle(7), L = walleyeView.live().scene().lines, me = q.pair[k], v = walleyeView.ray(0, 0.5, 0.5).back; let best = [0]; L[me].pts.forEach(a => { let d = 9; L.forEach((l, i) => { if (i !== me) l.pts.forEach(b => { const w = b.map((x, j) => x - a[j]), t = w[0] * v[0] + w[1] * v[1] + w[2] * v[2]; d = Math.min(d, Math.hypot(...w.map((x, j) => x - t * v[j]))); }); }); if (d > best[0]) best = [d, a]; }); return best[1]; }, k);
        await p.mouse.click(...(await seat(p, 0, at))); await p.waitForTimeout(80);
      }
      check('linked rings: tapping the two is right', /^Right/.test(await cap(p)), await cap(p));
      await p.context().close();
    },
    async 'glass-maze'() {
      const p = await open('laptop', 'view.html?state=' + Buffer.from('{"s":4,"n":3,"p":[0]}').toString('base64url') + '#glass-maze');
      const r = await p.evaluate(async () => { const m = await import('/walleye/live/maze.js'); let bad = 0; for (const n of [3, 4, 5]) for (let s = 1; s < 9; s++) { const z = m.maze(s, n), seen = new Set([0]), q = [0]; while (q.length) for (const b of z.to[q.pop()]) if (!seen.has(b)) { seen.add(b); q.push(b); } if (seen.size !== n ** 3 || z.to.reduce((a, l) => a + l.length, 0) !== 2 * (n ** 3 - 1)) bad++; } return [bad, m.way(m.maze(4, 3), 0, 26)]; });
      check('maze: every room can be reached, by one way only', r[0] === 0, r[0]);
      const spot = i => [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9)].map((v, k) => ((k === 2 ? -1 : 1) * (v - 1)) / 2);
      for (const i of r[1].slice(1)) { await p.mouse.click(...(await seat(p, 0, spot(i)))); await p.waitForTimeout(30); }
      check('maze: taps along the way lead out', /^Out, in/.test(await cap(p)), await cap(p));
      await p.context().close();
    },
    async 'line-up-photos'() {
      const p = await open('laptop', 'view.html#line-up-photos');
      await p.click('#cap0 [data-do="on"]');
      await p.waitForFunction(() => /^Lined up/.test(document.querySelector('#cap0 p').textContent), null, { timeout: 8000 }).catch(() => 0);
      const r = (await cap(p)).match(/turned ([\d.]+)\u00b0, sized by ([\d.]+)%, moved ([\d.]+)%/) || [];
      check('two photos: the crooked example is put level', Math.abs(r[1] - 2.6) < 0.15 && Math.abs(r[2] - 2.9) < 0.3 && r[3] > 1.5, await cap(p));
      const q = await p.evaluate(async () => { const m = await import('/walleye/live/lineup.js'), e = walleyeView.live().photo(), cut = s => { const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; c.getContext('2d').drawImage(s.im, -s.x, -s.y); return { im: c, w: s.w, h: s.h }; }, f = m.lineUp(cut(e.L), cut(e.R)); const d = cut(e.R).im.getContext('2d').getImageData(0, 0, e.R.w, e.R.h).data; let black = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) black++; return [f.turn, f.size - 1, f.ty, black]; });
      check('two photos: matched again, nothing is left to put right, and no empty edge shows', Math.abs(q[0]) < 0.15 && Math.abs(q[1]) < 0.002 && Math.abs(q[2]) < 0.001 && q[3] === 0, q.map(v => +v.toFixed(5)).join());
      for (const [t, end] of [['parallel eyes', 'parallel'], ['crossed eyes', 'crossed'], ['red-cyan', 'red-cyan']]) {
        const [d] = await Promise.all([p.waitForEvent('download'), p.click(`#demo button:has-text("${t}")`)]);
        check('two photos: saved for ' + t, d.suggestedFilename() === `stereo-${end}.jpg` && fs.statSync(await d.path()).size > 20000, d.suggestedFilename());
      }
      const pic = s => ({ name: s, mimeType: 'image/jpeg', buffer: fs.readFileSync(path.join(DOCS, 'items', s)) });
      await p.setInputFiles('#demo input[type=file]', [pic('test-ball-L.jpg'), pic('test-ball-R.jpg')]);
      await p.waitForFunction(() => /turned 0\.0/.test(document.querySelector('#cap0 p').textContent), null, { timeout: 8000 }).catch(() => 0);
      check('two photos: two files of your own are lined up at once', /turned 0\.0/.test(await cap(p)), await cap(p));
      await p.setInputFiles('#demo input[type=file]', [pic('test-ball-L.jpg'), pic('lineup-R.jpg')]);
      await p.waitForFunction(() => /could not match/.test(document.querySelector('#cap0 p').textContent), null, { timeout: 8000 }).catch(() => 0);
      check('two photos: two that do not belong together are refused', /could not match/.test(await cap(p)), await cap(p));
      await p.context().close();
    },
    async magic() {
      const p = await open('laptop', 'magic/');
      await p.waitForFunction(() => window.walleyeMagic?.last());
      const low = await p.evaluate(() => {
        const m = walleyeMagic; let low = 1;
        for (const cross of [false, true]) for (const w of ['word', 'Heart', 'Star', 'Ring', 'Stairs']) {
          m.state.what = w; m.state.cross = cross; m.draw();
          const L = m.last(), d = document.getElementById('pic').getContext('2d').getImageData(0, 0, L.W, L.H).data; let ok = 0, n = 0;
          for (let y = 5; y < L.H; y += 9) for (let x = L.P; x < L.W - L.P; x += 5) { const s = m.apart(L.map[y * L.W + x], L.P, L.o), a = 4 * (y * L.W + x - (s >> 1)), b = a + 4 * s; n++; if (Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) < 6) ok++; }
          low = Math.min(low, ok / n);
        }
        return low;
      });
      check('hidden pictures: equal dots stand as far apart as the depth asks', low > 0.97, (100 * low).toFixed(1) + '%');
      const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
      check('hidden pictures: the picture can be saved', d.suggestedFilename() === 'hidden-picture.png');
      const q = await open('phone', 'magic/');
      check('hidden pictures: fits a phone', await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.context().close(); await q.context().close();
    },
  };
  const jobs = [() => all('laptop'), () => all('phone'), () => all('sideways'), ...Object.entries(acts).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => () => f().catch(e => check(k, false, e.message.split('\n')[0])))];
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()(); }));
  check('no errors in the console', !errors.length, [...new Set(errors)].slice(0, 3).join(' | '));
  console.log(`\n${n - bad} of ${n} checks passed.`);
  await browser.close(); server.close(); process.exit(bad ? 1 : 0);
})();
