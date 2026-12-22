/* Walleye: what the home page and the library share. Needs walleye.js first; defines window.WalleyePages.
 *
 *   look()                 'parallel' | 'cross' | 'one', from Walleye.settings.mode ('parallel' until something is saved)
 *   mode()                 the saved viewing mode, or 'parallel' until something is saved
 *   bindLook(el, box)      make the [data-set-mode] buttons in el save the mode, and keep box[data-look] in step with it
 *   card(item)             an <li> with the item's stereograph; styles are .wy-stereo in walleye.css
 *   catalog()              a promise of docs/catalog.json
 */
(function (global) {
  'use strict';
  var W = global.Walleye, doc = document, BASE = '/walleye/';

  function saved() { try { return !!localStorage.getItem('walleye-settings'); } catch (e) { return false; } }
  var chosen = saved();                                  // stays true for this visit even if the browser stores nothing
  function mode() { return chosen || saved() ? W.settings.mode : 'parallel'; }
  function look() { var m = mode(); return m === 'parallel' || m === 'cross' ? m : 'one'; }
  function setMode(m) { chosen = true; W.saveSettings({ mode: m }); }

  function el(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function bindLook(bar, box, onchange) {
    var buttons = bar.querySelectorAll('[data-set-mode]');
    function sync() {
      var m = mode(), l = look();
      if (box) box.setAttribute('data-look', l);
      buttons.forEach(function (b) {
        var v = b.getAttribute('data-set-mode');
        b.setAttribute('aria-pressed', String(v === 'mono' ? l === 'one' : v === m));
      });
      if (onchange) onchange(m);
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-set-mode');
        if (v === 'mono' && look() === 'one') return;    // red-cyan and wiggle already show one picture; leave them saved
        setMode(v);
      });
    });
    global.addEventListener('walleye:settings', sync);   // this page's own saves, and other tabs'
    sync();
  }

  function asset(p) { return /^([a-z]+:|\/)/i.test(p) ? p : BASE + p; }

  function card(m) {
    var li = el('li', 'wy-stereo'), a = el('a');
    a.href = BASE + 'view.html#' + encodeURIComponent(m.id);
    var title = el('span', 'wy-stereo-title', m.title.length > 46 && m.short ? m.short : m.title);
    function plate() {                                   // no picture yet: the title stands on the plate itself
      var p = el('span', 'wy-stereo-plate');
      p.appendChild(title);
      a.textContent = '';
      a.appendChild(p);
    }
    if (m.thumb) {
      var pair = el('span', 'wy-stereo-pair');
      for (var i = 0; i < 2; i++) {
        var img = el('img');
        img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.width = 640; img.height = 320;
        img.addEventListener('error', plate, { once: true });
        img.src = asset(m.thumb);
        pair.appendChild(img);
      }
      a.appendChild(pair);
      a.appendChild(title);
    } else plate();
    li.appendChild(a);
    if (m.note) li.appendChild(el('p', 'wy-stereo-note', m.note));
    return li;
  }

  var loading = null;
  function catalog() {
    if (!loading) loading = fetch(BASE + 'catalog.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return loading;
  }

  global.WalleyePages = { mode: mode, look: look, setMode: setMode, bindLook: bindLook, card: card, catalog: catalog, el: el };
})(window);
