// Tales that name a child (P8 Slice 11, V-449): no child's death, hurt or secret is carved on the
// hall wall or has a page of its own (V-250 q6, V-390), so a story notes it as it begins.
import { escape } from '../core/index.ts';
import { people } from '../entity/index.ts';
import { grown, underAge } from '../family/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** Whether `words` (a line's data as JSON) name anyone of the valley who is still a child. */
export function namesChild({ world, content }: SystemContext, words: string): boolean {
  return people(world).some((p) => {
    const name = p['name'] as string;
    if (!name || !words.includes(name)) return false;
    if (grown(world, content, p) && !underAge(world, content, p)) return false;
    return new RegExp(`\\b${escape(name)}\\b`).test(words);
  });
}
