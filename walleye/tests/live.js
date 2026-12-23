#!/usr/bin/env node
/* Checks the demos and tools (kind "live") and the hidden-picture maker in Chromium.   node docs/tests/live.js [id ...]
 *  - each one opens, and every slider end, step, button of the panel and a link copied from it works, without an error;
 *  - captions and sliders are the same in both pictures, fit, and stay clear of the pictures, on a laptop, a phone and a phone held sideways;
 *  - dragging a corner, tapping a peg, drawing a line and answering a question do what they should;
 *  - what the demos claim is true: 35 pieces and 11 cubes, 76 lines, one solid for three letters, equal dots at the right distance apart.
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
