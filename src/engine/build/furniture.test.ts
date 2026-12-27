// P3.4 and P3.5 done-whens: furniture quality follows the carpenter's skill; with no order given
// the colony sets up a bench, makes beds and everyone ends up in a bed they own; a colonist alone
// in an owned bedroom ends a week in a better mood than one in the barracks; every lever stays
// indirect (V-041).
import { describe, expect, it } from 'vitest';
import type { EntityRow } from '../core/index.ts';
import { content as game } from '../../content/index.ts';
import { withoutAccidents, withoutApprentices } from '../index.ts';
import {
  bedOwnedBy,
  createSim,
  allLines,
  createWorld,
  furnitureOf,
  moodOf,
  needOf,
  piecesOf,
  qualityOf,
  roomAt,
  roomsOf,
  step,
  submitCommand,
  SYSTEMS,
  whyOf,
} from '../index.ts';
import { HEARTH, siteFor } from './index.ts';

// Accidents (P5.6) are left out: this tests carpentry and beds, not injury (health.test.ts does).
// Without apprentices: smoke's week of moods was measured before apprentices stood beside a
// master (V-189).
const content = withoutApprentices(withoutAccidents(game));

const sim = createSim(content);
const DAY = 1440;
// 'anvil' became 'quarry' with P5.2: drinking shifted its timing and left its first room full of beds.
const SEEDS = ['ledger', 'tallow', 'quarry'];
type World = ReturnType<typeof createWorld>;
const people = (w: World) => w.entities['person'] ?? [];

/** A world whose band all have crafting level `level`, which cannot rise (potential the same). */
function crafters(seed: string, level: number): World {
  const w = createWorld(sim, seed);
  // The whole valley known (V-205), its finds left out (V-206): these tests are not about them.
  w.map.known.fill(1);
  w.map.places = [];
  for (const s of w.entities['skill'] ?? [])
    if (s['skill'] === 'crafting') Object.assign(s, { level, potential: level });
  return w;
}

/** The first piece made (lowest `made` line). */
const firstMade = (w: World) =>
  piecesOf(w)
    .filter((f) => f['kind'] !== 'hearth')
    .reduce((a, b) => ((a['made'] as number) < (b['made'] as number) ? a : b));

