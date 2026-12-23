// What a dark path comes to, in plain words (V-406): its first sign alone can sound kind
// ("presses gifts on neighbours"), so the opening's line and card say what is wrong with it. A
// likelihood, not a promise. {they}, {them} and {their} are the walker's. Kept in code so older
// saves still open: the next change to callings.json should move these beside each path's `sign`.
import { pronouns, type EntityRow } from '../core/index.ts';

const MEANS: Record<string, string> = {
  drunkard: 'Left to it, {they} may work badly, pick fights and drink alone in the cold.',
  'light-fingered': 'That is stealing: the store belongs to everyone, and {they} may take more.',
  'grave-robber': '{They} means to dig up the dead for the goods buried with them.',
  slanderer: 'The tales are unfair, and may turn into lies.',
  gambler: 'In time {they} may stake {their} own things on the dice, and lose them.',
  coward: '{They} may leave others to face danger alone.',
  miser: 'Food hidden at home is food the others may go short of.',
  quack: 'The sick pay, and get no better for it.',
  avenger: 'It may end in a killing.',
  bully: 'Others may come to fear {them}.',
  rival: 'The envy may turn into lies about the one who won.',
  'strange-one':
    'Living apart is making {them} strange, and folk may come to heed what {they} says.',
  prophet: 'It may grow into a cult that breaks from the faith.',
  'false-gifted': 'It is a lie: {they} has no gift, and may take goods for tricks.',
  'witch-hunter': 'It may end with that person accused at the moot, cast out, or killed.',
  zealot: '{They} may blame someone who did nothing, and accuse them at the moot.',
  schemer: "It is not kindness: {they} is buying friends, to get the elder's seat.",
  'burnt-out': '{They} used more magic than {their} strength allows, and may lose the gift.',
  'bargain-witch': '{They} may go on to sell curses on neighbours, for goods.',
  'weather-caller': 'If a flood follows, {they} may be blamed for it.',
  'hungry-stone': '{They} may give it more each time: beasts next, and in the end a life.',
  necromancer: 'It may lead {them} to raise the dead.',
  'fey-touched': 'The Fair Folk may draw {them} back, and one night keep {them}.',
};

/** What path `path` comes to for `p`; '' for a path with no words. */
export function meansOf(path: string, p: EntityRow): string {
  const { they, them, their } = pronouns(p);
  const They = they.charAt(0).toUpperCase() + they.slice(1);
  const words: Record<string, string> = { they, them, their, They };
  return (MEANS[path] ?? '').replace(/\{(\w+)\}/g, (_, k: string) => words[k] ?? '');
}
