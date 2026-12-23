/* Reads a formula such as 2 sin(x) y^2 and gives a function. Nothing typed is ever run as program code. */
const F = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  exp: Math.exp, ln: Math.log, log: Math.log10, sqrt: Math.sqrt, abs: Math.abs, sign: Math.sign, floor: Math.floor, round: Math.round,
  min: Math.min, max: Math.max, atan2: Math.atan2, mod: (a, b) => a - b * Math.floor(a / b),
};
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const TWO = ['min', 'max', 'atan2', 'mod'], C = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };
export function formula(text, vars) {
  const src = String(text).toLowerCase().replace(/\*\*/g, '^').replace(/[\u00d7\u00b7]/g, '*').replace(/\u00f7/g, '/').replace(/\u2212/g, '-').replace(/\u03c0/g, 'pi').replace(/\u00b2/g, '^2').replace(/\u00b3/g, '^3');
  const T = [];
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i), sp = rest.match(/^\s+/), num = rest.match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/), word = rest.match(/^[a-z][a-z0-9]*/);
    if (sp) { i += sp[0].length; continue; }
    if (num) { // 2e could be 2 times e
      T.push({ n: +num[0] }); i += num[0].length; continue;
    }
    if (word) {
      let w = word[0];
      if (!known(w)) { // xy means x times y; sinx means sin x
        let k = w.length;
        while (k > 0 && !known(w.slice(0, k))) k--;
        if (!k) throw new Error(`I do not know \u201c${w}\u201d here. You can use ${vars.join(', ')}.`);
        w = w.slice(0, k);
      }
      T.push({ w }); i += w.length; continue;
    }
    if (!'+-*/^(),|'.includes(src[i])) throw new Error(`I cannot read \u201c${src[i]}\u201d.`);
    T.push({ s: src[i++] });
  }
  function known(w) { return vars.includes(w) || own(F, w) || own(C, w); }
  if (!T.length) throw new Error('Type a formula.');
  let p = 0, bars = 0;
  const is = s => T[p]?.s === s, need = s => { if (!is(s)) throw new Error(s === ')' ? 'A bracket is not closed.' : s === '|' ? 'A | is not closed.' : `There should be a \u201c${s}\u201d.`); p++; };
  function sum() { let a = prod(); for (;;) { if (is('+')) { p++; const l = a, r = prod(); a = v => l(v) + r(v); } else if (is('-')) { p++; const l = a, r = prod(); a = v => l(v) - r(v); } else return a; } }
  function prod() {
    let a = neg();
    for (;;) {
      if (is('*')) { p++; const l = a, r = neg(); a = v => l(v) * r(v); }
      else if (is('/')) { p++; const l = a, r = neg(); a = v => l(v) / r(v); }
      else if (T[p] && (T[p].n !== undefined || T[p].w || is('(') || (is('|') && !bars))) { const l = a, r = power(); a = v => l(v) * r(v); }
      else return a;
    }
  }
  function neg() { if (is('-')) { p++; const a = neg(); return v => -a(v); } if (is('+')) { p++; return neg(); } return power(); }
  function power() { const a = atom(); if (is('^')) { p++; const b = neg(); return v => { const x = a(v), y = b(v); return Math.pow(x, y); }; } return a; }
  function atom() {
    const t = T[p++];
    if (!t) throw new Error('The formula stops too early.');
    if (t.n !== undefined) return () => t.n;
    if (t.s === '(') { const b = bars; bars = 0; const a = sum(); need(')'); bars = b; return a; }
    if (t.s === '|') { bars++; const a = sum(); need('|'); bars--; return v => Math.abs(a(v)); }
    if (t.w) {
      if (vars.includes(t.w)) { const k = vars.indexOf(t.w); return v => v[k]; }
      if (own(F, t.w)) {
        const f = F[t.w];
        if (is('^')) { p++; const n = atom(), a = is('(') ? atom() : power(); return v => Math.pow(f(a(v)), n(v)); } // sin^2 x
        if (!is('(')) { if (TWO.includes(t.w)) throw new Error(`${t.w} needs two numbers in brackets.`); const a = power(); return v => f(a(v)); }
        p++;
        const b = bars; bars = 0;
        const a = sum(), more = [];
        while (is(',')) { p++; more.push(sum()); }
        need(')'); bars = b;
        if (TWO.includes(t.w) !== (more.length === 1) || more.length > 1) throw new Error(`${t.w} needs ${TWO.includes(t.w) ? 'two numbers' : 'one number'}.`);
        return more.length ? v => f(a(v), more[0](v)) : v => f(a(v));
      }
      return () => C[t.w];
    }
    throw new Error(t.s === ')' ? 'There is a bracket too many.' : `There is nothing before \u201c${t.s}\u201d.`);
  }
  const f = sum();
  if (p < T.length) throw new Error(is(')') ? 'There is a bracket too many.' : `I did not expect \u201c${T[p].s ?? T[p].w ?? T[p].n}\u201d there.`);
  return f;
}
