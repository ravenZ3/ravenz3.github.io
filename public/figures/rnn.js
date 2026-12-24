// Two figures for the RNN note. Both run the same small RNN with fixed random weights:
//   <div data-rnn="read">  the state is rewritten word by word; plays once, then stays still
//   <div data-rnn="fade">  how much each later state still reacts to one early word
const WORDS = 'the cats that we fed are asleep'.split(' ');
const N = WORDS.length, H = 6, X = 4, SRC = 1;

// ---- the network ----
let seed = 11;
const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rand())) * Math.cos(6.28318 * rand());
const matrix = (r, c) => Array.from({ length: r }, () => Array.from({ length: c }, gauss));
const times = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
const size = A => Math.hypot(...A.flat());

const inputs = WORDS.map(() => Array.from({ length: X }, () => Math.tanh(gauss())));
const Wxh = matrix(H, X).map(r => r.map(v => v * 0.5));
const Q = matrix(H, H); // made orthogonal, so gamma * Q has largest singular value gamma
for (let i = 0; i < H; i++) {
  for (let j = 0; j < i; j++) {
    const d = Q[i].reduce((s, v, k) => s + v * Q[j][k], 0);
    Q[i] = Q[i].map((v, k) => v - d * Q[j][k]);
  }
  const n = Math.hypot(...Q[i]);
  Q[i] = Q[i].map(v => v / n);
}

function run(gamma) {
  const W = Q.map(r => r.map(v => v * gamma)), states = [], left = [];
  let h = Array(H).fill(0), D, first;
  inputs.forEach((x, t) => {
    h = h.map((_, i) => Math.tanh(Wxh[i].reduce((s, v, k) => s + v * x[k], 0) + W[i].reduce((s, v, k) => s + v * h[k], 0)));
    states.push(h);
    const slope = M => M.map((r, i) => r.map(v => v * (1 - h[i] * h[i])));
    if (t === SRC) { D = slope(Wxh); first = size(D); }
    if (t > SRC) D = slope(times(W, D)); // d h_t / d x_cats
    left.push(D ? size(D) / first : 0);
  });
  return { states, left };
}

