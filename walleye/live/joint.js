/* A universal joint. The two shafts turn once together, but not evenly. */
import { DEG, add, mul, cross, unit, rod, arrow, plain, range, sin, cos, atan2, round, abs, h, PI, circle } from './kit.js';

export default host => {
  const S = { turn: 30, bend: 35 };
  const X = [1, 0, 0], out = () => [cos(S.bend * DEG), -sin(S.bend * DEG), 0], side = () => [sin(S.bend * DEG), cos(S.bend * DEG), 0];
  const arms = t => { const a = [0, cos(t * DEG), sin(t * DEG)]; return [a, unit(cross(a, out()))]; };
  const followed = t => { // how far the second shaft has turned
    const b = arms(t)[1], s = side(), phi = atan2(b[0] * s[0] + b[1] * s[1], -b[2]) / DEG;
    return phi + 360 * round((t - phi) / 360);
  };
  const ahead = () => followed(S.turn) - S.turn;
  const fork = (axis, arm, dir, color) => {
    const M = [], back = v => add(v, axis, dir * 0.42), r = 0.4;
    for (const s of [-1, 1]) M.push(rod(mul(arm, s * r), back(mul(arm, s * r)), 0.075, { color }), rod(back(mul(arm, s * (r + 0.07))), back([0, 0, 0]), 0.075, { color }));
    for (const s of [-1, 1]) M.push(rod(add(mul(arm, s * r), arm, -0.085), add(mul(arm, s * r), arm, 0.085), 0.12, { color }));
    M.push(rod(back([0, 0, 0]), mul(axis, dir * 1.3), 0.1, { color }));
    return M;
  };
  const me = {
    view: { yaw: 18, pitch: 24 },
    views: [{ name: 'Down the first shaft', yaw: -90, pitch: 4 }, { name: 'From above', yaw: 0, pitch: 80 }],
    baseline: 1.1,
    alt: 'Two shafts that meet at an angle, joined by two forks on a small cross.',
    knobs: [
      { label: 'Turn', min: 0, max: 360, step: 1, unit: '\u00b0', play: true, loop: 'wrap', seconds: 6, get: () => S.turn, set: v => { S.turn = v; me.chart?.(); } },
      { label: 'Bend', min: 0, max: 60, step: 1, unit: '\u00b0', get: () => S.bend, set: v => { S.bend = v; me.chart?.(); } },
    ],
    line() {
      const a = round(ahead());
      if (S.bend < 1) return 'With no bend, both shafts turn exactly alike.';
      return a === 0 ? 'Just now the two shafts are level.' : `The red shaft is ${abs(a)}\u00b0 ${a > 0 ? 'ahead of' : 'behind'} the blue one.`;
    },
    save: () => S,
    load: o => { S.turn = +o.turn || 0; S.bend = +o.bend || 0; },
    scene() {
      const [a, b] = arms(S.turn), v = out(), s = side(), f = followed(S.turn) * DEG;
      const M = [rod(mul(a, -0.47), mul(a, 0.47), 0.06, { color: 'ink' }), rod(mul(b, -0.47), mul(b, 0.47), 0.06, { color: 'ink' }), ...fork(X, a, -1, 'accent'), ...fork(v, b, 1, 'up')];
      // a hand on each shaft, over a dial
      const L = [], e = [mul(X, -1.3), mul(v, 1.3)], hand = [a, add(mul(s, cos(f)), [0, 0, 1], sin(f))];
      e.forEach((c, i) => {
        const ax = i ? v : X, col = i ? 'up' : 'accent';
        L.push({ pts: circle(c, ax, 0.4, 60), color: 'muted', width: 1.2 });
        const u = i ? s : [0, 1, 0];
        range(12, k => { const d = add(mul(u, cos((k * PI) / 6)), [0, 0, 1], sin((k * PI) / 6)); L.push({ pts: [add(c, d, 0.36), add(c, d, 0.4)], color: 'muted', width: 1.2 }); });
        M.push(...arrow(c, add(c, hand[i], 0.38), 0.022, { color: col }));
      });
      return plain([], L, M, 1.45);
    },
    panel(el) {
      const box = h('div'), W = 260, H = 130;
      me.chart = () => {
        const y = v => H / 2 - (v / 24) * (H / 2 - 12), path = range(121, i => { const t = 3 * i; return `${((t / 360) * W).toFixed(1)} ${y(followed(t) - t).toFixed(1)}`; }).join('L');
        box.innerHTML = `<svg viewBox="-2 0 ${W + 4} ${H}" role="img" aria-label="How far the red shaft is ahead, over one turn."><path d="M0 ${H / 2}H${W}" stroke="var(--line-strong)"/><path d="M${path}" fill="none" stroke="var(--near)" stroke-width="2.5"/><circle cx="${(S.turn / 360) * W}" cy="${y(ahead())}" r="5" fill="var(--near)"/><text x="0" y="11" font-size="11" fill="var(--muted)">ahead</text><text x="0" y="${H - 3}" font-size="11" fill="var(--muted)">behind</text></svg>`;
        const c = cos(S.bend * DEG);
        fact.textContent = S.bend < 1 ? 'No bend, no wobble.' : `At this bend the red shaft runs between ${c.toFixed(2)} and ${(1 / c).toFixed(2)} times the speed of the blue one, twice in every turn.`;
      };
      const fact = h('p');
      el.append(h('h2', {}, 'How far ahead, over one turn'), box, fact, h('p', { class: 'muted' }, 'Two such joints, set the right way round, cancel each other. That is why a drive shaft has one at each end.'));
      me.chart();
    },
  };
  return me;
};
