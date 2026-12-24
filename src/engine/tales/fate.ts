// The end of a story: a tale copies the words of what happened when it happened, so one
// whose wound or sickness later killed them would still be told as if they lived. Each hour, before
// anyone sings or tells, a story whose event killed someone it names is marked with who (`dead` in
// its words), and from then on every version ends in the death (`ended`). Only the health lines
// between the death and the event are walked: a death long after, of something else, changes nothing.
import type { EntityRow, WorldState } from '../core/index.ts';
import { tableOf } from '../entity/index.ts';
import { recordOf } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';

type Words = Record<string, string | number>;

/** The lines that killed `person`: what the death `line` cites, back through their own health
 * lines (the fever, the wound, the sickness) to what gave it. */
function killedBy(world: WorldState, person: number, line: number): Set<number> {
  const found = new Set<number>();
  const next = [line];
  for (let id = next.pop(); id !== undefined; id = next.pop()) {
    const e = recordOf(world, id);
    if (!e || !('causes' in e) || !e.type.startsWith('health.') || e.actors[0] !== person) continue;
    for (const c of e.causes) if (!found.has(c)) next.push(c);
    for (const c of e.causes) found.add(c);
  }
  return found;
}

/** Marks each story whose event killed the one it is about, or the other it names. */
export function markDeaths(ctx: SystemContext): void {
  const { world } = ctx;
  const stories = tableOf(world, 'story');
  for (const body of tableOf(world, 'body')) {
    if (!body['died']) continue;
    const person = body['person'] as number;
    const by = killedBy(world, person, body['died'] as number);
    const name = tableOf(world, 'person').find((p) => p.id === person)?.['name'];
    for (const s of stories) {
      if (!by.has(s['event'] as number)) continue;
      const words = JSON.parse(s['words'] as string) as Words;
      if (words['dead'] || (words['name'] !== name && words['other'] !== name)) continue;
      s['words'] = JSON.stringify({ ...words, dead: name });
    }
  }
}

/** Who a story's event killed, if anyone. */
export const deadOf = (story: EntityRow): string =>
  String((JSON.parse(story['words'] as string) as Words)['dead'] ?? '');

/** What happened, ended by the death: "A wolf went for Bran, who died of it." */
export function ended(text: string, dead: string): string {
  const said = text.replace(/\.$/, '');
  if (said.endsWith(` ${dead}`)) return `${said}, who died of it.`;
  return `${said}, and ${said.startsWith(`${dead} `) ? '' : `${dead} `}died of it.`;
}
