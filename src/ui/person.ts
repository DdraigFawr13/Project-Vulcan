// A person in words (P2.1): the arrival screen's rows and the person panel share these pieces.
// Everything shown comes from the worker's `PersonView`; nothing here decides a rule.
import type { NeedView, PersonView } from '../worker/index.ts';
import { el, whyButton } from './dom.ts';
import { bigFace } from './persontop.ts';

/** What being able in a must-have skill is called on a card; other skills say "good at". */
const ABLE: Readonly<Record<string, string>> = { building: 'can build', cooking: 'can cook' };
/** The words for a person: she, her, her or he, him, his. */
export const they = (p: Pick<PersonView, 'sex'>) =>
  p.sex === 'm'
    ? { they: 'he', them: 'him', their: 'his', Their: 'His' }
    : { they: 'she', them: 'her', their: 'her', Their: 'Her' };

const ableWord = (id: string, name: string): string => ABLE[id] ?? `good at ${name.toLowerCase()}`;

/** "Elf · Gwyllion · 36 · from Hyddog", with the distance when `far`. */
export function whoLine(p: PersonView, far = false): string {
  const from = p.home ? ` · from ${p.home}${far ? `, ${p.homeDays} days ${p.homeDir}` : ''}` : '';
  return `${p.raceName} · ${p.cultureName} · ${p.age}${from}`;
}

/** Skill rows: the name, and a bar filled to the level with a tick at the potential. */
function skillRows(skills: PersonView['skills']): HTMLElement {
  const grid = el('div', { class: 'skills' });
  for (const s of skills) {
    const bar = el('span', {
      class: 'sbar',
      role: 'img',
      'aria-label': `${s.name} ${s.level} of 20, can reach ${s.potential}`,
    });
    bar.append(
      el('i', { style: `width:${s.level * 5}%` }),
      el('b', { style: `left:${s.potential * 5}%` }),
    );
    grid.append(el('span', {}, s.name), bar);
  }
  return grid;
}

const KEY = 'On each bar, the red tick is as far as that skill can grow.';

/** The arrival screen's row for one person: their face, what they do best and are like, and what the
 * band needs that they can do; a tap opens where they are from and how good they are. */
export function personCard(p: PersonView): HTMLElement {
  const card = el('details', { class: 'pcard', 'data-person': String(p.id) });
  const text = el('span');
  const best = p.best.map((s) => s.name).join(', ');
  text.append(
    el('div', { class: 'pname' }, p.name),
    el('div', { class: 'pbest' }, best.charAt(0) + best.slice(1).toLowerCase()),
    el('div', { class: 'ptraits' }, [p.age, ...p.traits.map((t) => t.name)].join(', ')),
  );
  const can = el('span', { class: 'can' });
  for (const id of p.able) {
    const skill = p.skills.find((s) => s.id === id);
    can.append(el('span', {}, ableWord(id, skill?.name ?? id)));
  }
  can.append(el('i', {}, 'more'));
  const row = el('summary');
  row.append(bigFace(p, undefined, 52), text, can);
  const more = el('div', { class: 'pmore' });
  more.append(
    el('div', { class: 'pwho' }, whoLine(p, true)),
    skillRows(p.best),
    el('p', { class: 'key' }, KEY),
  );
  card.append(row, more);
  return card;
}

/** A need or the mood as a bar row (P2.2): the name, the bar with its warning line, the word,
 * and "why?" while it is under the line. Built once, then filled in place by `fillNeed`, so a
 * chain of causes opened under it stays open as the numbers move. */
export function needRow(): HTMLElement {
  const row = el('div', { class: 'need', 'data-line': '0' });
  const bar = el('span', { class: 'sbar', role: 'img' });
  bar.append(el('i'), el('b'));
  const word = el('span', { class: 'n' });
  row.append(el('span'), bar, word, el('span', { class: 'feeds' }));
  return row;
}

export function fillNeed(row: HTMLElement, n: NeedView): void {
  const [name, bar, word, feeds] = [...row.children] as HTMLElement[];
  row.dataset['line'] = String(n.why);
  row.classList.toggle('low', n.low);
  name!.textContent = n.name;
  bar!.setAttribute('aria-label', `${n.name} ${n.share} of 100, warning under ${n.line}`);
  (bar!.children[0] as HTMLElement).style.width = `${n.share}%`;
  (bar!.children[1] as HTMLElement).style.left = `${n.line}%`;
  // What feeds it (beauty, privacy), in words from the worker.
  if (feeds!.textContent !== (n.feeds ?? '')) feeds!.textContent = n.feeds ?? '';
  // Snapshots keep coming while paused, so the word and its "why?" are rebuilt only when they
  // change: a button replaced each snapshot slips out from under a finger mid-tap.
  const shown = n.low ? `${n.word}|${n.why}` : n.word;
  if (word!.dataset['shown'] === shown) return;
  word!.dataset['shown'] = shown;
  word!.textContent = n.low ? `${n.word} ! ` : n.word;
  if (n.low) word!.append(whyButton(n.why));
}
