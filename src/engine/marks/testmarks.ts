// Test mode only (V-041: a direct order, refused outside test mode): one of each mark on the land
// in a row from the tapped tile east, so the screen check sees each drawn (6E Slice 8, V-329: real
// ones are rare). A gibbet with a shroud hanging, the stocks, a cairn, a carved stone, an outlaws'
// camp and a hermit's cell; nobody is hanged, buried or sent anywhere: the rows name nobody but whom the stone's tale is of.
import { today } from '../core/index.ts';
import { addEntity, alive } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { newStory, noteFirst, taleDef, taleText } from '../tales/index.ts';

/** The tale the stone tells: a wolf went for the one here with the longest name, and everyone tells it
 * as a whole pack. A board of it is made too, on no wall (there is no hall yet); so its page, and the
 * Legends tab, can be opened. Gives the story's id. */
function tellTale(ctx: SystemContext, line: number): number {
  const { world, content } = ctx;
  const folk = alive(world);
  const long = (p: (typeof folk)[number]) => String(p['name']).length;
  const [about] = [...folk].sort((a, b) => long(b) - long(a) || a.id - b.id);
  const def = taleDef(content, 'beast');
  if (!about || !def) return 0;
  const level = def.levels.length - 1;
  const words = JSON.stringify({ name: about['name'], species: 'wolf' });
  const story = newStory(ctx, def, [line, def.truth], words, about.id);
  if (story['young']) return 0;
  const day = today(world);
  for (const p of folk)
    addEntity(world, 'tale', {
      ...{ person: p.id, story: story.id, level, teller: 0, line, heard: day, day },
    });
  noteFirst(story, level, line);
  addEntity(world, 'board', {
    ...{ story: story.id, by: about.id, home: 0, level, text: taleText(content, story, level) },
    ...{ evenings: content.tales.marks.wall.evenings, last: day, line, lost: '', lostLine: 0 },
  });
  return story.id;
}

export function raiseMarks(
  ctx: SystemContext,
  data: Readonly<Record<string, unknown>>,
  line: number,
): void {
  const { world } = ctx;
  const x = Number(data['x'] ?? 0);
  const y = Number(data['y'] ?? 0);
  const tick = world.tick;
  addEntity(world, 'gibbet', { person: 0, x, y, line, hung: tick, down: 0, fell: 0 });
  addEntity(world, 'stocks', { x: x + 1, y, line, used: tick, last: line, fell: 0 });
  addEntity(world, 'grave', {
    ...{ person: 0, x: x + 2, y, by: 0, line, marker: 0, state: 'filled', buried: line },
    ...{ rite: 'cairn', goods: '', worth: 0, young: 0, robbed: 0, robber: 0, found: 0 },
  });
  const story = tellTale(ctx, line);
  addEntity(world, 'stone', { story, x: x + 3, y, line, year: 1 });
  addEntity(world, 'camp', {
    ...{ x: x + 4, y, where: 'test', line, since: tick, food: 0, known: 0, hungry: 0 },
    ...{ raided: 0, poached: 0, helped: 0, joined: 0, tell: [], tellLines: [], told: 0 },
    ...{ toldBy: 0, deeds: '', ended: 0 },
  });
  addEntity(world, 'cell', {
    ...{ person: 0, x: x + 5, y, where: 'test', line, why: 'test', work: 0, built: line },
    ...{ since: tick, ended: tick },
  });
}
