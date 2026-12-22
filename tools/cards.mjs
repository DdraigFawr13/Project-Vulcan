// `npm run cards` (Phase 8P Slice 2, V-392): the decision cards a valley raises in its first years at
// default (or harsh) laws, with nobody else touching anything. Every open card is answered each
// game hour with its first plate that is not Say nothing (PHASE_8P "Headless checks"). Prints each
// card, then per year: cards raised by kind, held by the limits, and the pausing stops (lines whose
// stop kind defaults to Pause, one per tick) and how many of them carry a card. About a minute a
// valley-year; not part of `npm run check` or CI (RULES VR-25).
// `npm run cards -- smoke/2 tallow/1 -- 1 [harsh]`; one valley a process for parallel runs.
import { engine } from './engine.mjs';

const { createSim, createWorld, step, content, renderEvent, submitCommand, openCards, cardOf } =
  engine;
const args = process.argv.slice(2);
const cut = args.indexOf('--');
const seeds = (cut < 0 ? args : args.slice(0, cut)).filter(Boolean);
const years = cut < 0 ? 1 : Number(args[cut + 1] ?? 1);
const harsh = cut >= 0 && args[cut + 2] === 'harsh';
const YEAR = 336;
const HARSH = {
  'work-hours': 'long',
  rations: 'short',
  strangers: 'closed',
  feasts: 'few',
  punishment: 'stocks',
  'new-ways': 'old',
  lord: 'defiant',
  hearths: 'frugal',
};
const kindOf = new Map(content.events.map((e) => [e.id, e.stop]));
const pauses = new Set(content.stops.filter((s) => s.default === 'pause').map((s) => s.id));

for (const seed of seeds.length ? seeds : ['smoke/2', 'tallow/1']) {
  const sim = createSim(content);
  const w = createWorld(sim, seed);
  if (harsh)
    Object.entries(HARSH).forEach(([law, setting], k) =>
      submitCommand(w, { tick: w.tick + 1 + k, kind: 'setLaw', data: { law, setting } }),
    );
  const names = (id) => w.entities.person.find((p) => p.id === id)?.name ?? `#${id}`;
  const years_ = Array.from({ length: years }, () => ({ stops: new Map(), cards: [] }));
  for (let hour = 0; hour < YEAR * years * 24; hour += 1) {
    const y = years_[Math.floor(hour / 24 / YEAR)];
    for (const line of step(w, sim, 60)) {
      if (!sim.notable(line) || !pauses.has(kindOf.get(line.type) ?? '')) continue;
      const at = y.stops.get(line.tick) ?? { card: false, types: [] };
      at.types.push(line.type);
      at.card ||= line.type === 'card.raised';
      y.stops.set(line.tick, at);
    }
    for (const row of openCards(w)) {
      const card = cardOf(w, content, row);
      const plate = card?.plates.find((p) => p.command);
      if (!card || !plate) continue;
      const line = w.log.find((e) => e.id === card.line);
      y.cards.push(
        `d${(Math.floor(hour / 24) % YEAR) + 1} ${card.kind}: ${card.title} -> ${plate.name}` +
          (line ? ` (${renderEvent(line, sim.templates, names).slice(0, 90)})` : ''),
      );
      submitCommand(w, { tick: w.tick + 1, ...plate.command });
      submitCommand(w, {
        tick: w.tick + 1,
        kind: 'chooseCard',
        data: { card: card.id, plate: plate.id },
      });
    }
  }
  const rows = w.entities.card ?? [];
  console.log(`\n${seed}${harsh ? ' harsh' : ''}: ${years} years`);
  years_.forEach((y, k) => {
    const inYear = rows.filter((r) => Math.floor(r.at / 1440 / YEAR) === k);
    const raised = inYear.filter((r) => r.state !== 'held');
    const by = raised.reduce((m, r) => ({ ...m, [r.kind]: (m[r.kind] ?? 0) + 1 }), {});
    const stops = [...y.stops.values()];
    const withCard = stops.filter((s) => s.card).length;
    for (const c of y.cards) console.log(`  ${c}`);
    console.log(
      `  year ${k + 1}: cards ${raised.length} ${JSON.stringify(by)}, held ${inYear.length - raised.length}; ` +
        `pausing stops ${stops.length}, with a card ${withCard}` +
        ` (${stops.length ? Math.round((100 * withCard) / stops.length) : 0}%)`,
    );
    for (const s of stops.filter((x) => !x.card)) console.log(`    no card: ${s.types.join(', ')}`);
  });
}