// ---- drawing helpers ----
const css = getComputedStyle(document.documentElement);
const ink = n => css.getPropertyValue('--' + n).trim();
const BLUE = '#1c62ad';
const svg = (name, attrs, parent, text) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  parent?.append(e);
  return e;
};
const html = (name, cls, parent, text) => {
  const e = document.createElement(name);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const shade = v => {
  const t = Math.min(1, Math.abs(v) * 1.1), to = v < 0 ? [168, 63, 26] : [28, 98, 173];
  return `rgb(${[243, 244, 237].map((c, i) => Math.round(mix(c, to[i], t)))})`;
};
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.head.append(Object.assign(document.createElement('style'), { textContent: `
  [data-rnn] svg { display: block; width: 100%; overflow: visible; }
  [data-rnn] text { font-family: var(--head); fill: var(--ink); }
  [data-rnn] .say { min-height: 1.4em; margin: 0.9rem 0 0.7rem; font: 400 1.12rem/1.4 var(--head); text-align: center; text-wrap: balance; }
  [data-rnn] .say sub { font-size: 0.7em; line-height: 0; }
  [data-rnn] .ctl { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.3rem 1.5rem; color: var(--soft); font: 0.89rem/1.5 var(--sans); }
  [data-rnn] button { padding: 0.3rem 0; border: 0; border-bottom: 1px solid #a99f8a; background: none; color: var(--ink); font: inherit; cursor: pointer; }
  [data-rnn] button:hover { color: var(--chalk); border-color: currentColor; }
  [data-rnn] sub { line-height: 0; }
  [data-rnn] label { display: flex; align-items: center; gap: 0.8rem; }
  [data-rnn] input { width: min(15rem, 40vw); accent-color: var(--sepia); }
  @media (max-width: 640px) { [data-rnn] .say { min-height: 2.8em; } }
  [data-rnn] label span { white-space: nowrap; }
  [data-rnn] output { min-width: 2.2em; color: var(--ink); font-variant-numeric: tabular-nums; }
` }));

// ---- figure 1: reading ----
function read(root) {
  const { states } = run(0.9);
  const s = svg('svg', { role: 'img', 'aria-label': 'An RNN reads a sentence one word at a time, rewriting the same small state at every step' }, root);
  const say = html('p', 'say', root), ctl = html('div', 'ctl', root);
  const play = html('button', '', ctl, 'Play'), step = html('button', '', ctl, 'Next word');
  play.type = step.type = 'button';
  let p = still ? N : 0, playing = false, started = false, shown = '', col = [], flyX, flyH, g;

  function build() {
    const w = root.clientWidth, gap = w / N, cell = Math.min(13, gap * 0.17);
    g = { gap, cell, bw: cell + Math.min(26, gap * 0.36), bh: H * cell + 20, top: 6, at: i => gap * (i + 0.5) };
    g.mid = g.top + g.bh / 2; g.xy = g.top + g.bh + 46; g.wy = g.xy + 34;
    s.setAttribute('viewBox', `0 0 ${w} ${g.wy + 12}`); s.replaceChildren();
    const cells = (n, flat, line = 0.7) => {
      const e = svg('g', {}, s);
      e.cells = Array.from({ length: n }, (_, k) => svg('rect', { x: flat ? (k - n / 2) * cell : -cell / 2, y: flat ? -cell / 2 : (k - n / 2) * cell, width: cell, height: cell, stroke: ink('sepia'), 'stroke-width': line }, e));
      return e;
    };
    col = WORDS.map((word, i) => {
      const x = g.at(i), c = {};
      if (i) c.link = svg('path', { d: `M${g.at(i - 1) + g.bw / 2} ${g.mid}H${x - g.bw / 2}`, stroke: ink('sepia'), 'stroke-width': 1.5, pathLength: 1, 'stroke-dasharray': '1 1' }, s);
      c.stem = svg('path', { d: `M${x} ${g.xy - cell / 2 - 5}V${g.top + g.bh}`, stroke: ink('sepia'), 'stroke-width': 1.5, pathLength: 1, 'stroke-dasharray': '1 1' }, s);
      c.box = svg('rect', { x: x - g.bw / 2, y: g.top, width: g.bw, height: g.bh, rx: 3, fill: ink('card'), stroke: ink('sepia') }, s);
      c.h = cells(H); c.h.setAttribute('transform', `translate(${x} ${g.mid})`);
      c.x = cells(X, true); c.x.setAttribute('transform', `translate(${x} ${g.xy})`);
      c.x.cells.forEach((r, k) => r.setAttribute('fill', shade(inputs[i][k])));
      c.word = svg('text', { x, y: g.wy, 'text-anchor': 'middle', 'font-size': Math.min(21, gap * 0.29) }, s, word);
      return c;
    });
    flyX = cells(X, true); flyH = cells(H);
    draw();
  }

  function draw() {
    const i = Math.min(N - 1, Math.floor(p)), q = p >= N ? 1 : p - i, go = ease(q / 0.42);
    col.forEach((c, k) => {
      const now = k === i, seen = k <= i;
      c.word.style.opacity = c.x.style.opacity = seen ? 1 : 0.3;
      c.box.style.opacity = seen ? 1 : 0.35;
      c.box.setAttribute('stroke-width', now && q > 0.3 && q < 0.75 ? 2.4 : 1.2);
      for (const line of [c.link, c.stem]) line?.setAttribute('stroke-dashoffset', k < i ? 0 : now ? 1 - go : 1);
      c.h.cells.forEach((r, n) => { // each number is rewritten a moment after the one above it
        const t = k < i ? 1 : now ? ease((q - 0.38 - n * 0.03) / 0.2) : 0;
        r.style.opacity = seen && (t > 0 || (now && k && q > 0.4)) ? 1 : 0;
        r.setAttribute('fill', shade(mix(k ? states[k - 1][n] : 0, states[k][n], t)));
      });
    });
    const flying = q < 0.42 && p < N;
    flyX.style.opacity = flying ? 1 - ease((q - 0.3) / 0.12) : 0;
    flyH.style.opacity = flying && i ? 1 : 0;
    flyX.setAttribute('transform', `translate(${g.at(i)} ${mix(g.xy, g.top + g.bh - 4, go)})`);
    flyX.cells.forEach((r, k) => r.setAttribute('fill', shade(inputs[i][k])));
    if (i) {
      flyH.setAttribute('transform', `translate(${mix(g.at(i - 1), g.at(i), go)} ${g.mid})`);
      flyH.cells.forEach((r, k) => r.setAttribute('fill', shade(states[i - 1][k])));
    }
    const sub = n => `h<sub>${n}</sub>`;
    const line = p >= N ? `The whole sentence now has to fit in ${sub(N)}, six numbers.`
      : q < 0.42 ? (i ? `“${WORDS[i]}” arrives, and ${sub(i)} carries over everything read so far.` : `“${WORDS[0]}” arrives. There is nothing to remember yet.`)
      : i ? `The two are mixed into ${sub(i + 1)}. The old state is gone.` : `It is written into ${sub(1)}, the first state.`;
    if (line !== shown) say.innerHTML = shown = line;
    play.textContent = p >= N ? 'Replay' : playing ? 'Pause' : 'Play';
  }

  let last = 0;
  function tick(t) {
    if (!playing) return;
    p = Math.min(N, p + Math.min(0.05, (t - last) / 1000) / 2.6); last = t;
    if (p >= N) playing = false;
    draw();
    if (playing) requestAnimationFrame(tick);
  }
  const start = () => { if (playing) return; playing = true; last = performance.now(); requestAnimationFrame(tick); };
  play.onclick = () => { started = true; if (playing) { playing = false; draw(); } else { if (p >= N) p = 0; start(); } };
  step.onclick = () => { // rest just before the next word comes in
    started = true; playing = false;
    if (p >= N) p = 0;
    const i = Math.floor(p);
    p = i + (p - i < 0.98 ? 0.99 : 1.99);
    if (p > N - 0.02) p = N;
    draw();
  };
  build();
  new ResizeObserver(build).observe(root);
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); if (!started && !still) start(); } }, { threshold: 0.7 }).observe(s);
}

