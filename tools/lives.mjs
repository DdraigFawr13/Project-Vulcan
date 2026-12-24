// `npm run life -- <seed>` (Phase 8P Slice 6, V-420): a game with no input, then every life as its
// page tells it, and for each of the dead who would come next at that hour. `--days 336` sets how
// long, `--save <file>` keeps the world, `--from <file>` reads one kept. Reads state only.
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize, serialize } from 'node:v8';
import { engine } from './engine.mjs';

const { createSim, createWorld, step, content, lifeStory, nextAfter, mostToTell } = engine;
const args = process.argv.slice(2);
const opt = (name) => {
  const at = args.indexOf(name);
  return at < 0 ? undefined : args.splice(at, 2)[1];
};
const days = Number(opt('--days') ?? 336);
const [save, from] = [opt('--save'), opt('--from')];
const seed = args[0] ?? 'anvil/1';
const sim = createSim(content);
const w = from ? deserialize(readFileSync(from)) : createWorld(sim, seed);
const nameOf = (id) => w.entities.person.find((p) => p.id === id)?.name;
const next = [];
const ofDead = new Set();
const lost = (p) => ['dead', 'buried', 'gone'].includes(p.status);

for (let h = 0; !from && h < days * 24; h += 1) {
  step(w, sim, 60);
  for (const p of w.entities.person.filter((q) => lost(q) && !ofDead.has(q.id))) {
    ofDead.add(p.id);
    next.push([p.name, nextAfter(w, content, p.id)]);
  }
}
if (save) writeFileSync(save, serialize(w));

console.log(`# ${seed}, day ${Math.floor(w.tick / 1440)}\n`);
let count = 0;
for (const p of w.entities.person) {
  const life = lifeStory(w, content, p.id);
  if (!life) continue;
  count += life.count;
  console.log(`## ${p.name} (${p.status}), ${life.count} moments\n${life.opening.text}`);
  for (const s of life.seasons) {
    const more = s.all > s.told.length ? ` (and ${s.all - s.told.length} more)` : '';
    console.log(`  ${content.calendar.seasons[s.season]}, year ${s.year}${more}`);
    for (const m of s.told) console.log(`    day ${Math.floor(m.tick / 1440)}: ${m.text}`);
  }
  console.log('');
}
for (const [name, list] of next)
  console.log(`After ${name}: ${list.map((n) => `${nameOf(n.person)}, ${n.why}`).join(' | ')}`);
const most = mostToTell(w, content).map((r) => `${nameOf(r.person)} ${r.moments.length}`);
const kb = (x) => (JSON.stringify(x).length / 1024).toFixed(1);
console.log(
  `\nMost to tell: ${most.join(', ')}. ${count} moments, ${kb(w.entities.life)} KB of rows`,
);
console.log(`save ${kb(w)} KB, kept lines ${kb(w.stubs)} KB`);
