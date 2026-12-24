// Fetches Gambetta and Switzer from Fontshare before each build, so the site serves them itself.
// The ITF Free Font License allows self-hosting but not sharing the files through a repository,
// so public/fonts is git-ignored.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';

const FONTS = [
  ['gambetta', '400', 'gambetta-400'],
  ['gambetta', '401', 'gambetta-400-italic'],
  ['gambetta', '500', 'gambetta-500'],
  ['switzer', '400', 'switzer-400'],
  ['switzer', '500', 'switzer-500'],
];
const dir = new URL('../public/fonts/', import.meta.url);
await mkdir(dir, { recursive: true });

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res;
}

await Promise.all(FONTS.map(async ([family, weight, name]) => {
  const file = new URL(`${name}.woff2`, dir);
  if (existsSync(file)) return;
  const css = await (await get(`https://api.fontshare.com/v2/css?f[]=${family}@${weight}`)).text();
  const src = css.match(/url\(['"]?([^'")]+\.woff2)['"]?\)/)?.[1];
  if (!src) throw new Error(`No woff2 found for ${name}`);
  const data = Buffer.from(await (await get(src.startsWith('//') ? `https:${src}` : src)).arrayBuffer());
  if (data.subarray(0, 4).toString() !== 'wOF2') throw new Error(`${name} is not a woff2 file`);
  await writeFile(file, data);
}));
