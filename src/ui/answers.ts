// How people answer a law (P4.8, P6.5): refusals first, each in their own words with why?, and what
// weighed. A pure layout of the worker's `AnswerView`. Split from laws.ts (8U Slice 4).
import type { AnswerView } from '../worker/index.ts';
import { el } from './dom.ts';
import { why } from './standingrows.ts';

const GROUPS = [
  ['refuses', 'Refuses'],
  ['grumbles', 'Grumbles'],
  ['obeys', 'Obeys'],
] as const;

/** Answers grouped, refusals first, under a count line. */
export const answerRows = (answers: readonly AnswerView[]): HTMLElement[] => [
  el('p', { class: 'aside' }, `${tally(answers)}. Refusals first.`),
  ...GROUPS.flatMap(([id, name]) => {
    const mine = answers.filter((a) => a.answer === id);
    return mine.length ? [el('p', { class: 'group' }, name), ...mine.map(answerBlock)] : [];
  }),
];

/** "1 refuses, 2 grumble, 2 obey" */
export function tally(answers: readonly AnswerView[]): string {
  const n = (a: AnswerView['answer']) => answers.filter((x) => x.answer === a).length;
  const verb = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`;
  const parts = [
    n('refuses') && verb(n('refuses'), 'refuses', 'refuse'),
    n('grumbles') && verb(n('grumbles'), 'grumbles', 'grumble'),
    n('obeys') && verb(n('obeys'), 'obeys', 'obey'),
  ].filter(Boolean);
  return parts.join(', ');
}

/** One person's answer: name, their words and why?, what weighed, and the lines behind it. */
function answerBlock(a: AnswerView): HTMLElement {
  const block = el('div', {
    class: 'ans',
    'data-line': String(a.why),
    'data-person': String(a.person),
  });
  const say = el('p');
  say.append(`${a.text} `, why(a.why));
  const weighed = el('p', { class: 'w' });
  const text = [
    a.for.length ? `For: ${a.for.join(', ')}.` : '',
    a.against.length ? `Against: ${a.against.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  weighed.append(text);
  for (const l of a.links)
    weighed.append(
      ' ',
      el('button', { type: 'button', class: 'why', 'data-why': String(l.why) }, l.text),
    );
  block.append(el('span', { class: 'who' }, a.name), say, weighed);
  return block;
}
