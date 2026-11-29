// `npm run dark` (6E Slice 1, V-253): game years on each valley with the default levers, and the
// dark paths: each line opened, stage, eased, seen, known and ended, then one row a valley of
// paths opened (by history, luck or the nudge), deepest stage, known and endings. Reads state only;
// about a minute a seed-year; not part of `npm run check` or CI (RULES VR-25).
// `npm run dark -- anvil/1 smoke/2 tallow/1 -- 3`; one valley a process for parallel runs.
import { engine } from './engine.mjs';

const { createSim, createWorld, step, content, renderEvent } = engine;
const args = process.argv.slice(2);
const cut = args.indexOf('--');
const seeds = (cut < 0 ? args : args.slice(0, cut)).filter(Boolean);
const years = cut < 0 ? 3 : Number(args[cut + 1] ?? 3);
const YEAR = 336;

for (const seed of seeds.length ? seeds : ['anvil/1', 'smoke/2', 'tallow/1']) {
  const sim = createSim(content);
  const w = createWorld(sim, seed);
  const names = (id) => w.entities.person.find((p) => p.id === id)?.name ?? `#${id}`;
  const shown = [];
  for (let day = 0; day < YEAR * years; day += 1)
    for (const line of step(w, sim, 24 * 60))
      if (
        line.type.startsWith('dark.') ||
        line.type.startsWith('cell.') ||
        (line.type === 'health.died' && /snow/.test(String(line.data.cause)))
      )
        shown.push(
          `y${Math.floor(day / YEAR) + 1} d${(day % YEAR) + 1}: ${renderEvent(line, sim.templates, names)}`,
        );
  const rows = w.entities.path ?? [];
  const by = (k) => rows.reduce((m, r) => ({ ...m, [r[k]]: (m[r[k]] ?? 0) + 1 }), {});
  console.log(
    `\n${seed}: ${years} years, ${w.entities.person.filter((p) => p.status === 'alive').length} living`,
  );
  for (const s of shown) console.log(`  ${s}`);
  console.log(
    `  paths ${rows.length}: ${JSON.stringify(by('path'))}; opened by ${JSON.stringify(by('how'))}; ` +
      `deepest stage ${Math.max(-1, ...rows.map((r) => r.stage)) + 1}; known ${rows.filter((r) => r.known).length}; ` +
      `ended ${JSON.stringify(by('end'))}`,
  );
}
