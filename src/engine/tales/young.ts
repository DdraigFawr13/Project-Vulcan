// A story begins (P8 Slice 11, V-449): its row, with the line its true version began with, and
// whether its words name a child. No child's death, hurt or secret is carved on the hall wall or has
// a page of its own (V-250 q6, V-390).
import { escape, type EntityRow, type TaleDef } from '../core/index.ts';
import { addEntity, entityOf, people, personName } from '../entity/index.ts';
import { grown, underAge } from '../family/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { fillWords, noteFirst } from './tables.ts';

/** Whether `text` names anyone of the valley who is still a child. */
export function namesChild({ world, content }: SystemContext, text: string): boolean {
  return people(world).some((p) => {
    const name = p['name'] as string;
    if (!name || !text.includes(name)) return false;
    if (grown(world, content, p) && !underAge(world, content, p)) return false;
    return new RegExp(`\\b${escape(name)}\\b`).test(text);
  });
}

/** Begins the story of line `event` as tale `def`, first told at `level`: `words` the line's data
 * as JSON, `about` whom it is about (0 for none). */
export function newStory(
  ctx: SystemContext,
  def: Pick<TaleDef, 'id' | 'levels' | 'song'>,
  [event, level]: readonly [number, number],
  words: string,
  about: number,
): EntityRow {
  const id = addEntity(ctx.world, 'story', {
    ...{ tale: def.id, event, words, about, told: 0, first: [], young: 0 },
  });
  const story = entityOf(ctx.world, 'story', id)!;
  noteFirst(story, level, event);
  // A title's `{one}` is whom it is about (titles.ts).
  const one = personName(ctx.world, about, '');
  const said = [...def.levels, ...(def.song ?? [])].map((t) =>
    fillWords(story, t.replaceAll('{one}', one)),
  );
  if (namesChild(ctx, said.join(' '))) story['young'] = 1;
  return story;
}
