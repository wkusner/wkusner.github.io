#!/usr/bin/env node
/* Checks the viewer (view.html) and the library page in Chromium.   node docs/tests/view.js
 *  - every item of catalog.json opens, draws two different pictures, and has a thumbnail;
 *  - the pair does not move when the mode, the view or the zoom changes, and parallel centres stay within the eyes;
 *  - drag, wheel, pinch, keys, slider, search, copied links and old addresses work;
 *  - the controls open where you click, at the same place in both pictures and in front of the shape, and the pair stays put;
 *  - what set-up saves reaches the viewer;
 *  - no sideways scroll and no cut-off names at phone, sideways and laptop sizes; no errors.
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const DOCS = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (/^\/(ga\.js|favicon)/.test(p)) { r.writeHead(200); return r.end(); }        // files of the site around Walleye
  p = path.join(DOCS, p.replace(/^\/walleye/, ''));
  if (p.startsWith(DOCS) && fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!p.startsWith(DOCS) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(r);
});
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (info !== '' ? '  (' + info + ')' : '')); };
const SIZES = { laptop: { viewport: { width: 1366, height: 850 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, narrow: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }, sideways: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/walleye/`;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (size, url, saved = { mode: 'parallel' }) => {
    const ctx = await browser.newContext(SIZES[size]);
    if (saved) await ctx.addInitScript(s => { if (!localStorage.getItem('walleye-settings')) localStorage.setItem('walleye-settings', s); }, JSON.stringify(saved));
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(url + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(url + ': ' + m.text()); });
    await page.goto(base + url);
    if (/view\.html|^#|^\?/.test(url)) await page.waitForFunction(() => window.walleyeView).then(() => page.evaluate(() => walleyeView.ready));
    return page;
  };
  const eyes = p => p.evaluate(() => ['eye0', 'eye1'].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
  const view = p => p.evaluate(() => walleyeView.getView());

  const everyItem = async () => {
    const items = JSON.parse(fs.readFileSync(path.join(DOCS, 'catalog.json'), 'utf8')).items, fail = []; let k = 0;
    await Promise.all([0, 1].map(async () => {
      const p = await open('laptop', 'view.html');
      while (k < items.length) {
        const it = items[k++];
        const r = await p.evaluate(async id => {
          if (!(await walleyeView.go(id))) return 'did not open';
          const N = walleyeView.live()?.photo ? 480 : 80, px = eye => { const c = walleyeView.snapshot({ width: N, height: N, eye }); return c.getContext('2d').getImageData(0, 0, N, N).data; }; // a demo with two pages may differ in one star
          const a = px('left'), b = px('right'); let ink = 0, diff = 0;
          for (let i = 0; i < a.length; i += 4) { if (a[i] < 225) ink++; if (Math.abs(a[i] - b[i]) > 12) diff++; }
          return ink < 40 ? 'nearly empty' : diff < 10 ? 'both eyes the same' : '';
        }, it.id);
        if (r) fail.push(it.id + ': ' + r);
        if (!it.thumb || !fs.existsSync(path.join(DOCS, it.thumb))) fail.push(it.id + ': no thumbnail');
      }
    }));
    check(`all ${items.length} items open, in two different pictures, with thumbnails`, !fail.length, fail.join('; '));
  };

  const laptop = async () => {
    const p = await open('laptop', 'view.html#catenoid-to-helicoid'), e0 = await eyes(p);
    const c = await p.evaluate(() => [Walleye.settings.eyeMm, Walleye.settings.pxPerMm]);
    check('parallel centres stay within the eyes', e0[1][0] - e0[0][0] <= c[0] * c[1] + 1, `${e0[1][0] - e0[0][0]} px, eyes ${(c[0] * c[1]).toFixed(0)} px`);
    const v0 = await view(p), x = e0[0][0] + e0[0][2] / 2, y = e0[0][1] + e0[0][3] / 2;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 60, y + 20, { steps: 5 }); await p.mouse.up();
    const v1 = await view(p); check('dragging turns it', v1.yaw !== v0.yaw && v1.pitch !== v0.pitch);
    await p.mouse.wheel(0, -300); await p.waitForTimeout(100);
    check('the wheel zooms and stays on the item', (await view(p)).zoom > v0.zoom && (await p.evaluate(() => walleyeView.item().id)) === 'catenoid-to-helicoid');
    check('the pair has not moved', JSON.stringify(await eyes(p)) === JSON.stringify(e0));
    await p.keyboard.press('c'); await p.waitForTimeout(900);
    const v2 = await view(p); check('C goes back to the start', Math.abs(v2.yaw - v0.yaw) < 0.1 && Math.abs(v2.zoom - v0.zoom) < 0.01);
    await p.focus('#stage'); await p.keyboard.press('.'); await p.keyboard.press('.');
    check('the . key moves the slider', (await view(p)).at !== v0.at, `${v0.at} to ${(await view(p)).at}`);
    for (const m of ['cross', 'anaglyph', 'wiggle', 'mono', 'parallel']) await p.evaluate(m => walleyeView.setMode(m), m);
    check('parallel again after every mode, in the same place', JSON.stringify(await eyes(p)) === JSON.stringify(e0));
    await p.keyboard.press('n'); await p.waitForTimeout(300); const next = await p.evaluate(() => walleyeView.item().id);
    await p.keyboard.press('g'); await p.keyboard.type('costa'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    check('N steps on, and the list in the pictures finds by typing', next !== 'catenoid-to-helicoid' && (await p.evaluate(() => walleyeView.item().id)) === 'costa', next);
  };

  // the ring in each picture: middle of it from the picture's middle, whether it is all inside, how many buttons
  const rings = p => p.evaluate(() => [0, 1].map(i => {
    const e = document.getElementById('eye' + i).getBoundingClientRect(), g = document.querySelector('#over' + i + ' .ring');
    if (g.hidden) return null;
    const b = [...g.querySelectorAll('button')].map(x => x.getBoundingClientRect()), c = b[0];
    return { x: c.x + c.width / 2 - e.x, y: c.y + c.height / 2 - e.y, in: b.every(q => q.left >= e.left && q.right <= e.right && q.top >= e.top && q.bottom <= e.bottom), n: b.length };
  }));
  const controls = async () => {
    for (const mode of ['parallel', 'cross']) {
      const p = await open('laptop', 'view.html#catenoid-to-helicoid', { mode }), e = await eyes(p), at = (i, x, y) => [e[i][0] + e[i][2] * x, e[i][1] + e[i][3] * y];
      await p.mouse.click(...at(0, 0.5, 0.45)); await p.waitForTimeout(200);
      let r = await rings(p); const near = (r[0].x - r[1].x) * (mode === 'cross' ? -1 : 1);
      check(`${mode}: a click opens the controls there, in both pictures, in front of the shape`, r[0].in && r[1].in && r[0].n === 7 && r[1].n === 7 && r[0].y === r[1].y && Math.abs(r[0].y - e[0][3] * 0.45) < 3 && near > 0 && near <= 0.08 * e[0][2] + 2, `${near} px nearer`);
      await p.mouse.move(...at(0, 0.5, 0.45)); await p.waitForTimeout(300); await p.click('#over1 .ring [data-do="glass"]');
      check(`${mode}: a button in the second picture works, and the ring closes`, (await p.getAttribute('.tools [data-do="glass"]', 'aria-pressed')) === 'true' && !(await rings(p))[0]);
      await p.evaluate(() => walleyeView.setView({ yaw: 77, zoom: 2 })); await p.waitForTimeout(400);
      await p.mouse.dblclick(...at(1, 0.96, 0.95)); await p.waitForTimeout(700); const v = await view(p);
      check(`${mode}: a double click in the corner still only resets`, Math.abs(v.yaw - 77) > 1 && v.zoom < 1.5 && !(await rings(p))[0] && (await p.evaluate(() => walleyeView.item().id)) === 'catenoid-to-helicoid');
      await p.fill('#slide1 input', '30'); const s = await p.evaluate(() => [...document.querySelectorAll('.slide')].map(x => x.querySelector('input').value + x.querySelector('output').textContent));
      check(`${mode}: the two sliders are one`, s[0] === s[1] && (await view(p)).at === 30, s.join(' '));
      await p.click('#over1 .go-next'); await p.waitForFunction(() => walleyeView.item().id !== 'catenoid-to-helicoid'); const all = [];
      for (const id of ['borromean-rings', 'moon-1871', 'test-sphere']) { await p.evaluate(id => walleyeView.go(id), id); all.push(JSON.stringify(await eyes(p))); }
      check(`${mode}: the arrow steps on, and the pair stays put from item to item`, all.every(x => x === JSON.stringify(e)));
      await p.evaluate(() => walleyeView.go('borromean-rings')); const y0 = (await view(p)).yaw + ',' + (await view(p)).pitch;
      await p.keyboard.press('r'); await p.keyboard.press('ArrowRight'); const f = await p.evaluate(() => document.activeElement.dataset.do); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
      const y1 = (await view(p)).yaw + ',' + (await view(p)).pitch; await p.keyboard.press('Escape');
      check(`${mode}: the ring works from the keyboard`, f === 'views' && y1 !== y0 && !(await rings(p))[0]);
      await p.context().close();
    }
    for (const size of ['phone', 'narrow', 'sideways']) {
      const p = await open(size, 'view.html#catenoid-to-helicoid'), e = await eyes(p);
      await p.touchscreen.tap(e[0][0] + e[0][2] * 0.5, e[0][1] + e[0][3] * 0.8); await p.waitForTimeout(500); const r = await rings(p);
      check(`${size}: a tap opens the controls, whole, and they stay`, !!r[0] && r[0].in && r[1].in); await p.context().close();
    }
  };

  const phone = async () => {
    const p = await open('phone', 'view.html#hopf-link'), cdp = await p.context().newCDPSession(p), e = await eyes(p), z = (await view(p)).zoom;
    const x = e[0][0] + e[0][2] / 2, y = e[0][1] + e[0][3] / 2, two = d => [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: two(15) });
    for (let d = 20; d <= 45; d += 5) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: two(d) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('a pinch zooms', (await view(p)).zoom > z * 1.5, (await view(p)).zoom.toFixed(2));
  };

  const addresses = async () => {
    for (const [url, id] of [['view.html?catalog=examples/catalog.json#torus', 'torus'], ['view.html#atlas-annuli-cover2', 'cat2'], ['#trefoil', 'trefoil'], ['#atlas-annuli-critical-catenoid', 'cat1'], ['view.html?scene=examples/scenes/torus.json', 'torus']]) {
      const p = await open('laptop', url); await p.waitForFunction(() => window.walleyeView && walleyeView.item());
      check('old address ' + url, (await p.evaluate(() => walleyeView.item().id)) === id); await p.context().close();
    }
  };

  const setup = async () => {
    const p = await open('laptop', 'setup/?all', null);
    await p.check('input[name="mode"][value="cross"]'); await p.click('#wider'); await p.click('#wider'); await p.click('#save');
    const mm = await p.evaluate(() => Walleye.settings.pxPerMm);
    await p.goto(base + 'view.html#torus'); await p.waitForFunction(() => window.walleyeView); await p.evaluate(() => walleyeView.ready);
    const got = await p.evaluate(() => [walleyeView.getMode(), Walleye.settings.pxPerMm]);
    check('set-up reaches the viewer', got[0] === 'cross' && Math.abs(got[1] - mm) < 1e-9, got.join(', '));
  };

  const fits = async () => {
    for (const size of Object.keys(SIZES)) {
      const out = [];
      for (const url of ['', 'examples/', 'setup/', 'how-to/', 'viewer/', 'view.html#twelve-spheres-moving', 'view.html#moon-1871']) {
        const p = await open(size, url); await p.waitForTimeout(400);
        const r = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('.hud *, .slide p, .now, .chips button')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').length]);
        if (r[0] > 0) out.push(`${url || 'home'} scrolls sideways by ${r[0]}`); if (r[1]) out.push(`${url} cuts ${r[1]} names`);
        await p.context().close();
      }
      check(`everything fits: ${size}`, !out.length, out.join('; '));
    }
  };

  const library = async () => {
    const p = await open('phone', 'examples/'); await p.waitForSelector('.wy-stereo');
    const total = await p.$$eval('.wy-stereo', l => l.length); await p.fill('#lib-q', 'trefoil');
    const some = await p.$$eval('.wy-stereo', l => l.filter(e => e.offsetParent).length);
    check('the library searches', some > 1 && some < total, `${some} of ${total}`);
  };

  const parts = [everyItem, laptop, phone, addresses, setup, fits, library, controls];
  await Promise.all([parts.slice(0, 1), parts.slice(1, 5), parts.slice(5, 7), parts.slice(7)].map(async l => { for (const f of l) try { await f(); } catch (e) { check(f.name, false, e.message.split('\n')[0]); } }));
  check('no errors in the console', !errors.length, [...new Set(errors)].slice(0, 5).join(' | '));
  await browser.close(); server.close();
  console.log(`\n${n - bad} of ${n} checks passed.`); process.exit(bad ? 1 : 0);
})();
