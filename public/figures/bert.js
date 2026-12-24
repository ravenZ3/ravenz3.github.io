// Two figures for the BERT note:
//   <div data-bert="it">    which words "it" can draw on in each kind of model; plays through once, then stays still
//   <div data-bert="mask">  the 80-10-10 rule, drawn at random on a short passage
import { svg, html, ink, clamp, ease, mix, still, GOLD, PALE } from './draw.js';

const WORDS = 'The animal didn’t cross the road because it was too tired'.split(' ');
const N = WORDS.length, ANIMAL = 1, ROAD = 5, IT = 7, END = 10, UMBER = '#4a2a14', AMBER = '#c98c24', TOTAL = 44;

// Who can be seen is exact. How much each word gives is set by hand, to show the idea.
const LEFT = [0.03, 0.36, 0.08, 0.1, 0.03, 0.36, 0.04], RIGHT = [0.1, 0.15, 0.75];
const share = (mode, end) => {
  if (mode === 0) return [...LEFT, 0, 0, 0, 0];
  if (mode === 1) return [...LEFT.map(v => v / 2), 0, ...RIGHT.map(v => v / 2)];
  const w = [0.02, 0.07, 0.05, 0.09, 0.02, 0.07, 0.04, 0, 0.03, 0.05, 0.27];
  w[end === 'tired' ? ANIMAL : ROAD] = 0.36;
  return w;
};