// ---- figure 2: fading ----
function fade(root) {
  const s = svg('svg', { role: 'img', 'aria-label': 'A blue band starts at the word cats and changes thickness with each later step, showing how much of the reaction to it is left' }, root);
  const say = html('p', 'say', root), ctl = html('div', 'ctl', root), label = html('label', '', ctl);
  html('span', '', label).innerHTML = 'Strength of W<sub>hh</sub>, γ<sub>w</sub>';
  const slider = Object.assign(document.createElement('input'), { type: 'range', min: 0.3, max: 1.8, step: 0.05, value: 0.9 });
  label.append(slider);
  const out = html('output', '', label);
  let grown = still ? 1 : 0;

  function draw() {
    const gamma = +slider.value, { left } = run(gamma);
    const w = root.clientWidth, gap = w / N, at = i => gap * (i + 0.5);
    const full = Math.min(64, gap * 0.8), mid = 78, bw = Math.min(46, gap * 0.62), bh = 130, base = mid + bh / 2, wy = base + 52;
    s.setAttribute('viewBox', `0 0 ${w} ${wy + 40}`); s.replaceChildren();
    const id = 'c' + Math.random().toString(36).slice(2), clip = svg('clipPath', { id }, svg('defs', {}, s));
    svg('rect', { x: 0, y: mid - bh / 2 - 8, width: grown && at(SRC) - bw / 2 + (w - at(SRC) + bw / 2) * grown, height: bh + 90 }, clip);

    WORDS.forEach((word, i) => {
      if (i) svg('path', { d: `M${at(i - 1) + bw / 2} ${mid}H${at(i) - bw / 2}`, stroke: ink('sepia'), 'stroke-width': 1.2, opacity: 0.55 }, s);
      svg('path', { d: `M${at(i)} ${base}V${wy - 22}`, stroke: ink('sepia'), 'stroke-width': 1.2, opacity: 0.55 }, s);
      svg('rect', { x: at(i) - bw / 2, y: mid - bh / 2, width: bw, height: bh, rx: 3, fill: ink('card'), stroke: ink('sepia'), 'stroke-width': 1.2 }, s);
      const t = svg('text', { x: at(i), y: wy, 'text-anchor': 'middle', 'font-size': Math.min(21, gap * 0.29) }, s, word);
      if (i === SRC) t.style.fill = BLUE;
    });

    const ends = [], half = v => Math.max(0.6, v * full / 2);
    for (let i = SRC; i < N; i++) ends.push([at(i), half(left[i])]);
    ends.push([w, half(left[N - 1])]);
    const edge = (pts, sign) => pts.slice(1).map(([x, y], i) => {
      const [a, b] = pts[i], m = (a + x) / 2;
      return `C${m} ${mid + sign * b} ${m} ${mid + sign * y} ${x} ${mid + sign * y}`;
    }).join('');
    const g = svg('g', { 'clip-path': `url(#${id})` }, s), [x0, y0] = ends[0], back = [...ends].reverse();
    svg('path', { d: `M${x0} ${mid - y0}${edge(ends, -1)}L${w} ${mid + back[0][1]}${edge(back, 1)}C${x0 - bw * 0.42} ${mid + y0} ${x0 - bw * 0.42} ${mid - y0} ${x0} ${mid - y0}Z`, fill: BLUE, opacity: 0.88 }, g);
    svg('path', { d: `M${at(SRC)} ${mid + y0 - 1}V${wy - 22}`, stroke: BLUE, 'stroke-width': 3 }, s);

    // the bound from the text, gamma^(t-k), as the band's largest possible top edge
    let d = '';
    for (let k = 0; k <= 60; k++) {
      const u = k / 60 * (N - 1 - SRC), y = mid - half(gamma ** u);
      if (y < mid - bh / 2 - 6) break;
      d += `${k ? 'L' : 'M'}${at(SRC + u)} ${y}`;
    }
    svg('path', { d, fill: 'none', stroke: ink('chalk'), 'stroke-width': 1.6, 'stroke-dasharray': '4 4' }, g);

    left.forEach((v, i) => {
      if (i < SRC) return;
      const t = svg('text', { x: at(i), y: wy + 28, 'text-anchor': 'middle', 'font-size': Math.min(17, gap * 0.26) }, s, `${v < 0.01 ? (v * 100).toFixed(1) : Math.round(v * 100)}%`);
      t.style.fill = BLUE; t.style.opacity = clamp((grown * (N - SRC) - (i - SRC)) * 2);
    });
    out.textContent = gamma.toFixed(2);
    const pc = v => v < 0.01 ? (v * 100).toFixed(1) : Math.round(v * 100), are = left[5];
    say.textContent = gamma <= 1 ? `“are” has to agree with “cats”, but only ${pc(are)}% of the reaction to it is left.`
      : `The dashed bound keeps growing, but tanh holds the real signal back: ${pc(are)}% at “are”.`;
  }

  slider.oninput = () => { grown = 1; draw(); };
  draw();
  new ResizeObserver(draw).observe(root);
  new IntersectionObserver((e, o) => {
    if (!e[0].isIntersecting) return;
    o.disconnect();
    if (grown) return;
    const t0 = performance.now();
    (function tick(t) { if (grown < 1) { grown = Math.max(0.001, ease((t - t0) / 2200)); draw(); requestAnimationFrame(tick); } })(t0);
  }, { threshold: 0.6 }).observe(s);
}

document.querySelectorAll('[data-rnn]').forEach(e => (e.dataset.rnn === 'fade' ? fade : read)(e));
