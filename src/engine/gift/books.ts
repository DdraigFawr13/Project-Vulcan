// Books of a school (P7 Slice 2 part 2, V-330 defaults): the schoolroom's scribe writes a taught
// Gifted's spells as a book of their school, as with a trade book (teach books.ts asks
// `schoolBookFor` before a trade master). A taught Gifted of that school reads it at the
// schoolroom in their free time; `learn.bookDays` days of reading give the next spell the book
// holds, with a line naming the book. Nobody else learns from it.
import { today, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { alive, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { bookName, READ } from '../teach/index.ts';
import { learnt } from './learn.ts';
import { nextSpell, rowOf, spellsOf } from './tables.ts';

type Ctx = { world: WorldState; content: EngineContent };

const schoolBooks = (world: WorldState): EntityRow[] =>
  (world.entities['book'] ?? []).filter((b) => b['school'] && b['state'] !== 'lost');

/** The taught Gifted whose spells the scribe would write next: grown, of the valley, not the
 * scribe, whose school has no book (kept or being written) with as many spells; most first. */
export function schoolBookFor(ctx: Ctx, scribe: EntityRow) {
  const { world, content } = ctx;
  const books = schoolBooks(world);
  const wants = alive(world).flatMap((p) => {
    const g = rowOf(ctx, p.id);
    const spells = g ? spellsOf(g) : [];
    const has = books.some(
      (b) => b['school'] === g?.['school'] && spellsOf(b).length >= spells.length,
    );
    const writes = p.id !== scribe.id && !p['stranger'] && grown(world, content, p);
    return g && spells.length && writes && !has
      ? [{ p, school: g['school'] as string, spells }]
      : [];
  });
  return wants.sort((a, b) => b.spells.length - a.spells.length || a.p.id - b.p.id)[0];
}

/** Whether reading `book` could teach `p`: a book of their school holding their next spell, and
 * they already taught (a book gives later spells, never the first). */
export function readsSchool(ctx: Ctx, p: EntityRow, book: EntityRow): boolean {
  const g = rowOf(ctx, p.id);
  const next = g?.['taught'] ? nextSpell(ctx.content, g) : undefined;
  return !!next && g!['school'] === book['school'] && spellsOf(book).includes(next.id);
}

/** Each hour: a day of reading for each taught Gifted at their school's book; enough days, and
 * the next spell. */
export function bookHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  const day = today(world) + 1;
  for (const g of world.entities['gift'] ?? []) {
    if (!g['taught'] || g['readDay'] === day) continue;
    const p = personOf(world, g['person'] as number);
    const at = p?.['job'] === READ ? p['target'] : undefined;
    const book = schoolBooks(world).find((b) => b.id === at);
    if (!p || !book || !readsSchool(ctx, p, book)) continue;
    Object.assign(g, { read: (g['read'] as number) + 1, readDay: day });
    if ((g['read'] as number) < content.gift.learn.bookDays) continue;
    g['read'] = 0;
    const by = { id: book['master'] as number, name: bookName(world, content, book) };
    learnt(ctx, g, p, { ...by, cite: book['line'] as number }, nextSpell(content, g)!.id);
  }
}
