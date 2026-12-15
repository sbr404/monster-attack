import type { ClutterKind } from '../assets/art/clutter';
import { HOUSE_STYLES, type BuildingStyle } from '../assets/art/tiles';

const HOUSES: BuildingStyle[] = [...HOUSE_STYLES];

/**
 * The campaign: levels are played in order (each one unlocks the next). Everything that
 * makes one street different from another lives here; GameScene builds the level from it.
 */

/** A stretch of the street: which buildings stand there and how big they are. */
export interface StreetZone {
  /** The zone runs up to this share of the street (0..1); zones are listed left to right. */
  until: number;
  /** Styles picked at random (list one twice to make it likelier). */
  styles: BuildingStyle[];
  /** Floors / columns (8 px each) per building, [min, max]. Default: by style (offices taller and wider). */
  floors?: [number, number];
  cols?: [number, number];
  /** Empty space between buildings (px), [min, max]. Default [10, 36]. */
  gap?: [number, number];
}

/** Street clutter: about one `kind` every `every` px (jittered; kept clear of doors and subway entrances). */
export interface ClutterSpec {
  kind: ClutterKind;
  every: number;
  /** Placed as a row of this many touching pieces, [min, max] (fences). Default 1. */
  run?: [number, number];
}

/** Opposing forces (not in the game yet: the next milestone reads this). */
export type ForceKind = 'police' | 'swat' | 'riot' | 'army' | 'tank';
export interface ForceSpec {
  kind: ForceKind;
  /** Most of them on the street at once. */
  max: number;
}

export interface LevelDef {
  /** 1-based, in play order. */
  id: number;
  /** Shown on the map, the title card and the results. */
  name: string;
  /** One line under the name. */
  tagline: string;
  /** A short story for the campaign map (wrapped to fit). */
  blurb: string;
  /** What's behind the street: the city skyline or the suburb's hills and pines. */
  backdrop: 'city' | 'suburb';
  /** Street length (px). */
  width: number;
  /** Seed for the street layout (the same street every time). */
  seed: string;
  zones: StreetZone[];
  /** A science lab (radioactive barrels) somewhere along the street. */
  lab: boolean;
  /** Subway entrances (world x): Subway Rush. */
  subway: number[];
  /** Sky High Bars on the low building nearest each x. */
  bars: number[];
  /** Lunch Break (Happy Food Corp. towers) on the tall office nearest each x. */
  towers: number[];
  /** Parking garages (alternate A / D on the beat) on the building nearest each x. */
  garages: number[];
  /** Apartment Squish (a finger hunt inside a flat) on the building nearest each x. */
  apartments: number[];
  /** El Train stations (an elevated train stopped over the street) at each x: the finger squisher. */
  eltrain: number[];
  /** Breakable props on the sidewalk. */
  clutter: ClutterSpec[];
  /** Hot dog carts parked along the street (pick up, throw, or eat whole for HP). */
  hotdogs: number;
  /** Ice cream trucks with a crowd queueing (step on them or eat them whole for HP). */
  icecream: number;
  /** How busy the street is: multiplies the number of people / cars. */
  crowd: number;
  traffic: number;
  /** Share of all storeys that must fall to win (default `LevelTuning.winRatio`). */
  winRatio?: number;
  /** Cutscenes (`content/cutscenes.ts`) before and after the level. */
  intro: string;
  outro: string;
  /** Where the level sits on the campaign map (screen px). */
  map: { x: number; y: number };
  /** Opposing forces (future). */
  forces: ForceSpec[];
  /** Put the science lab on the building nearest this x (default: somewhere random). */
  labAt?: number;
  /** Dev test street (not on the map, nothing saved; Esc / winning go back to the title). */
  test?: boolean;
}

/** The classic street mix (level 2's look). */
const CITY: StreetZone = { until: 1, styles: ['brick', 'concrete', 'office'] };

