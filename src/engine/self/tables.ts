// The self tables and their reads (P6.4, V-146, V-156): the roles a person sees themselves in,
// and the life ambition some hold.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const SELF_TABLES: Schemas = {
  /** A role held (self.json): its points when last worked out, what most made it (`why`, words),
   * the line that gave it and when. */
  role: {
    person: 'entity',
    role: 'text',
    points: 'count',
    why: 'text',
    line: 'event',
    since: 'int',
  },
  /** An ambition (one at a time, many in a life, 6U Slice 5): its id, the skill it is about ('' for
   * none), whom it is about (a child, a rival, the one courted; 0 for none), the line that set it,
   * when, 1 once done; `ended` the tick it ended either way (0 while open), `failed` how it failed
   * ('' met or open: `gave-up`, `lost`, `died`, `gone`), its `best` step and when it was `moved`,
   * and `losses` to `about` (the elder's seat); 6U Slice 8: the turn of life it was taken at
   * (`turn`, '' when taken later by chance) and the line that ended it (`end`, 0 open or quiet). */
  ambition: {
    person: 'entity',
    ambition: 'text',
    skill: 'text',
    about: 'entity',
    line: 'event',
    since: 'int',
    done: 'count',
    ended: 'int',
    failed: 'text',
    best: 'int',
    moved: 'int',
    losses: 'count',
    turn: 'text',
    end: 'event',
  },
};

/** The roles `person` holds, strongest first. */
export const rolesOf = (world: WorldState, person: number): EntityRow[] =>
  (world.entities['role'] ?? [])
    .filter((r) => r['person'] === person)
    .sort((a, b) => (b['points'] as number) - (a['points'] as number) || a.id - b.id);

/** Every ambition `person` has held, oldest first. */
export const ambitionsOf = (world: WorldState, person: number): EntityRow[] =>
  (world.entities['ambition'] ?? []).filter((a) => a['person'] === person);

/** Whether ambition row `a` is still open. */
export const openAmbition = (a: EntityRow): boolean => !a['done'] && !a['ended'];

/** The ambition `person` holds now, else the last they held, if any. */
export function ambitionOf(world: WorldState, person: number): EntityRow | undefined {
  const all = ambitionsOf(world, person);
  return all.find(openAmbition) ?? all.at(-1);
}

/** The kinds a person practises a skill for in free time. */
const PRACTISED = new Set(['master', 'learn', 'title']);

export const skillName = (content: EngineContent, skill: string): string =>
  (content.abilities.find((a) => a.id === skill)?.name ?? skill).toLowerCase();

/** An ambition in words: "to make a masterwork in smithing", "to see Aldith wed". */
export function ambitionText(
  content: EngineContent,
  row: EntityRow,
  their = 'their',
  world?: WorldState,
): string {
  const def = content.self.ambitions.find((a) => a.id === row['ambition']);
  const about = world?.entities['person']?.find((p) => p.id === row['about']);
  return (def?.text ?? '')
    .replace('{skill}', skillName(content, row['skill'] as string))
    .replace('{their}', their)
    .replace('{about}', (about?.['name'] as string | undefined) ?? 'someone');
}

/** The skill `person` practises in free time for their ambition, and the line that set it. */
export function practiceOf(
  world: WorldState,
  content: EngineContent,
  person: number,
): { skill: string; line: number } | undefined {
  const a = ambitionOf(world, person);
  const def = a && content.self.ambitions.find((d) => d.id === a['ambition']);
  if (!a || !def || !openAmbition(a) || !PRACTISED.has(def.kind) || !a['skill']) return undefined;
  return { skill: a['skill'] as string, line: a['line'] as number };
}
