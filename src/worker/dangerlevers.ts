// What the player can do about each kind of danger (V-440): rows that each name a lever that
// exists, its setting now, and where a tap leads. No lever moves or names one person (V-015, V-041).
// And, once it is over, what might have helped: true facts of that day (q4), each with its lever,
// never a claim that the valley would have won.
import { content } from '../content/index.ts';
import {
  bountyNow,
  densOf,
  dragonAsks,
  dragonOf,
  entityOf,
  safeNamed,
  settingOf,
  standOf,
  toldOf,
  wallsOrdered,
  type EntityRow,
  type Stand,
  type WorldState,
} from '../engine/index.ts';
import type { DangerRow } from './protocol-danger.ts';

type Rows = (world: WorldState, d: EntityRow) => DangerRow[];

const lawOf = (id: string) => content.laws.laws.find((l) => l.id === id)!;

/** Law `id`'s row: its setting now and what that does. */
function law(world: WorldState, id: string, says?: string): DangerRow {
  const now = settingOf(world, content, id);
  return { name: lawOf(id).name, now: now.name, text: says ?? now.about ?? '', tap: { law: id } };
}

/** The bell's row: a tap rings it, or stands it down. */
function bell(world: WorldState, says: string): DangerRow {
  const on = !!world.systems['defence']?.['ring'];
  return {
    ...{ name: 'Bell', now: on ? 'Ringing' : 'Quiet' },
    text: on ? 'Tap to stand it down.' : `Tap to ring it: ${says}`,
    tap: { command: 'ringBell', data: { on: on ? 0 : 1 } },
  };
}

const TO_ARMS = 'those who keep arms go to the trouble, and everyone else goes in.';
const TO_WATER = 'every grown-up who can comes to carry water.';

function safe(world: WorldState): DangerRow {
  const place = safeNamed(world, content, world.systems['defence']?.['safe'] ?? 0);
  return {
    ...{ name: 'Safe place', now: place ? `The ${place.name}` : 'Their homes' },
    ...{ text: 'Where those not keeping arms go at the bell.', tap: { law: 'militia' } },
  };
}

function caves(world: WorldState): DangerRow[] {
  if (!densOf(world).some((d) => d['state'] !== 'empty')) return [];
  const { row } = content.below;
  const now = row.settings.find((s) => s.id === (wallsOrdered(world) ? 'wall' : 'open'))!;
  const text = 'Walled up, a cave lets nothing out, and nothing beyond it can be reached.';
  return [{ name: row.name, now: now.name, text, tap: { build: true } }];
}

/** The dragon's three answers, while it waits for one. */
function answers(world: WorldState): DangerRow[] {
  const d = dragonOf(world);
  if (!dragonAsks(d)) {
    const now = d?.['order'] ? 'Being laid out' : bountyNow(world) ? 'A hunter is sent for' : '';
    return now ? [{ name: 'Our answer', now, text: 'It is given.' }] : [];
  }
  const greedy = d['temper'] === 'greedy';
  return [
    {
      ...{ name: greedy ? 'Its price' : 'A gift', now: 'Not laid out' },
      text: 'Tap to have it laid out on the green, by those who dare.',
      tap: { command: 'layPrice', data: {} },
    },
    ...(bountyNow(world)
      ? []
      : [
          {
            ...{ name: 'A hunter', now: 'None sent for' },
            text: 'Tap to put a price on its head, for a hunter before it comes again.',
            tap: { command: 'setPrice', data: {} },
          },
        ]),
    { name: 'Say nothing', text: 'It takes what it wants, and goes.' },
  ];
}

const LEVERS: Readonly<Record<string, Rows>> = {
  raid: (w) => [law(w, 'tribute'), law(w, 'militia'), bell(w, TO_ARMS)],
  fire: (w) => [bell(w, TO_WATER), law(w, 'hearths')],
  wolves: (w) => [bell(w, TO_ARMS), law(w, 'militia'), safe(w)],
  outbreak: (w) => [law(w, 'sickness')],
  famine: (w) => [
    law(w, 'rations'),
    law(w, 'work-hours', 'Long days give more hours of work, to field and hunt.'),
  ],
  below: (w) => [...caves(w), bell(w, TO_ARMS), law(w, 'militia')],
  dead: (w) => [law(w, 'dead'), bell(w, TO_ARMS), law(w, 'militia')],
  dragon: answers,
};