const SUBURB_CLUTTER: ClutterSpec[] = [
  { kind: 'pine', every: 110 },
  { kind: 'fence', every: 120, run: [2, 4] },
  { kind: 'postbox', every: 150 },
  { kind: 'lamp', every: 260 },
];
const CITY_CLUTTER: ClutterSpec[] = [
  { kind: 'lamp', every: 150 },
  { kind: 'mailbox', every: 320 },
  { kind: 'trash', every: 190 },
  { kind: 'hydrant', every: 280 },
  { kind: 'bench', every: 300 },
];

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    name: 'SLEEPY PINES',
    tagline: 'A QUIET LITTLE NEIGHBORHOOD',
    blurb: 'A RUMBLE AWAKENS THE PEACEFUL LITTLE HAMLET OF SLEEPY PINES. A GIANT MONSTER SMASHES THEIR HARMONY AND TEARS APART THE PEACE.',
    width: 2400,
    seed: 'sleepy-pines',
    backdrop: 'suburb',
    zones: [
      // houses (each gets a pitched roof on top of its storeys)...
      { until: 0.36, styles: [...HOUSES], floors: [1, 2], cols: [5, 8], gap: [16, 40] },
      // ...a little main street of shops...
      { until: 0.54, styles: ['shop'], floors: [1, 2], cols: [6, 9], gap: [8, 18] },
      // ...more houses...
      { until: 0.76, styles: [...HOUSES], floors: [1, 2], cols: [5, 8], gap: [16, 40] },
      // ...and a few midrises towards the end
      { until: 1, styles: ['apartment'], floors: [4, 7], cols: [7, 10], gap: [20, 50] },
    ],
    lab: false,
    subway: [],
    bars: [],
    towers: [],
    garages: [],
    apartments: [],
    eltrain: [],
    clutter: SUBURB_CLUTTER,
    hotdogs: 0,
    icecream: 1,
    crowd: 0.45,
    traffic: 0.5,
    intro: 'intro-1',
    outro: 'outro',
    map: { x: 56, y: 150 },
    forces: [],
  },
  {
    id: 2,
    name: 'GRUMBLOR CITY',
    backdrop: 'city',
    tagline: 'DOWNTOWN AT RUSH HOUR',
    blurb: 'RUSH HOUR IN GRUMBLOR CITY. THE SUBWAY IS PACKED, THE BARS ARE FULL AND THE POLICE ARE ON THEIR COFFEE BREAK. NOT FOR LONG.',
    width: 3600,
    seed: 'grumblor-street',
    zones: [CITY],
    lab: true,
    subway: [560, 1660, 2820],
    bars: [1100, 2250, 3250],
    towers: [],
    garages: [],
    apartments: [],
    eltrain: [],
    clutter: CITY_CLUTTER,
    hotdogs: 2,
    icecream: 2,
    crowd: 1,
    traffic: 1,
    intro: 'intro-2',
    outro: 'outro',
    map: { x: 146, y: 104 },
    forces: [{ kind: 'police', max: 3 }],
  },
  {
    id: 3,
    name: 'NEW GRUMBLOR',
    backdrop: 'city',
    tagline: 'THE BIG CITY. THEY ARE READY THIS TIME',
    blurb: 'THE BIG CITY HAS SEEN THE NEWS. SWAT TEAMS AND RIOT VANS LINE THE AVENUES. THE TOWERS ARE TALLER. SO IS THE MONSTER.',
    width: 4800,
    seed: 'new-grumblor',
    zones: [
      { until: 0.3, styles: ['brick', 'concrete', 'office'] },
      { until: 1, styles: ['concrete', 'office', 'office'], floors: [5, 9] },
    ],
    lab: true,
    subway: [600, 1900, 3300, 4300],
    bars: [1250, 2650, 3900],
    towers: [900, 3000],
    garages: [1550, 3550],
    apartments: [],
    eltrain: [],
    clutter: CITY_CLUTTER,
    hotdogs: 3,
    icecream: 0,
    crowd: 1.15,
    traffic: 1.2,
    intro: 'intro-3',
    outro: 'outro',
    map: { x: 238, y: 132 },
    forces: [
      { kind: 'police', max: 5 },
      { kind: 'swat', max: 3 },
      { kind: 'riot', max: 1 },
    ],
  },
  {
    id: 4,
    name: 'THE CAPITAL',
    backdrop: 'city',
    tagline: 'THE ARMY IS WAITING',
    blurb: 'THE ARMY HAS DUG IN AROUND THE CAPITAL: TANKS, SOLDIERS AND THE WHOLE GOVERNMENT HIDING BEHIND THEM. ONE LAST RAMPAGE.',
    width: 6000,
    seed: 'the-capital',
    zones: [
      { until: 0.2, styles: ['brick', 'concrete', 'office'] },
      { until: 1, styles: ['concrete', 'office', 'office'], floors: [6, 10] },
    ],
    lab: true,
    subway: [600, 1800, 3000, 4300, 5400],
    bars: [1300, 2700, 4000, 5200],
    towers: [900, 2400, 3700, 4900],
    garages: [1550, 3350],
    apartments: [],
    eltrain: [2050],
    clutter: CITY_CLUTTER,
    hotdogs: 4,
    icecream: 0,
    crowd: 1.3,
    traffic: 1.4,
    intro: 'intro-4',
    outro: 'outro-final',
    map: { x: 326, y: 80 },
    forces: [
      { kind: 'police', max: 5 },
      { kind: 'swat', max: 3 },
      { kind: 'riot', max: 2 },
      { kind: 'army', max: 6 },
      { kind: 'tank', max: 2 },
    ],
  },
];

/**
 * Secret test street (V on the title screen): every mini-game building lined up near the
 * start, one zone each so the right kind of building is there. Level id 0.
 */
export const TEST_LEVEL: LevelDef = {
  id: 0,
  name: 'TEST LEVEL',
  tagline: 'EVERY MINI-GAME IN A ROW',
  blurb: '',
  backdrop: 'city',
  width: 2000,
  seed: 'test-street',
  zones: [
    // the Sky High Bar's low block, the Happy Food Corp. tower, the parking garage, the lab
    { until: 0.24, styles: ['concrete'], floors: [4, 5], cols: [8, 9], gap: [14, 20] },
    { until: 0.36, styles: ['office'], floors: [7, 8], cols: [9, 10], gap: [14, 20] },
    { until: 0.5, styles: ['brick'], floors: [5, 6], cols: [10, 11], gap: [14, 20] },
    { until: 0.62, styles: ['concrete'], floors: [5, 6], cols: [8, 9], gap: [14, 20] },
    CITY,
  ],
  lab: true,
  labAt: 1100,
  subway: [240],
  bars: [400],
  towers: [610],
  garages: [880],
  apartments: [1420],
  eltrain: [1700],
  clutter: CITY_CLUTTER,
  hotdogs: 1,
  icecream: 1,
  crowd: 0.7,
  traffic: 0.6,
  intro: 'intro-1',
  outro: 'outro',
  map: { x: 0, y: 0 },
  forces: [],
  test: true,
};

export function getLevel(id: number): LevelDef {
  if (id === 0) return TEST_LEVEL;
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, id - 1))];
}

/**
 * The campaign map's background (384x216 PNG in `public/`, e.g. 'sprites/map/map.png').
 * null: a placeholder is drawn. Move the nodes with each level's `map` to match the art.
 */
export const MAP_IMAGE: string | null = null;
