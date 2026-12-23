import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error the art tools are plain JavaScript
import { root, walk } from '../lib.mjs';
// @ts-expect-error the art tools are plain JavaScript
import { decodePng } from '../png.mjs';
// @ts-expect-error the art tools are plain JavaScript
import { drawUi } from '../draw-ui.mjs';
import { content } from '../../src/content/index.ts';

// Firelit cloth (docs/UI_STYLE.md, V-397): text reads at 4.5 to 1 on every cloth it is written on,
// measured on the baked weave's lightest thread; the sheets take every colour from tokens.css; the
// baked pieces are what the script draws and stay within their size budget.

const ui = path.join(root, 'src/ui');
const css = readFileSync(path.join(ui, 'tokens.css'), 'utf8');
const tokens = new Map(
  [...css.matchAll(/(--[\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1]!, m[2]!]),
);
const art = (name: string) => readFileSync(path.join(root, `public/art/ui/${name}.png`));

const rgb = (token: string) => {
  const hex = tokens.get(token);
  if (!hex) throw new Error(`no colour token ${token}`);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
};
const light = (c: number[]) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

/** The lightest thread of the weave: how much white it lays over the dye. */
const lightest = (() => {
  const { data } = decodePng(art('weave'));
  let most = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] === 255) most = Math.max(most, data[i + 3]!);
  return most / 255;
})();
const woven = (token: string) => rgb(token).map((v) => v + (255 - v) * lightest);

const DYES = [1, 2, 3, 4, 5, 6, 7].map((n) => `--dye-${n}`);
/** What is written on each cloth. */
const WRITTEN: [string[], string[]][] = [
  [
    ['--plum', ...DYES],
    ['--cream', '--cream-soft', '--ember-text'],
  ],
  [['--plum'], ['--bad-text', '--mood-ok', '--mood-low']],
  [
    ['--button', '--button-page'],
    ['--cream', '--cream-on'],
  ],
  [
    ['--on', '--main'],
    ['--cream-on', '--cream'],
  ],
];
/** Flat grounds with no weave over them. */
const FLAT: [string, string][] = [
  ['--plum-deep', '--cream'],
  ['--bang-ground', '--bang'],
  ['--mood-low', '--night'],
];

describe('Firelit cloth', () => {
  it('writes every text at 4.5 to 1 on every cloth, on its lightest thread', () => {
    const low = WRITTEN.flatMap(([cloths, texts]) =>
      cloths.flatMap((c) => texts.map((t) => [c, t, contrast(woven(c), rgb(t))] as const)),
    )
      .concat(FLAT.map(([c, t]) => [c, t, contrast(rgb(c), rgb(t))] as const))
      .filter(([, , ratio]) => ratio < 4.5)
      .map(([c, t, ratio]) => `${t} on ${c}: ${ratio.toFixed(2)}`);
    expect(low).toEqual([]);
  });

  it('shows seams, threads and knots at 3 to 1 on plum', () => {
    const low = ['--seam', '--mood-ok', '--mood-low', '--mood-bad', '--plain-thread']
      .map((t) => [t, contrast(woven('--plum'), rgb(t))] as const)
      .filter(([, ratio]) => ratio < 3)
      .map(([t, ratio]) => `${t}: ${ratio.toFixed(2)}`);
    expect(low).toEqual([]);
  });

  it('tells moods apart, and sleep from free time, by lightness as well as hue', () => {
    const apart = (a: string, b: string) => contrast(rgb(a), rgb(b));
    expect(apart('--mood-ok', '--mood-low')).toBeGreaterThanOrEqual(1.5);
    expect(apart('--sleep', '--track')).toBeGreaterThanOrEqual(3);
    expect(apart('--sleep', '--plain-thread')).toBeGreaterThanOrEqual(1.5);
  });

  it('keeps colours, faces and tokens in tokens.css', () => {
    const bad: string[] = [];
    for (const file of walk(ui, (f: string) => /\.css$/.test(f))) {
      const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const [, name] of text.matchAll(/var\((--[\w-]+)/g))
        if (
          !css.includes(`${name}:`) &&
          !/^--(depth|bar-h|foot-h|head|picture|wade|bank|beads?|size|faces|dye)$/.test(name!)
        )
          bad.push(`${path.basename(file)}: ${name} is no token`);
      if (path.basename(file) === 'tokens.css') continue;
      // The region map's own drawing keeps its colours until Phase 8U Slice 5.
      for (const [rule] of text.matchAll(/[^{}]+\{[^{}]*\}/g))
        if (
          /#[0-9a-f]{3,8}\b(?=[^{}]*\})|rgba?\(|\bserif\b|system-ui|monospace|gentium|almendra/i.test(
            rule.slice(rule.indexOf('{')),
          )
        )
          if (!rule.trim().startsWith('.rmap')) bad.push(`${path.basename(file)}: ${rule.trim()}`);
    }
    expect(bad).toEqual([]);
  });

  it('sews a picture for every good the stores keep', () => {
    const drawn = Object.keys(drawUi()).filter((k) => k.startsWith('ui.good-'));
    expect(drawn.sort()).toEqual(content.work.stock.map((s) => `ui.good-${s.good}`).sort());
  });

  it('loads the pieces the script draws, 150 KB at most', () => {
    let bytes = 0;
    for (const [name, image] of Object.entries<{ data: Uint8Array }>(drawUi())) {
      const png = art(name.slice(3));
      bytes += png.length;
      expect(Buffer.compare(decodePng(png).data, image.data), name).toBe(0);
    }
    expect(bytes).toBeLessThanOrEqual(150 * 1024);
  });
});
