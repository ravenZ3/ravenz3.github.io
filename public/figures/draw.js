// Shared by the live figures in the notes: small SVG and HTML helpers, the golden-brown colours and the controls' look
const css = getComputedStyle(document.documentElement);
export const ink = n => css.getPropertyValue('--' + n).trim();
export const GOLD = '#8a5a14', PALE = '#d9b36a';
export const GILT = [[74, 42, 20], [128, 78, 26], [178, 120, 36], [214, 160, 62]]; // umber to gold, across the threads
export const svg = (name, attrs, parent, text) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  parent?.append(e);
  return e;
};
export const html = (name, cls, parent, text) => {
  const e = document.createElement(name);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
};
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const gilt = t => {
  const u = clamp(t) * (GILT.length - 1), i = Math.min(GILT.length - 2, Math.floor(u));
  return `rgb(${GILT[i].map((c, k) => Math.round(mix(c, GILT[i + 1][k], u - i)))})`;
};
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.head.append(Object.assign(document.createElement('style'), { textContent: `
  .live svg { display: block; width: 100%; overflow: visible; }
  .live text { font-family: var(--head); fill: var(--ink); }
  .live .say { min-height: 1.4em; margin: 0.9rem 0 0.7rem; font: 400 1.12rem/1.4 var(--head); text-align: center; text-wrap: balance; }
  .live .say sub { font-size: 0.7em; line-height: 0; }
  .live .ctl { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.3rem 1.5rem; color: var(--soft); font: 0.89rem/1.5 var(--sans); }
  .live button { padding: 0.3rem 0; border: 0; border-bottom: 1px solid #bfae92; background: none; color: var(--ink); font: inherit; cursor: pointer; }
  .live button:hover { color: var(--chalk); border-color: currentColor; }
  .live button[aria-pressed] { border-color: transparent; color: var(--soft); }
  .live button[aria-pressed=true] { border-color: #8a5a14; color: var(--ink); }
  .live sub { line-height: 0; }
  .live label { display: flex; align-items: center; gap: 0.8rem; }
  .live input { width: min(15rem, 40vw); accent-color: #8a5a14; }
  @media (max-width: 640px) { .live .say { min-height: 2.8em; } }
  .live label span { white-space: nowrap; }
  .live output { min-width: 2.2em; color: var(--ink); font-variant-numeric: tabular-nums; }
` }));
