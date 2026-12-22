// Human pacing for the playtest harness: pure functions over a seeded PRNG (mulberry32).
// Same seed, same timings (J2, docs/specs/blind-playtest.md). Refused calls must draw nothing.

/** A seeded PRNG whose state can be read and restored, so actions.jsonl can record it. */
export function createRng(seed) {
  let s = seed >>> 0;
  return {
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [lo, hi], both ends included. */
    int(lo, hi) {
      return lo + Math.floor(this.next() * (hi - lo + 1));
    },
    get state() {
      return s;
    },
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * Mouse path from `from` to `to`: clamp(round(distance / 20), 5, 40) steps of 8-16 ms each,
 * ease-in-out along a straight line, ending exactly on the target.
 * @returns {{x:number,y:number,delay:number}[]}
 */
export function path(rng, from, to) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = clamp(Math.round(dist / 20), 5, 40);
  const out = [];
  for (let i = 1; i <= steps; i++) {
    const e = ease(i / steps);
    const last = i === steps;
    out.push({
      x: last ? to.x : from.x + (to.x - from.x) * e,
      y: last ? to.y : from.y + (to.y - from.y) * e,
      delay: rng.int(8, 16),
    });
  }
  return out;
}

export const clickHold = (rng) => rng.int(60, 140);
export const doubleGap = (rng) => rng.int(80, 160);
export const tapHold = (rng) => rng.int(50, 120);
export const charDelay = (rng) => rng.int(50, 150);
export const tickGap = (rng) => rng.int(30, 60);

/** Split a scroll into 100 px wheel ticks (the last one may be shorter). */
export function ticks(dx, dy) {
  const out = [];
  const split = (d, axis) => {
    let left = d;
    while (Math.abs(left) > 0) {
      const step = Math.sign(left) * Math.min(100, Math.abs(left));
      out.push(axis === 'x' ? { dx: step, dy: 0 } : { dx: 0, dy: step });
      left -= step;
    }
  };
  split(dy, 'y');
  split(dx, 'x');
  return out;
}