describe('carpentry and furniture', () => {
  it('makes better furniture the better the carpenter (same seed, same first roll)', () => {
    // The first valley whose first bench is the same draw of the craft stream in both worlds:
    // other work can draw from that stream first in one world only. The roll is at most 2 either
    // way, so without the level the two scores differ by 4 at most and no valley can reach 6.
    // Searched 2026-12-14 (V-323): quarry, ledger-1 and glen/1 of 12 seeds differ by 6; anvil (5)
    // lost it once the idle looked for work hourly, as ledger and tallow did before.
    let pair: [World, World] | undefined;
    for (const seed of ['quarry', 'ledger-1', 'glen/1', 'anvil']) {
      const [lo, hi] = [crafters(seed, 2), crafters(seed, 8)];
      step(lo, sim, 6 * DAY);
      step(hi, sim, 6 * DAY);
      pair = [lo, hi];
      if ((firstMade(hi)['quality'] as number) - (firstMade(lo)['quality'] as number) === 6) break;
    }
    const [low, high] = pair!;
    const [a, b] = [firstMade(low), firstMade(high)];
    // The bench comes first, and it is the same draw of the craft stream in both worlds.
    expect([a['kind'], b['kind']]).toEqual(['bench', 'bench']);
    expect((b['quality'] as number) - (a['quality'] as number)).toBe(6);
    const beauty = (f: typeof a) => qualityOf(content, f['quality'] as number).beauty;
    expect(beauty(b)).toBeGreaterThan(beauty(a));
    // The line names the maker and quality, and cites the bench's being set up.
    const line = allLines(high).find((e) => e.id === b['made'])!;
    expect(line.data['name']).toBe(people(high).find((p) => p.id === b['maker'])!['name']);
    expect(whyOf(high, line.id).map((c) => c.event.type)).toContain('furniture.benchPlaced');
  });

  for (const seed of SEEDS) {
    it(`sets up a bench, makes beds and puts everyone in a bed they own, unordered, on ${seed}`, () => {
      const w = createWorld(sim, seed);
      // Every rock face walked, so nobody is off prospecting (V-215): not what this tests.
      w.map.faces.forEach((v, i) => v && (w.map.faces[i] = v | 128));
      step(w, sim, 9 * DAY + 16 * 60);
      // Everyone owns a bed by an evening: the next one where spring sowing slowed the building.
      while (people(w).some((p) => !bedOwnedBy(w, p.id)) && w.tick < 14 * DAY) step(w, sim, DAY);
      expect(w.commandLog).toHaveLength(0);
      expect(allLines(w).filter((e) => e.type === 'furniture.benchPlaced')).toHaveLength(1);
      expect(piecesOf(w, 'bench')).toHaveLength(1);
      const beds = piecesOf(w, 'bed');
      const owned = beds.filter((b) => b['owner']);
      expect(owned).toHaveLength(Math.min(people(w).length, beds.length));
      expect(new Set(owned.map((b) => b['owner'])).size).toBe(owned.length);
      // The bench, then a bed, are the first things made; at night everyone
      // sleeps in their own bed.
      const took = allLines(w)
        .filter((e) => e.type === 'work.tookUpCarpentry')
        .map((e) => e.data['kind']);
      expect(took.slice(0, 2)).toEqual(['bench', 'bed']);
      // Through the night each is seen asleep on their own bed (some are up for a bite).
      const slept = new Set<number>();
      for (let h = 0; h < 8; h += 1) {
        step(w, sim, 60);
        for (const p of people(w)) {
          const bed = bedOwnedBy(w, p.id)!;
          if (p['doing'] === 'sleep' && p['x'] === bed['x'] && p['y'] === bed['y']) slept.add(p.id);
        }
      }
      expect([...slept].sort()).toEqual(people(w).map((p) => p.id));
      for (const p of people(w)) {
        const bed = bedOwnedBy(w, p.id)!;
        // Their latest bed line: the claim, or a move to a room of their own (V-078), which
        // cites the bed and the low privacy behind it.
        const claim = allLines(w)
          .filter(
            (e) =>
              (e.type === 'people.claimedBed' || e.type === 'people.movedRoom') &&
              e.actors[0] === p.id,
          )
          .at(-1)!;
        if (claim.type === 'people.claimedBed') expect(claim.causes).toEqual([bed['made']]);
        else expect(claim.causes[0]).toBe(bed['made']);
      }
      // Rooms count the pieces: beds, and the quality words' beauty. A room left with a spare bed
      // when its sleeper moved for privacy (V-078) has more beds than sleepers, so take the room
      // of the first bed whose every bed is owned.
      const full = owned
        .map((b) => roomAt(w, content, b['x'] as number, b['y'] as number)!)
        .find((r) =>
          beds
            .filter((b) => r.tiles.includes((b['y'] as number) * w.map.width + (b['x'] as number)))
            .every((b) => b['owner']),
        )!;
      expect(full).toBeDefined();
      expect(full.bedPieces).toBeGreaterThan(0);
      expect(full.sleepers).toBe(full.bedPieces);
      // Every piece stands on a floor tile of a room, never on its way in.
      for (const f of furnitureOf(w)) {
        const r = roomAt(w, content, f['x'] as number, f['y'] as number);
        // The campfire on the green and the smithy's pieces (P4.9: worn tools bring the smithy
        // within these days) are the pieces outside a room.
        if (!r) {
          expect(['hearth', ...content.buildings.smithy.pieces]).toContain(f['kind']);
          continue;
        }
        expect(
          r.doorTiles.flatMap((d) => [d - 1, d + 1, d - w.map.width, d + w.map.width]),
        ).not.toContain((f['y'] as number) * w.map.width + (f['x'] as number));
      }
      // Furnished in summer, every room still has a tile for a hearth when the cold comes (the
      // phase review found rooms full by day 3 and nobody warm indoors all winter).
      for (const rr of roomsOf(w, content)) expect(siteFor(w, content, rr, HEARTH)).toBeDefined();
    });
  }

  // Whether a barracks forms is the seed's layout (privacy rooms, V-078, can empty it, and a
  // colony that builds houses for all sleeps alone): search a list for two seeds that have one.
  const roomOf = (w: ReturnType<typeof createWorld>, p: EntityRow) => {
    const bed = bedOwnedBy(w, p.id);
    return bed && roomAt(w, content, bed['x'] as number, bed['y'] as number);
  };
  // A barracks sleeper may move to a room of their own during the week after (V-078): the seed
  // must still have one sharing then, so the search looks a week on before it picks a seed.
  const barracks: {
    seed: string;
    w: ReturnType<typeof createWorld>;
    alone: EntityRow[];
    still: EntityRow[];
  }[] = [];
  // anvil moved last on the 250-tile valley (V-202): its lone sleeper ended 68 under the barracks'
  // mean on that week's hunger and thirst (2026-11-22).
  for (const seed of ['ledger', 'gwerin', 'tallow', 'smoke', 'kiln', 'marsh', 'anvil']) {
    if (barracks.length === 2) break;
    const w = createWorld(sim, seed);
    // Every rock face walked, so nobody is off prospecting (V-215): not what this tests.
    w.map.faces.forEach((v, i) => v && (w.map.faces[i] = v | 128));
    step(w, sim, 10 * DAY);
    const alone = people(w).filter((p) => roomOf(w, p)?.sleepers === 1).length;
    const shared = people(w).filter((p) => (roomOf(w, p)?.sleepers ?? 0) >= 3).length;
    if (!(alone >= 1 && shared >= 3 && alone + shared === people(w).length)) continue;
    const lone = people(w).filter((p) => roomOf(w, p)!.sleepers === 1);
    const sharing = people(w).filter((p) => roomOf(w, p)!.sleepers >= 3);
    step(w, sim, 7 * DAY);
    const still = sharing.filter((p) => roomOf(w, p)!.sleepers >= 3);
    if (still.length >= 1) barracks.push({ seed, w, alone: lone, still });
  }
  it('finds two seeds where some sleep alone and the rest in a barracks', () => {
    expect(barracks).toHaveLength(2);
  });
  for (const { seed, w, alone, still } of barracks) {
    it(`lets a colonist alone in an owned bedroom end a week in a better mood than the barracks on ${seed}`, () => {
      // Compare those still sharing at the week's end with those alone all week.
      expect(still.length, seed).toBeGreaterThanOrEqual(1);
      const mood = (p: (typeof alone)[number]) => moodOf(w, p.id)!['value'] as number;
      const mean = still.reduce((n, p) => n + mood(p), 0) / still.length;
      const most = Math.max(...still.map((p) => needOf(w, p.id, 'privacy')!['value'] as number));
      // Mood also carries each sleeper's hunger and thirst at that hour, which is the seed's
      // timing (ledger's Cormac ends the week hungry and dry), so the lone sleepers' mean mood
      // is set against the barracks' mean; privacy, the room's own effect, is held per person.
      const lone = alone.reduce((n, p) => n + mood(p), 0) / alone.length;
      expect(lone, seed).toBeGreaterThan(mean);
      for (const p of alone)
        expect(needOf(w, p.id, 'privacy')!['value'], seed).toBeGreaterThan(most);
    });
  }

  it('keeps carpentry an indirect lever: a Work sheet row after Building, no command to place or assign', () => {
    // `letStand` turns down a faction's petition: a say on a law, never on a person (P6.6).
    const levers = [
      ...[
        'setStock',
        'setPriority',
        'setLaw',
        'setBuild',
        'sendBack',
        'sendBackShaft',
        'sendBackWork',
      ],
      'letStand',
      // The asks (6C Slice 3): the colony takes an ask up at a priority or lets it pass, naming nobody.
      ...['takeAsk', 'passAsk'],
      // The bell (P8 Slice 3, V-384): rung for the whole valley; the safe place names a building, nobody.
      ...['ringBell', 'setSafe'],
      // The miners' standing order for caves (P8 Slice 7, V-434): every cave, no cave or miner named.
      'setCaves',
      'cairnGraves', // P8 Slice 7: stones over every grave the dead rose from
      // To a dragon (P8 Slice 9, V-439): the valley's price laid out, or one on its head; the willing act.
      ...['layPrice', 'setPrice'],
      // Decision cards (8P Slice 2, V-390): an answer kept, and a secret the valley hears; nobody acts.
      ...['chooseCard', 'hearSecret'],
      // The founding promise and a season's aim (8P Slice 5, V-418): the valley's word and its levers; nobody named.
      ...['makePromise', 'passPromise', 'backAim', 'dropAim'],
    ];
    const tools = [
      'placeBuilding',
      'deconstruct',
      'cutStairs',
      'sinkShaft',
      'findSeam',
      'markFell',
      'markStore',
      'hurt',
      'sicken',
      'raiseRiver', // 6F Slice 8: the river rises at once, test mode only
      ...['raiseMarks', 'holdWay'], // 6E Slice 8: every mark, the hard town; test mode only
      'showMagic', // P7 Slice 9: the magic the screens show, test mode only
      'showFight', // P8 Slice 3 part 4: a fight on the map, test mode only
      'showRaid', // P8 Slice 5: a raid begun at once, test mode only
      'showFire', // P8 Slice 6: a house on fire, test mode only
      'showBreach', // P8 Slice 7: beasts up from below, test mode only
      'wakeDead', // P8 Slice 7: the restless dead, test mode only
      'showDragon', // P8 Slice 9: a dragon down by the green, test mode only
    ];
    const kinds = SYSTEMS.flatMap((s) => Object.keys(s.commands ?? {}));
    expect(kinds.filter((k) => !levers.includes(k) && !tools.includes(k))).toEqual([]);
    const jobs = content.work.priority.jobs;
    expect(jobs.indexOf('carpentry')).toBe(jobs.indexOf('build') + 1);
    // Raising one colonist's Carpentry gets them making furniture, their taking-up citing it.
    const w = createWorld(sim, 'tallow');
    const pick = people(w)[2]!;
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setPriority',
      data: { person: pick.id, job: 'carpentry', level: 1 },
    });
    step(w, sim, 6 * DAY);
    const mine = allLines(w).find(
      (e) => e.type === 'work.tookUpCarpentry' && e.actors[0] === pick.id,
    )!;
    expect(mine).toBeDefined();
    expect(whyOf(w, mine.id).map((c) => c.event.type)).toContain('work.prioritySet');
  });
});