function it(root) {
  const s = svg('svg', { role: 'img', 'aria-label': 'Threads run into the word it from the words each model lets it see' }, root);
  const say = html('p', 'say', root), models = html('div', 'ctl', root), ends = html('div', 'ctl', root);
  const button = (parent, text, run) => { const b = html('button', '', parent, text); b.type = 'button'; b.onclick = () => { touched = true; run(); }; return b; };
  let touched = false, mode = still ? 2 : 0, end = 'tired', grown = still ? 1 : 0, now, from, to, t0 = 0, moving = false, parts;
  const modelButtons = ['Left to right', 'ELMo', 'BERT'].map((name, m) => button(models, name, () => { mode = m; change(); }));
  html('span', '', ends, 'It was too');
  const endButtons = ['tired', 'wide'].map(word => button(ends, word, () => { end = word; change(); }));

  // everything that moves: the shares, how visible each word is, how split "it" is, and what it points to
  const target = () => {
    const animal = mode < 2 ? 0.5 : +(end === 'tired');
    return [...share(mode, end), ...WORDS.map((_, i) => mode === 0 && i > IT ? 0.28 : 1), +(mode === 1), animal, 1 - animal, +(mode < 2)];
  };
  now = target();

  function build() {
    const w = root.clientWidth, tall = w < 520; // on phones the sentence runs down the page
    s.replaceChildren();
    const threads = svg('g', { fill: 'none', 'stroke-width': 1, 'stroke-linecap': 'round' }, s), size = tall ? 19 : Math.min(20, w / 30);
    const words = WORDS.map((word, i) => svg('text', { 'font-size': size }, s, i === END ? end : word));
    const wide = words.map(t => t.getComputedTextLength()), sum = wide.reduce((a, b) => a + b, 0);
    const gap = Math.min(11, (w - sum) / (N - 1)), edge = tall ? w * 0.42 : 158;
    let x = (w - sum - gap * (N - 1)) / 2;
    const at = words.map((t, i) => {
      const a = tall ? 20 + i * 33 : x + wide[i] / 2;
      t.setAttribute('x', tall ? edge : x); t.setAttribute('y', tall ? a + 6 : edge + 22);
      if (tall) t.setAttribute('text-anchor', 'end');
      x += wide[i] + gap;
      return a;
    });
    s.setAttribute('viewBox', tall ? `0 0 ${w} ${at[END] + 20}` : `0 0 ${w} 240`);
    const P = (along, out) => tall ? `${edge + 9 + out} ${along}` : `${along} ${edge - out}`;
    const B = (along, out) => tall ? `${edge - Math.max(...wide) - 8 - out} ${along}` : `${along} ${edge + 32 + out}`;

    const lines = [];
    WORDS.forEach((_, i) => {
      if (i === IT) return;
      const most = Math.ceil(0.4 * TOTAL), side = Math.sign(i - IT), d = Math.abs(at[i] - at[IT]);
      for (let k = 0; k < most; k++) {
        const o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.5;
        const e = svg('path', { pathLength: 1, 'stroke-dasharray': '1 1' }, threads);
        lines.push({ e, i, k, d: split => {
          const a = at[i] + o * 0.8, b = at[IT] + side * split * 7 - o * 0.22, h = d * (tall ? 0.62 : 0.5) + 16 + side * o * 1.1;
          return `M${P(a, 0)}C${P(a, h)} ${P(b, h)} ${P(b, 0)}`;
        } });
      }
    });
    const points = [ANIMAL, ROAD].map(i => {
      const h = Math.abs(at[i] - at[IT]) * (tall ? 0.2 : 0.2) + 14;
      const head = `M${B(at[i] - 4.5, 6)}L${B(at[i], 0)}L${B(at[i] + 4.5, 6)}`; // a small open arrowhead on the word it means
      return svg('path', { d: `M${B(at[IT], 0)}C${B(at[IT], h)} ${B(at[i], h)} ${B(at[i], 0)}${head}`, fill: 'none', stroke: i === ANIMAL ? UMBER : AMBER, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s);
    });
    const seam = svg('path', { d: `M${P(at[IT], -1)}L${P(at[IT], 30)}`, stroke: ink('chalk'), 'stroke-width': 1.4 }, s);
    const ask = svg('text', { 'font-size': 20, 'text-anchor': 'middle', ...(tall ? { x: edge - Math.max(...wide) - 12, y: at[IT] + 24 } : { x: at[IT] + 16, y: edge + 48 }) }, s, '?');
    ask.style.fill = ink('chalk');
    parts = { words, lines, points, seam, ask };
    draw();
  }

  function draw() {
    const { words, lines, points, seam, ask } = parts, split = now[2 * N], animal = now[2 * N + 1], road = now[2 * N + 2], open = now[2 * N + 3];
    const noun = end === 'tired' ? UMBER : AMBER;
    const tint = i => i === ANIMAL ? UMBER : i === ROAD ? AMBER : i === END ? (mode === 2 ? noun : GOLD) : PALE;
    words.forEach((t, i) => { t.style.opacity = now[N + i]; t.style.fill = i === IT && open < 0.5 ? (end === 'tired' ? UMBER : '#a86f12') : ''; t.style.fontWeight = i === IT ? 600 : ''; });
    words[END].textContent = end;
    for (const l of lines) {
      const on = clamp(now[l.i] * TOTAL - l.k);
      l.e.style.opacity = on; if (!on) continue;
      l.e.setAttribute('d', l.d(split)); l.e.setAttribute('stroke', tint(l.i)); l.e.setAttribute('stroke-dashoffset', 1 - grown);
    }
    [animal, road].forEach((v, i) => { points[i].style.opacity = grown * (v < 0.02 ? 0 : 0.35 + 0.65 * v); points[i].setAttribute('stroke-width', 0.8 + 0.9 * v); });
    seam.style.opacity = split * grown; ask.style.opacity = open * grown;
    const line = mode === 0 ? `“it” is built before “${end}” is read. The animal or the road? It can’t tell.`
      : mode === 1 ? `Two halves, glued. Neither one saw both “${end}” and “animal”.`
      : `“${end}” and “${end === 'tired' ? 'animal' : 'road'}” are weighed together, so “it” is the ${end === 'tired' ? 'animal' : 'road'}.`;
    if (say.textContent !== line) say.textContent = line;
    modelButtons.forEach((b, m) => b.setAttribute('aria-pressed', m === mode));
    endButtons.forEach(b => b.setAttribute('aria-pressed', b.textContent === end));
  }

  function change() {
    from = now; to = target(); t0 = performance.now(); grown = 1;
    if (still) { now = to; draw(); return; }
    if (!moving) { moving = true; requestAnimationFrame(tick); }
    draw();
  }
  function tick(t) {
    const q = ease((t - t0) / 800);
    now = to.map((v, i) => mix(from[i], v, q));
    draw();
    if (q < 1) requestAnimationFrame(tick); else moving = false;
  }

  build();
  let width = root.clientWidth;
  new ResizeObserver(() => { if (root.clientWidth !== width) { width = root.clientWidth; build(); } }).observe(root);
  document.fonts?.ready.then(build);
  new IntersectionObserver((e, o) => {
    if (!e[0].isIntersecting) return;
    o.disconnect();
    if (still || touched) return;
    const start = performance.now();
    (function grow(t) { if (touched) return; grown = ease((t - start) / 1400); draw(); if (grown < 1) requestAnimationFrame(grow); })(start);
    [1, 2].forEach(m => setTimeout(() => { if (!touched) { mode = m; change(); } }, 1000 + m * 3600));
  }, { threshold: 0.6 }).observe(s);
}

// ---- the 80-10-10 rule ----
const PASSAGE = 'The animal didn’t cross the road because it was too tired. It lay down in the long grass, watched the cars go by, and waited for the evening. When the road was quiet and the light had gone, it stood up, looked both ways, and walked slowly home.'.split(' ');
const OTHERS = 'piano seven copper laughed window under bread river quickly moon paper sang'.split(' ');
const KINDS = ['mask', 'swap', 'keep'];

function mask(root) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    .live .passage { margin: 0; font: 400 1.1rem/2 var(--text); text-align: left; }
    .live .passage span { transition: color 0.4s, background-color 0.4s; border-radius: 4px; }
    .live .mask { padding: 0.16em 0.4em; background: #8a5a14; color: #fffdf9; font: 0.72em/1 var(--mono); }
    .live .swap { padding: 0.1em 0.3em; background: #4a2a14; color: #fffdf9; }
    .live .keep { padding: 0.1em 0.3em; background: #f0d9a8; }
    .live .tally { justify-content: center; margin: 1rem 0 0.5rem; }
    .live .tally i { display: inline-block; width: 0.6rem; height: 0.6rem; margin-right: 0.4rem; padding: 0; font-size: inherit; border-radius: 3px; }
  ` }));
  const p = html('p', 'passage', root), tally = html('p', 'ctl tally', root), ctl = html('div', 'ctl', root);
  tally.setAttribute('aria-live', 'polite');
  const spans = PASSAGE.map((w, i) => { if (i) p.append(' '); return [html('span', '', p, w), p.appendChild(document.createTextNode(''))]; });
  const seen = { mask: 0, swap: 0, keep: 0 };
  const pick = list => list[Math.floor(Math.random() * list.length)];

  function sample() { // 15% of the words, then a separate 80-10-10 draw for each
    const chosen = new Map();
    while (chosen.size < Math.round(PASSAGE.length * 0.15)) {
      const r = Math.random();
      const i = Math.floor(Math.random() * PASSAGE.length);
      if (!chosen.has(i)) { const kind = r < 0.8 ? 'mask' : r < 0.9 ? 'swap' : 'keep'; chosen.set(i, kind); seen[kind]++; }
    }
    return chosen;
  }
  function show(chosen) {
    spans.forEach(([e, tail], i) => {
      const kind = chosen.get(i), [, word, end] = PASSAGE[i].match(/^(.*?)([.,]?)$/);
      e.className = kind || '';
      e.textContent = kind === 'mask' ? '[MASK]' : kind === 'swap' ? pick(OTHERS) : word;
      e.title = kind ? `The model has to predict “${word}”` : '';
      tail.textContent = end;
    });
    p.style.minHeight = Math.max(parseFloat(p.style.minHeight) || 0, p.offsetHeight) + 'px'; // the page below never jumps up
    const all = seen.mask + seen.swap + seen.keep;
    tally.replaceChildren();
    KINDS.forEach((k, n) => {
      const e = html('span', '', tally); html('i', k, e);
      e.append(`${['Masked', 'Swapped', 'Left alone'][n]} ${Math.round(seen[k] / all * 100)}%`);
    });
    html('span', '', tally, `of ${all} chosen so far`);
  }
  for (const [name, times] of [['Choose again', 1], ['100 more times', 100]]) {
    const b = html('button', '', ctl, name); b.type = 'button';
    b.onclick = () => { let c; for (let i = 0; i < times; i++) c = sample(); show(c); };
  }
  show(sample());
  addEventListener('resize', () => { p.style.minHeight = ''; });
}

document.querySelectorAll('[data-bert]').forEach(e => { e.classList.add('live'); (e.dataset.bert === 'mask' ? mask : it)(e); });
