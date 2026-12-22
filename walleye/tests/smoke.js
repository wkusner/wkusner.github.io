#!/usr/bin/env node
/* Walleye smoke test (Playwright, Chromium).
 *
 *   node walleye/tests/smoke.js            from anywhere; serves the site root with python3 -m http.server
 *
 * Checks, at 1280 px and 375 px wide (deviceScaleFactor 1):
 *  - the viewer and setup pages load with no console errors and no uncaught exceptions;
 *  - the stage's bounding box does not change, and the page does not scroll, when switching through every mode;
 *  - the mode is written to the query string (never the hash);
 *  - Home (button and the 0 key) restores the start view after dragging and turning;
 *  - no sideways scrolling; under reduced motion wiggle is still and has a manual eye toggle;
 *  - an image-pair scene and every gallery scene in examples/scenes/ load;
 *  - the setup page's outline changes px per mm, and Save reaches the viewer;
 *  - a 5,000-segment, 3,000-face scene draws fast enough (reported, and must stay under 50 ms a frame).
 * Screenshots go to walleye/tests/screenshots/. Exit code 0 when everything passes.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const net = require('net');
const http = require('http');
const { spawn, execSync } = require('child_process');

function loadPlaywright() {
  try { return require('playwright'); } catch (e) {
    const root = execSync('npm root -g').toString().trim();
    return require(path.join(root, 'playwright'));
  }
}
const { chromium } = loadPlaywright();

// Serve the folder that holds walleye/. In the walleye repository the pages live in docs/,
// so serve a temporary folder in which walleye/ links to docs/.
const DOCS = path.resolve(__dirname, '..');
let SITE = path.resolve(DOCS, '..');
if (path.basename(DOCS) !== 'walleye') {
  SITE = fs.mkdtempSync(path.join(require('os').tmpdir(), 'walleye-site-'));
  fs.symlinkSync(DOCS, path.join(SITE, 'walleye'));
  // site-wide files the pages load from wkusner.github.io
  fs.writeFileSync(path.join(SITE, 'ga.js'), '');
  fs.writeFileSync(path.join(SITE, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  fs.writeFileSync(path.join(SITE, 'favicon.ico'), '');
}
const SHOTS = path.join(__dirname, 'screenshots');
const MODES = ['mono', 'parallel', 'cross', 'anaglyph', 'wiggle'];
const WIDTHS = [1280, 375];
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, ok, info) {
  results.push({ name, ok: !!ok, info });
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (info ? '  (' + info + ')' : ''));
}

function freePort() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
    s.on('error', rej);
  });
}
function waitFor(url, ms) {
  const t0 = Date.now();
  return new Promise((res, rej) => {
    (function poll() {
      http.get(url, r => { r.resume(); res(); }).on('error', () => {
        if (Date.now() - t0 > ms) rej(new Error('server did not start')); else setTimeout(poll, 100);
      });
    })();
  });
}

function watchConsole(page, label) {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(label + ': ' + m.text()); });
  page.on('pageerror', e => errors.push(label + ': ' + e.message));
  return errors;
}

async function stageBox(page, sel) {
  return page.evaluate(s => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, scroll: scrollY };
  }, sel);
}
const sameBox = (a, b) => ['x', 'y', 'w', 'h', 'scroll'].every(k => Math.abs(a[k] - b[k]) < 0.5);
const fmt = b => `${b.w.toFixed(1)}x${b.h.toFixed(1)} at ${b.x.toFixed(1)},${b.y.toFixed(1)} scroll ${b.scroll}`;
const viewOf = (page, i = 0) => page.evaluate(i => Walleye.viewers[i].getView(), i);
const close = (a, b) => Math.abs(a.yaw - b.yaw) < 0.01 && Math.abs(a.pitch - b.pitch) < 0.01 && Math.abs(a.zoom - b.zoom) < 1e-3;
async function ready(page, i = 0) {
  await page.waitForFunction(i => window.Walleye && Walleye.viewers[i] && Walleye.viewers[i].state !== 'loading', i, { timeout: 10000 });
}
async function noSideScroll(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
}

async function modesStable(page, stageSel, label, w, shotPrefix) {
  // bring the stage and its toolbar into view first, so clicking a mode needs no scrolling by the test itself
  await page.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'start', behavior: 'instant' }), stageSel);
  await page.waitForTimeout(50);
  const start = await stageBox(page, stageSel);
  const root = await page.evaluateHandle(s => document.querySelector(s).closest('.wy-viewer'), stageSel);
  let allSame = true, bad = '';
  for (const m of MODES.concat(['mono'])) {
    const btn = await root.$(`button[data-mode="${m}"]`);
    if (!btn) { allSame = false; bad = 'no button for ' + m; break; }
    await btn.click();
    await page.waitForTimeout(120);
    const b = await stageBox(page, stageSel);
    if (!sameBox(start, b)) { allSame = false; bad = m + ': ' + fmt(b) + ' vs ' + fmt(start); }
    if (shotPrefix && m !== 'mono') await page.screenshot({ path: path.join(SHOTS, `${shotPrefix}-${w}-${m}.png`) });
  }
  check(`${label} @${w}: stage box and scroll unchanged through every mode`, allSame, allSame ? fmt(start) : bad);
}

(async () => {
  const port = await freePort();
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: SITE, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  let browser;
  try {
    await waitFor(base + '/walleye/lib/walleye.js', 8000);
    browser = await chromium.launch();

    for (const w of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });

      /* ---- viewer, default scene ---- */
      let page = await ctx.newPage();
      let errors = watchConsole(page, `viewer@${w}`);
      await page.goto(base + '/walleye/viewer/?from=catenoid');
      await ready(page);
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOTS, `viewer-${w}-mono.png`) });
      check(`viewer @${w}: scene ready`, await page.evaluate(() => Walleye.viewers[0].state === 'ready'));
      check(`viewer @${w}: back link returns to the card`, (await page.getAttribute('#back', 'href')) === '/walleye/examples/#catenoid');
      await modesStable(page, '#stage', 'viewer', w, 'viewer');
      check(`viewer @${w}: mode kept in the query string, no hash`, await page.evaluate(() => /[?&]mode=mono\b/.test(location.search) && location.hash === ''), await page.evaluate(() => location.search + location.hash));
      // keys S and M also leave the stage alone
      const b0 = await stageBox(page, '#stage');
      await page.focus('#stage');
      await page.keyboard.press('s'); await page.keyboard.press('s'); await page.keyboard.press('m');
      await page.waitForTimeout(100);
      check(`viewer @${w}: S and M keys leave the stage in place`, sameBox(b0, await stageBox(page, '#stage')));
      await page.evaluate(() => Walleye.viewers[0].setMode('mono'));

      // Home restores the start view, after a drag, arrow keys and zoom
      const startView = await page.evaluate(() => Walleye.viewers[0].start);
      const box = await page.locator('#stage').boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2 + 40, { steps: 6 });
      await page.mouse.up();
      await page.keyboard.press('ArrowLeft'); await page.keyboard.press('+');
      const moved = await viewOf(page);
      check(`viewer @${w}: drag, arrows and + change the view`, !close(moved, startView), JSON.stringify(moved));
      await page.click('.wy-viewer button[data-action="home"]');
      await page.waitForTimeout(650);
      const home1 = await viewOf(page);
      check(`viewer @${w}: Home button restores the start view`, close(home1, startView), JSON.stringify(home1) + ' vs ' + JSON.stringify(startView));
      await page.focus('#stage');
      await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('-');
      await page.keyboard.press('0');
      await page.waitForTimeout(650);
      check(`viewer @${w}: the 0 key restores the start view`, close(await viewOf(page), startView));
      // pitch is clamped: no turning over the top
      for (let i = 0; i < 25; i++) await page.keyboard.press('Shift+ArrowDown');
      check(`viewer @${w}: pitch clamped to 85 degrees`, (await viewOf(page)).pitch <= 85.0001);
      await page.keyboard.press('0'); await page.waitForTimeout(600);
      // the key list opens and returns focus when closed
      await page.click('.wy-viewer button[data-action="keys"]');
      const keysOpen = await page.evaluate(() => !document.querySelector('.wy-keys').hidden);
      await page.keyboard.press('Escape');
      const focusBack = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-action'));
      check(`viewer @${w}: key list opens, and Esc returns focus to its button`, keysOpen && focusBack === 'keys', 'focus on ' + focusBack);
      check(`viewer @${w}: no sideways scroll`, await noSideScroll(page));
      check(`viewer @${w}: no console errors`, errors.length === 0, errors.join(' | '));
      await page.close();

      /* ---- viewer, mode from the URL, and an atlas scene ---- */
      page = await ctx.newPage();
      errors = watchConsole(page, `viewer-atlas@${w}`);
      await page.goto(base + '/walleye/viewer/?scene=examples/scenes/atlas-tammes-best-n15.json&mode=parallel&from=atlas-tammes-best-n15');
      await ready(page);
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOTS, `viewer-atlas-${w}-parallel.png`) });
      check(`atlas scene @${w}: ready in parallel mode from ?mode=`, await page.evaluate(() => Walleye.viewers[0].state === 'ready' && Walleye.viewers[0].mode === 'parallel'));
      const sep = await page.evaluate(() => { const v = Walleye.viewers[0], L = v.layout(); return [L.panes[1].x - L.panes[0].x, Walleye.settings.separationMm * Walleye.settings.pxPerMm]; });
      check(`atlas scene @${w}: parallel pane centres no further apart than the eye separation`, sep[0] <= sep[1] + 1e-6, sep[0].toFixed(1) + ' px <= ' + sep[1].toFixed(1) + ' px');
      check(`atlas scene @${w}: no console errors`, errors.length === 0, errors.join(' | '));
      await page.close();

      /* ---- image pair ---- */
      page = await ctx.newPage();
      errors = watchConsole(page, `pair@${w}`);
      await page.goto(base + '/walleye/viewer/?scene=tests/fixtures/pair.json');
      await ready(page);
      check(`pair scene @${w}: ready`, await page.evaluate(() => Walleye.viewers[0].state === 'ready' && !!Walleye.viewers[0].pair), await page.evaluate(() => Walleye.viewers[0].message));
      await modesStable(page, '#stage', 'pair scene', w, w === 1280 ? 'pair' : null);
      check(`pair scene @${w}: no console errors`, errors.length === 0, errors.join(' | '));
      await page.close();

      /* ---- reduced motion: wiggle is still, with a manual toggle ---- */
      const rctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      page = await rctx.newPage();
      errors = watchConsole(page, `reduced@${w}`);
      await page.goto(base + '/walleye/viewer/?mode=wiggle');
      await ready(page);
      const eye0 = await page.evaluate(() => Walleye.viewers[0].eye);
      await page.waitForTimeout(500);
      const eye1 = await page.evaluate(() => Walleye.viewers[0].eye);
      const btnShown = await page.isVisible('.wy-eye-btn');
      if (btnShown) await page.click('.wy-eye-btn');
      const eye2 = await page.evaluate(() => Walleye.viewers[0].eye);
      check(`reduced motion @${w}: wiggle does not animate; the eye button switches eyes`, eye0 === eye1 && btnShown && eye2 === -eye1, `${eye0} ${eye1} ${btnShown} ${eye2}`);
      await page.screenshot({ path: path.join(SHOTS, `viewer-${w}-wiggle-reduced.png`) });
      // Home is instant under reduced motion
      await page.focus('#stage'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('0');
      check(`reduced motion @${w}: Home is instant`, close(await viewOf(page), await page.evaluate(() => Walleye.viewers[0].start)));
      check(`reduced motion @${w}: no console errors`, errors.length === 0, errors.join(' | '));
      await rctx.close();

      /* ---- setup ---- */
      page = await ctx.newPage();
      errors = watchConsole(page, `setup@${w}`);
      await page.goto(base + '/walleye/setup/?all');
      await ready(page);
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOTS, `setup-${w}.png`), fullPage: true });
      await modesStable(page, '#practice .wy-stage', 'setup practice', w, null);
      const before = await page.evaluate(() => document.getElementById('ppmm-out').textContent);
      await page.locator('#wider').click(); await page.locator('#wider').click();
      const after = await page.evaluate(() => document.getElementById('ppmm-out').textContent);
      check(`setup @${w}: the outline control changes px per mm`, before !== after, before + ' -> ' + after);
      await page.check('input[name="mode"][value="cross"]');
      check(`setup @${w}: choosing cross-eyed switches the practice view`, await page.evaluate(() => Walleye.viewers[0].mode === 'cross'));
      await page.click('#save');
      const saved = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('walleye-settings')); } catch (e) { return null; } });
      check(`setup @${w}: Save writes walleye-settings`, saved && saved.mode === 'cross' && saved.pxPerMm > 0, JSON.stringify(saved));
      check(`setup @${w}: no sideways scroll`, await noSideScroll(page));
      check(`setup @${w}: no console errors`, errors.length === 0, errors.join(' | '));
      const viewerAfter = await ctx.newPage();
      await viewerAfter.goto(base + '/walleye/viewer/');
      await ready(viewerAfter);
      const s2 = await viewerAfter.evaluate(() => [Walleye.settings.mode, Walleye.settings.pxPerMm, Walleye.viewers[0].mode]);
      check(`setup @${w}: the viewer picks up the saved settings`, s2[0] === 'cross' && s2[2] === 'cross' && Math.abs(s2[1] - saved.pxPerMm) < 1e-9, JSON.stringify(s2));
      await viewerAfter.close();
      await page.close();
      await ctx.close();
    }

    /* ---- every gallery scene loads (1280 only) ---- */
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors = watchConsole(page, 'scenes');
      const dir = path.join(SITE, 'walleye', 'examples', 'scenes');
      const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort() : [];
      const bad = [];
      for (const f of files) {
        await page.goto(base + '/walleye/viewer/?scene=examples/scenes/' + f + '&mode=parallel');
        await ready(page);
        const st = await page.evaluate(() => [Walleye.viewers[0].state, Walleye.viewers[0].message]);
        if (st[0] !== 'ready' && st[0] !== 'empty') bad.push(f + ': ' + st[1]);
      }
      check(`gallery: all ${files.length} scenes in examples/scenes/ load`, bad.length === 0, bad.join(' | '));
      check('gallery: no console errors', errors.length === 0, errors.slice(0, 5).join(' | '));

      /* ---- drawing speed: 5,000 segments and 3,000 faces ---- */
      await page.goto(base + '/walleye/viewer/');
      await ready(page);
      const ms = await page.evaluate(() => {
        const lines = [], faces = [], verts = [];
        for (let i = 0; i < 5000; i++) { const a = i * 0.0031, b = i * 0.017; lines.push({ pts: [[Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)], [Math.cos(a + 0.01) * Math.sin(b + 0.02), Math.cos(b + 0.02), Math.sin(a + 0.01) * Math.sin(b + 0.02)]], color: i % 2 ? 'ink' : 'accent', width: 1 }); }
        const nu = 60, nv = 50;
        for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = 2 * Math.PI * i / nu, v = 2 * Math.PI * j / nv; verts.push([(0.6 + 0.2 * Math.cos(v)) * Math.cos(u), 0.2 * Math.sin(v), (0.6 + 0.2 * Math.cos(v)) * Math.sin(u)]); }
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; faces.push([a, a + nv + 1, a + nv + 2, a + 1]); }
        const v = Walleye.viewers[0];
        return v.load({ version: 1, lines, mesh: { vertices: verts, faces } }).then(() => {
          v.setMode('parallel');
          const t0 = performance.now(), n = 20;
          for (let k = 0; k < n; k++) { v.view.yaw += 3; v.draw(); }
          return [(performance.now() - t0) / n, v.geo.segs.length / 3, v.geo.faces.length];
        });
      });
      check('speed: 5,000 segments + 3,000 faces, both eyes, under 50 ms a frame', ms[0] < 50, `${ms[0].toFixed(1)} ms a frame for ${ms[1]} segments and ${ms[2]} faces, headless`);
      await ctx.close();
    }
  } catch (e) {
    check('test run', false, e.stack || String(e));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  const failed = results.filter(r => !r.ok);
  console.log(`\nWalleye smoke test: ${results.length - failed.length} of ${results.length} checks passed.` + (failed.length ? ' Failed: ' + failed.map(f => f.name).join('; ') : ''));
  console.log('Screenshots: ' + SHOTS);
  process.exit(failed.length ? 1 : 0);
})();