/** The rows under "What we can do". */
export const leversOf: Rows = (world, d) => LEVERS[d['kind'] as string]!(world, d);

/** What the setting of law `id` was called that day. */
const was = (s: Stand, id: string): string =>
  lawOf(id).settings.find((x) => x.id === s.laws[id])!.name;

const lawFact = (id: string, text: string): DangerRow => ({
  ...{ name: lawOf(id).name, text, tap: { law: id } },
});

const cameIn = (world: WorldState, d: EntityRow): boolean =>
  d['kind'] !== 'raid' ||
  toldOf(world, d).some((t) => ['raid.came', 'raid.stormed'].includes(t['type'] as string));

/** Who kept arms that day, what stood, and whether the bell rang. */
function arms(world: WorldState, s: Stand, d: EntityRow): DangerRow[] {
  const none = s.laws['militia'] === 'none';
  const few = !none && s.arms * 2 < s.able;
  const out: DangerRow[] = [];
  if (none) {
    const post = s.posts ? '' : ', and no guard post is built under that';
    out.push(lawFact('militia', `Nobody kept arms: the Militia law stood at None${post}.`));
  } else if (few) {
    const kept = s.arms ? `${s.arms} of our ${s.able} grown-ups` : 'None of our grown-ups';
    out.push(lawFact('militia', `${kept} kept arms, under ${was(s, 'militia')}.`));
  }
  if (!none && !s.posts)
    out.push({ name: 'Defences', text: 'No guard post stood.', tap: { build: true } });
  // Raiders paid in their camp never came in: there was nothing to ring for.
  if (!d['bell'] && cameIn(world, d))
    out.push({ ...lawFact('militia', 'It was not rung.'), name: 'Bell' });
  return out;
}

const at = (s: Stand, id: string, setting: string, text: string): DangerRow[] =>
  s.laws[id] === setting ? [lawFact(id, text)] : [];

const FACTS: Readonly<Record<string, (world: WorldState, d: EntityRow, s: Stand) => DangerRow[]>> =
  {
    raid: (world, d, s) => [
      ...arms(world, s, d),
      ...(entityOf(world, 'raid', d['of'] as number)?.['temper'] === 'warlike'
        ? at(
            ...([s, 'tribute', 'refuse'] as const),
            'We refused them, under the Tribute law. Raiders who are paid go home without a blow.',
          )
        : []),
    ],
    wolves: (w, d, s) => arms(w, s, d),
    dead: (w, d, s) => [
      ...at(
        ...([s, 'dead', 'bury'] as const),
        'The dead were buried. The burned have nothing left to rise, and stones hold those under a cairn.',
      ),
      ...arms(w, s, d),
    ],
    below: (w, d, s) => [
      ...(s.caves === 'open'
        ? [
            {
              ...{ name: content.below.row.name, tap: { build: true as const } },
              text: 'The caves were left open. A walled cave lets nothing out.',
            },
          ]
        : []),
      ...arms(w, s, d),
    ],
    fire: (world, d, s) => [
      ...(entityOf(world, 'blaze', d['of'] as number)?.['kind'] === 'hearth'
        ? at(s, 'hearths', 'roaring', 'It began at a hearth, with the Hearths law at Roaring.')
        : []),
      ...(toldOf(world, d).some((t) => t['type'] === 'blaze.bell') || d['bell']
        ? []
        : [{ ...lawFact('militia', 'It was not rung for the fire.'), name: 'Bell' }]),
    ],
    outbreak: (_w, _d, s) => [
      ...at(
        ...([s, 'sickness', 'home'] as const),
        'When it began the sick were tended at home, where a catching illness passes to those who sleep in the same room.',
      ),
      ...at(
        s,
        'sickness',
        'away',
        'When it began the sick were sent away, with nobody to nurse them.',
      ),
    ],
    famine: (_w, _d, s) => [
      ...at(s, 'rations', 'full', 'We ate full plates until there was nothing left.'),
      ...(s.laws['work-hours'] === 'long'
        ? []
        : [lawFact('work-hours', `The Work hours law stood at ${was(s, 'work-hours')}.`)]),
    ],
    dragon: (_w, _d, s) =>
      s.price ? [] : [{ name: 'A hunter', text: 'No price was set on its head before it came.' }],
  };

/** At most two true facts of the day `d` struck, for when something was lost. */
export const factsOf: Rows = (world, d) =>
  FACTS[d['kind'] as string]!(world, d, standOf(d)).slice(0, 2);
