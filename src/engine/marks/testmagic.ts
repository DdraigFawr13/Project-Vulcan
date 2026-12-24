// Test mode only (V-041: a direct order, refused outside test mode): the magic the P7 Slice 9
// screens show, laid at once so the screen check sees each (V-364: no Gifted was taught in any
// measured run, so real ones are rare). The first grown-up keeps an old torc another covets and
// holds an enchanted tool (the cart's, if they hold none); the next is taken by the Fair Folk for
// a year and a day and has called today's rain; a finished stone circle stands at the tapped tile
// (its rows only: no stones are laid); the first house gets a ward and a raised ox by its door. Nothing is cast, nobody is hurt, no line but the order's.
import { TICKS_PER_DAY, today } from '../core/index.ts';
import { addEntity, alive, moveItem } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { heldBy, itemsOf, toolOf } from '../goods/index.ts';
import { housesOf } from '../build/index.ts';
import type { SystemContext } from '../sim/index.ts';

export function showMagic(
  ctx: SystemContext,
  data: Readonly<Record<string, unknown>>,
  line: number,
): void {
  const { world, content } = ctx;
  const [a, b, c] = alive(world).filter((p) => grown(world, content, p));
  if (!a || !b) return;
  const tick = world.tick;
  const [x, y] = [Number(data['x'] ?? 0), Number(data['y'] ?? 0)];
  const { w, h } = content.works.circle.size;
  addEntity(world, 'bigwork', {
    ...{ kind: 'circle', name: 'the Stone Circle', state: 'done', stage: 2, x, y, w, h },
    ...{ line, ended: line, at: tick },
  });
  addEntity(world, 'skycall', { caller: b.id, kind: 'rain', day: today(world), by: 0, line });
  // The first house with a door gets a ward over it and a raised beast lying by it.
  const home = housesOf(world).find((h) => (h['door'] as number) >= 0 && !h['of']);
  if (home) {
    addEntity(world, 'ward', {
      ...{ house: home.id, against: 'sickness', asker: a.id, carver: b.id, cause: line },
      ...{ asked: line, state: 'carved', line, season: 0, paid: '', ended: 0 },
    });
    addEntity(world, 'raised', {
      ...{ kind: 'beast', of: 0, what: 'A dead ox', by: b.id, home: home.id },
      ...{ until: tick + 28 * TICKS_PER_DAY, line, seen: 0, heard: 0 },
    });
  }
  addEntity(world, 'relic', {
    ...{ kind: 'crown', form: 'torc', holder: a.id, line, source: 'curio', since: tick },
    ...{ envied: -1, stolen: -1, costs: 1, costLine: line, woke: 0 },
  });
  if (c) {
    const until = tick + 84 * TICKS_PER_DAY;
    addEntity(world, 'memory', {
      ...{ person: c.id, memory: content.cunning.relic.envy, until, line, about: a.id },
      ...{ since: tick, first: 0, last: 0, days: 1, mask: 1, fresh: 0, weight: 4 },
    });
  }
  // Their first tool, or the cart's first, given to them to hold (tools are held like beds).
  const tool = heldBy(world, content, a.id)[0] ?? itemsOf(world).find((i) => toolOf(content, i));
  if (tool) moveItem(tool, { state: 'held', owner: a.id });
  if (tool)
    addEntity(world, 'charm', {
      ...{ item: tool.id, caster: b.id, smith: a.id, school: 'fire', rare: 'aura-stone' },
      ...{ part: 'bone', line, season: 0, costs: 1, costLine: line },
    });
  addEntity(world, 'taken', {
    ...{ person: b.id, place: 'deep lake', at: tick, back: tick + 337 * TICKS_PER_DAY, line },
    ...{ path: 0, done: 0 },
  });
  Object.assign(b, { status: 'gone', job: '', what: '', target: -1, work: 0, path: [] });
}
