// The Skills page of one person (P2.5, 8U Slice 5): the gift, new ways and traits, then each skill
// best first as a row of sewn squares, filled to its level and hollow as far as it can go, with
// what practice has done towards the next. It shows the snapshot; nothing here is a lever (V-015).
import type { PersonView, WalkerView } from '../worker/index.ts';
import { el } from './dom.ts';
import { giftRows } from './giftrows.ts';
import { they } from './person.ts';
import { personWayRows } from './waysrows.ts';

type Skill = WalkerView['skills'][number];

/** Levels only: practice moves every few minutes of work, and each redraw replaces the page. */
export const skillsKey = (w: WalkerView | undefined): string =>
  JSON.stringify([w?.skills.map((s) => s.level), w?.ways, w?.gift]);

function stitches(s: Skill): HTMLElement {
  const row = el('div', { class: 'stitches', 'data-skill': s.id });
  const sewn = el('span', { class: 'sewnrow', role: 'img' });
  sewn.setAttribute('aria-label', `${s.name} ${s.level} of 20, can reach ${s.potential}`);
  for (let i = 0; i < Math.max(s.level, s.potential); i += 1)
    sewn.append(el('i', i < s.level ? { class: 'on' } : {}));
  row.append(el('b', {}, s.name), sewn, el('span', { class: 'n' }, String(s.level)));
  return row;
}

export function skillsRows(p: PersonView, w: WalkerView | undefined): HTMLElement[] {
  const skills: Skill[] = [...(w?.skills ?? p.skills.map((s) => ({ ...s, practice: 0 })))];
  skills.sort((a, b) => b.level - a.level || b.potential - a.potential);
  const practice = skills
    .filter((s) => s.practice > 0 && s.level < s.potential)
    .map((s) => `${s.name}: ${s.practice}% of the way to ${s.level + 1}, from practice.`);
  return [
    ...giftRows(w?.gift),
    el('p', {}, `Trade: ${p.trade}${p.known === p.trade ? ` · brought from ${p.home}` : ''}`),
    ...personWayRows(w?.ways),
    ...skills.map(stitches),
    el(
      'p',
      { class: 'aside' },
      `Hollow stitches: how far ${they(p).they} can go. Skills rise with use.`,
    ),
    ...practice.map((text) => el('p', { class: 'aside' }, text)),
    ...p.traits.map((t) => {
      const row = el('div', { class: 'prow trait' });
      row.append(el('b', {}, t.name), el('span', {}, t.description));
      return row;
    }),
  ];
}
