// The known map's views (6W Slice 6, V-213): the flags on found places, a find's tile page and the
// Ledger's Trips tab. Words from the worker; the page decides nothing (GAME-02).
import type { LedgerLine } from './protocol.ts';

/** A found place's flag on the surface. */
export interface FindMark {
  x: number;
  y: number;
}

/** A found place's rows on its tile page: "A wood", then find, found by, when and worked. */
export interface FindView {
  title: string;
  rows: [key: string, value: string][];
  /** The line that told of it. */
  line?: LedgerLine;
}

/** One trip: who went for what and how it stands, then its lines, oldest first; a camp's or a
 * find's line says where, for its Show button (the camera only). */
export interface TripView {
  /** Who went. */
  who: number;
  /** "Edwin, for wood". */
  title: string;
  /** "Out 25 hours, 1 night camped · told of a wood". */
  sub: string;
  /** Still under way; or home with something found or told of. */
  out?: true;
  found?: true;
  lines: (LedgerLine & { at?: { x: number; y: number } })[];
}

/** The Trips tab: whether anyone is out (or what sends a scout), then each trip, newest first. */
export interface TripsView {
  head: string;
  trips: TripView[];
}

/** The river on screen (6F Slice 8, V-306): the top bar's plate and the read-only River sheet. */
export interface RiverView {
  /** The plate's word, none when the river is only high: Spate, Flood or Storm. */
  plate?: { word: 'Spate' | 'Flood' | 'Storm'; label: string };
  /** The sheet's rows, in order: now, crossing, rain, falls, then the highest flood's. */
  rows: [key: string, value: string][];
  /** The last days' levels, oldest first: the bar's height in cm and whether too deep to wade. */
  days: { cm: number; deep: boolean }[];
  /** cm at which wading stops and at which it goes over its banks, for the bars' lines. */
  spate: number;
  bank: number;
  /** The rows under the bars: the highest flood, its line, the works, the sky. */
  after: [key: string, value: string][];
  /** The sky reader's warning line, and the newest river line, each with why?. */
  sky?: LedgerLine;
  newest?: LedgerLine;
  /** A weather-caller's call the sky answers today, with why? (P7 S9). */
  called?: LedgerLine;
  /** The flood line for the map, only when it changed. */
  floodLine?: FloodLineView;
}

/** The highest remembered flood's line on the map: edge tiles (y * width + x) and the sides
 * (1 n, 2 e, 4 s, 8 w) that face dry ground; empty when nobody who saw it lives. */
export interface FloodLineView {
  tiles: number[];
  sides: number[];
}

/** Today's weather in the valley, for the top bar. */
export interface WeatherView {
  /** The weather in words at today's temperature, e.g. "Snow falls"; a called one names its
   * caller ("Rain falls, called by Aldith", P7 S9). */
  words: string;
  /** Degrees C on the valley floor. */
  temperature: number;
  /** The words say snow: 1 falling, 2 a blizzard; for the flecks over the map. */
  falling?: 1 | 2;
}

/** A strong aura spot, for the map's glow: its school id and where it lies. */
export interface AuraView {
  school: string;
  x: number;
  y: number;
  z: number;
  strength: number;
}
