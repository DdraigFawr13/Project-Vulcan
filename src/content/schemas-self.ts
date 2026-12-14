// Shape of Vulcan's self file (src/content/data/self.json, P6.4, V-146, V-156): the roles a person
// can see themself in, what makes each, and the life ambitions some hold.
import { bool, list, map, num, obj, oneOf, opt, ref, str } from './schema';
import { count, id, text } from './schema-fields';

const AMBITION_KINDS = [
  ...['master', 'learn', 'house', 'marry', 'child', 'larder'],
  ...['childWed', 'elder', 'title', 'outlive', 'tale', 'lord'],
] as const;

export const SELF_SCHEMAS = {
  self: obj({
    // A role is held from `at` points, at most `most` of them; a held role gives way only to one
    // `keep` points stronger. Each `skillStep` levels of the best listed skill is a point; only a
    // heavy or lasting memory counts. Roles are worked out daily at `hour`.
    at: num({ min: 1 }),
    most: num({ min: 1 }),
    keep: count,
    skillStep: num({ min: 1 }),
    hour: num({ min: 0, max: 23 }),
    roles: list(
      obj({
        id,
        name: text,
        traits: map(num(), 'traits'),
        memories: map(num(), 'memories'),
        skills: opt(list(str())),
        beliefs: opt(map(num())),
        // Points for having come as a newcomer, and for refusing a law now.
        newcomer: opt(num()),
        refused: opt(num()),
      }),
    ),
    // Every `checkDays` someone with none takes up one that fits at `chance` per cent; those who
    // practise do so a minute in every `every` of their free time; done, they gain `memory`.
    ambition: obj({
      checkDays: num({ min: 1 }),
      chance: num({ min: 0, max: 100 }),
      every: num({ min: 1 }),
      memory: ref('memories'),
      giveUpDays: num({ min: 1 }),
      waitDays: count,
      gaveUp: ref('memories'),
      lost: ref('memories'),
      rival: ref('memories'),
      losses: num({ min: 1 }),
      larder: num({ min: 1 }),
      tale: num({ min: 1 }),
      goneDays: num({ min: 1 }),
    }),
    // `master`: best of `skills` at `from` or more, with potential for `to`, done at `to`;
    // `learn`: a skill of `skills` with potential `from` or more and level under `under`, done at `to`;
    // `house`: no house of their own yet, done when one stands.
    turns: obj({ grown: str(), married: str(), child: str(), widowed: str(), old: str() }),
    gone: str(),
    // How an ambition was taken, for the Memories tab (6U Slice 8): by turn, `later` by chance,
    // `arrival` as a founder or newcomer.
    taken: obj({
      ...{ grown: str(), married: str(), child: str(), widowed: str(), old: str() },
      ...{ later: str(), arrival: str() },
    }),
    ambitions: list(
      obj({
        id,
        text,
        kind: oneOf(...AMBITION_KINDS),
        when: oneOf('grown', 'married', 'child', 'widowed', 'old'),
        patient: opt(bool()),
        missing: str(),
        lost: opt(str()),
        skills: opt(list(str())),
        from: opt(count),
        under: opt(count),
        to: opt(count),
        // How close, for the Memories tab: {skill}, {best}, {to}, {larder}, {tale}.
        near: opt(str()),
      }),
    ),
    // Hard years and the lord's demands (V-318 q3): the lines that strike (`events`, or turning
    // points of `turning` kinds), the kinds struck, the days with no step closer (`stale`).
    blows: list(
      obj({
        id,
        events: list(text),
        turning: opt(list(str())),
        kinds: list(oneOf(...AMBITION_KINDS)),
        stale: num({ min: 1 }),
        missing: str(),
      }),
    ),
    // A rival gets there first (V-318 q3): who counts as one, and how it was lost.
    rivals: obj({
      kinds: list(oneOf(...AMBITION_KINDS)),
      memories: list(ref('memories')),
      why: str(),
    }),
  }),
};
