import type { ComicOccasion } from '../systems/Comics';
import type { CenterpieceKind } from '../assets/art/centerpiece';
import type { ClutterKind } from '../assets/art/clutter';
import type { BlockerKind } from '../assets/art/blocker';
import type { GroundKind } from '../assets/art/environment';
import { HOUSE_STYLES, type BuildingStyle } from '../assets/art/tiles';
import type { ActKind } from '../systems/GameEvents';
import { levelBackdrop, type BackdropDef } from './backdrops';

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

/** Opposing forces (police so far: `systems/PoliceSystem`, in waves by wanted level; `max` is not used by the police). */
export type ForceKind = 'police' | 'swat' | 'riot' | 'army' | 'tank';
/** An army defense line: a bunker, soldiers in front of it, tanks at the back (layout in `ArmyTuning`). */
export interface ArmyLine {
  x: number;
  tanks: number;
  rifles: number;
  rockets: number;
  /** No bunker (a guard round a set piece). */
  noBunker?: boolean;
  /** A guard past the street's end (level 4's stadium): it stays when the goal is met (no withdrawal) and fights once
   * the blocker is down and she's through. */
  guard?: boolean;
}

export interface ForceSpec {
  kind: ForceKind;
  /** Most of them on the street at once. */
  max: number;
}

/** A hand-placed street (instead of the random zones): buildings, clutter, crowds and trucks. */
export interface LevelLayout {
  /** Left to right; cols are 8 px each. `shopFront`: a store on the ground floor. */
  buildings: { x: number; cols: number; floors: number; style: BuildingStyle; shopFront?: boolean }[];
  /** Clutter at exact x (`run`: that many touching pieces, fences). */
  props: { kind: ClutterKind; x: number; run?: number }[];
  /** A group of `n` people around x (spread px either side, default 24). */
  crowds: { x: number; n: number; spread?: number }[];
  /** Ice cream trucks (with their queue) at these x. */
  icecream: number[];
  /** The level's centerpieces (a statue on the square, …) at these x. */
  centerpieces?: { kind: CenterpieceKind; x: number }[];
  /** Nobody about left of this x: no one is placed, walks in or steps out of a door there. */
  quietUntil?: number;
  /** Cars and buses only from this x on (none at the start, none come in left of it). */
  trafficFrom?: number;
  /** All traffic drives this way (-1: in from the right, driving left). */
  trafficDir?: -1 | 1;
}

/**
 * A tutorial popup (`systems/Tutorial`): shown once the giant passes `at` (and the step before
 * is done), until she does one of `done` (`count` times) or `TutorialTuning.timeout` runs out.
 * The keys and text are the `id` line in `content/tutorial.txt`.
 */
export interface TutorialStep {
  id: string;
  at: number;
  done: ActKind[];
  count?: number;
  /** Bring props along when it shows: people / a car ahead of her. */
  people?: number;
  car?: boolean;
  /** Fill her super meter. */
  charge?: boolean;
  /** Done only once she has done every one of `done` (a leap counts as a jump). */
  all?: boolean;
  /** Never times out (and is never ticked): the level's goal. */
  stay?: boolean;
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
  /** What's behind the street (sky, clouds, far / near skyline or hills), the level's own: `levelBackdrop` in `config/backdrops.ts`. */
  backdrop: BackdropDef;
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
  /** Army defense lines (`systems/ArmySystem`), always there: at x, with this many tanks, riflemen and rocket troops. */
  armyLines?: ArmyLine[];
  /** The street's end (`systems/LevelEnd`): a roadblock (left edge near x) she can't pass until the goal is met. */
  blocker?: { kind: BlockerKind; x: number };
  /** Level 1's drive-in (`systems/DriveIn`): the "PINES DRIVE-IN" sign at `sign` is the street's first blocker (its left
   * edge), the back of the screen at `screen` (she walks through it), then the lot with `cars` parked cars, walled in by
   * `blocker` at its far end. The level's won when the lot's cars are wrecked. */
  drivein?: { sign: number; screen: number; cars: number };
  /** Stretches of ground other than the street (`grass` / `gravel` tiles laid over it), x from..to. */
  ground?: { kind: GroundKind; from: number; to: number }[];
  /** Past the blocker: the level's set piece; walking up to this x ends the level (placeholder; a `finale` level ends
   * with its centerpiece instead). */
  setPiece?: number;
  /** Stadium Snack prototype: a temporary marker at these x (F starts it; the test level only for now). */
  snack?: number[];
  /** Temporary: COMIC markers (test level) where a stomp shows the next comic page (`entities/ComicSpot`), or always `page`. */
  comic?: { x: number; page?: ComicOccasion }[];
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
  /** The level's centerpiece (behind the blocker) is its finale: won when the stadium's stampede is over, or a few seconds
   * into the chemical plant's flood (`CenterpieceTuning.floodWin`), not at a `setPiece`. */
  finale?: boolean;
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
  /** Hand-placed street (replaces `zones`, `clutter` and `icecream`). */
  layout?: LevelLayout;
  /** Tutorial popups, in order. */
  tutorial?: TutorialStep[];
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

/**
 * Level 1, placed by hand to go with the tutorial (1 screen = 384 px): an empty street, two bungalows, a house with
 * people, an empty stretch to sprint, houses, a row of shops (where the traffic starts), two apartment blocks.
 */
const SLEEPY_PINES: LevelLayout = {
  buildings: [
    // the bungalows to stomp
    { x: 780, cols: 6, floors: 1, style: 'houseBlue' },
    { x: 860, cols: 5, floors: 1, style: 'housePeach' },
    // the first people
    { x: 960, cols: 7, floors: 2, style: 'housePink' },
    // (the sprint stretch) then houses, the ice cream truck among them
    { x: 1400, cols: 6, floors: 1, style: 'houseMint' },
    { x: 1470, cols: 7, floors: 2, style: 'houseBlue' },
    { x: 1560, cols: 6, floors: 1, style: 'housePink' },
    { x: 1640, cols: 8, floors: 2, style: 'housePeach' },
    { x: 1760, cols: 5, floors: 1, style: 'houseMint' },
    { x: 1900, cols: 7, floors: 2, style: 'houseBlue' },
    { x: 1990, cols: 6, floors: 1, style: 'housePink' },
    { x: 2070, cols: 7, floors: 2, style: 'houseMint' },
    { x: 2160, cols: 6, floors: 1, style: 'housePeach' },
    { x: 2240, cols: 8, floors: 2, style: 'houseBlue' },
    // main street: shops, cars
    { x: 2380, cols: 8, floors: 2, style: 'shop' },
    { x: 2452, cols: 7, floors: 1, style: 'shop' },
    { x: 2516, cols: 9, floors: 2, style: 'shop' },
    { x: 2598, cols: 6, floors: 2, style: 'shop' },
    { x: 2656, cols: 8, floors: 1, style: 'shop' },
    { x: 2726, cols: 7, floors: 2, style: 'shop' },
    { x: 2790, cols: 9, floors: 2, style: 'shop' },
    { x: 2870, cols: 8, floors: 1, style: 'shop' },
    // the apartment block to punch, and a second one (mini-games, later)
    { x: 3020, cols: 9, floors: 6, style: 'apartment' },
    { x: 3200, cols: 10, floors: 7, style: 'apartment' },
    // the drive-in's snack bar, at the back of the lot (sign at 3370, screen at 3540, `drivein`)
    { x: 4330, cols: 12, floors: 1, style: 'shop', shopFront: true },
  ],
  props: [
    // the entrance: a little park, benches among the pines
    { kind: 'pine', x: 180 },
    { kind: 'bench', x: 290 },
    { kind: 'trash', x: 316 },
    { kind: 'bench', x: 340 },
    { kind: 'pine', x: 420 },
    { kind: 'postbox', x: 520 },
    { kind: 'pine', x: 610 },
    { kind: 'bench', x: 660 },
    { kind: 'lamp', x: 720 },
    // picket fences along the bungalows (780-828, 860-900, 960-1016)
    { kind: 'fence', x: 748, run: 2 },
    { kind: 'fence', x: 830, run: 2 },
    { kind: 'fence', x: 902, run: 2 },
    { kind: 'postbox', x: 940 },
    { kind: 'fence', x: 1018, run: 2 },
    { kind: 'pine', x: 1100 },
    { kind: 'lamp', x: 1220 },
    { kind: 'pine', x: 1330 },
    { kind: 'fence', x: 1530, run: 2 },
    { kind: 'pine', x: 1720 },
    { kind: 'postbox', x: 1960 },
    { kind: 'fence', x: 2130, run: 3 },
    { kind: 'pine', x: 2320 },
    { kind: 'lamp', x: 2500 },
    { kind: 'lamp', x: 2700 },
    { kind: 'lamp', x: 2960 },
    { kind: 'pine', x: 3150 },
    { kind: 'pine', x: 3330 },
  ],
  crowds: [
    { x: 990, n: 8, spread: 20 },
    { x: 1600, n: 5 },
    { x: 2110, n: 6 },
    { x: 2560, n: 6 },
    { x: 2830, n: 6 },
    { x: 3120, n: 10, spread: 40 },
  ],
  icecream: [1840],
  quietUntil: 930,
  trafficFrom: 2380,
  trafficDir: -1,
};

/**
 * Level 2, placed by hand: suburb homes, apartment houses, the town square (stores, trees, the founder's statue), a
 * parking garage, mid-rises with a rooftop bar, mid-rises with stores, a second garage and bar, homes again.
 */
const FORT_PLAINE: LevelLayout = {
  buildings: [
    // homes with fences
    { x: 180, cols: 6, floors: 1, style: 'houseBlue' },
    { x: 250, cols: 7, floors: 2, style: 'housePink' },
    { x: 340, cols: 6, floors: 1, style: 'houseMint' },
    { x: 420, cols: 8, floors: 2, style: 'housePeach' },
    { x: 520, cols: 6, floors: 1, style: 'houseBlue' },
    { x: 600, cols: 7, floors: 2, style: 'houseMint' },
    // apartment houses
    { x: 740, cols: 9, floors: 5, style: 'apartment' },
    { x: 840, cols: 8, floors: 4, style: 'apartment' },
    { x: 940, cols: 10, floors: 5, style: 'apartment' },
    // the square: a store on each side, trees and the statue in between
    { x: 1080, cols: 9, floors: 2, style: 'shop' },
    { x: 1460, cols: 9, floors: 2, style: 'shop' },
    { x: 1540, cols: 7, floors: 1, style: 'shop' },
    // parking garage 1
    { x: 1640, cols: 12, floors: 5, style: 'concrete' },
    // mid-rises, then the rooftop bar
    { x: 1790, cols: 9, floors: 5, style: 'brick' },
    { x: 1880, cols: 8, floors: 6, style: 'concrete' },
    { x: 1965, cols: 10, floors: 4, style: 'brick' },
    { x: 2065, cols: 8, floors: 6, style: 'concrete' },
    { x: 2160, cols: 10, floors: 5, style: 'brick' },
    // mid-rises with stores on the ground floor
    { x: 2290, cols: 9, floors: 5, style: 'brick', shopFront: true },
    { x: 2378, cols: 8, floors: 4, style: 'concrete', shopFront: true },
    { x: 2456, cols: 10, floors: 6, style: 'brick', shopFront: true },
    { x: 2550, cols: 8, floors: 5, style: 'concrete', shopFront: true },
    { x: 2630, cols: 9, floors: 4, style: 'brick', shopFront: true },
    { x: 2715, cols: 8, floors: 6, style: 'concrete', shopFront: true },
    { x: 2800, cols: 9, floors: 5, style: 'brick', shopFront: true },
    // parking garage 2, then the second bar
    { x: 2930, cols: 12, floors: 5, style: 'concrete' },
    { x: 3080, cols: 9, floors: 4, style: 'brick' },
    { x: 3175, cols: 8, floors: 5, style: 'concrete', shopFront: true },
    // homes to finish
    { x: 3320, cols: 6, floors: 1, style: 'houseMint' },
    { x: 3390, cols: 7, floors: 2, style: 'houseBlue' },
    { x: 3480, cols: 6, floors: 1, style: 'housePeach' },
    { x: 3560, cols: 8, floors: 2, style: 'housePink' },
    { x: 3660, cols: 6, floors: 1, style: 'houseBlue' },
    { x: 3740, cols: 7, floors: 2, style: 'houseMint' },
  ],
  props: [
    { kind: 'pine', x: 150 },
    { kind: 'fence', x: 232, run: 1 },
    { kind: 'postbox', x: 318 },
    { kind: 'fence', x: 392, run: 1 },
    { kind: 'pine', x: 500 },
    { kind: 'fence', x: 572, run: 1 },
    { kind: 'lamp', x: 700 },
    { kind: 'trash', x: 826 },
    { kind: 'lamp', x: 1040 },
    // the square
    { kind: 'pine', x: 1175 },
    { kind: 'bench', x: 1200 },
    { kind: 'pine', x: 1225 },
    { kind: 'lamp', x: 1255 },
    { kind: 'lamp', x: 1357 },
    { kind: 'pine', x: 1385 },
    { kind: 'bench', x: 1410 },
    { kind: 'pine', x: 1435 },
    { kind: 'hydrant', x: 1622 },
    { kind: 'lamp', x: 1775 },
    { kind: 'mailbox', x: 1956 },
    { kind: 'trash', x: 2055 },
    { kind: 'lamp', x: 2275 },
    { kind: 'hydrant', x: 2446 },
    { kind: 'bench', x: 2620 },
    { kind: 'lamp', x: 2790 },
    { kind: 'trash', x: 2900 },
    { kind: 'lamp', x: 3060 },
    { kind: 'mailbox', x: 3260 },
    { kind: 'pine', x: 3300 },
    { kind: 'fence', x: 3446, run: 2 },
    { kind: 'postbox', x: 3640 },
    { kind: 'pine', x: 3830 },
  ],
  crowds: [
    { x: 300, n: 4 },
    { x: 880, n: 6 },
    { x: 1306, n: 14, spread: 90 },
    { x: 1850, n: 6 },
    { x: 2400, n: 8, spread: 40 },
    { x: 2700, n: 8, spread: 40 },
    { x: 3120, n: 6 },
    { x: 3500, n: 4 },
  ],
  icecream: [1215, 2600],
  centerpieces: [{ kind: 'statue', x: 1306 }, { kind: 'hospital', x: 4100 }],
};

/** Level 3: mid-rises and a rooftop bar, office towers, a square over the subway, the chemical plant, garage 2, the lab, more towers. */
const PORT_ORLEANDER: LevelLayout = {
  buildings: [
    // mid-rises
    { x: 150, cols: 9, floors: 5, style: 'brick' },
    { x: 235, cols: 8, floors: 6, style: 'concrete' },
    { x: 312, cols: 10, floors: 4, style: 'brick' },
    { x: 405, cols: 8, floors: 5, style: 'concrete' },
    { x: 482, cols: 9, floors: 6, style: 'brick' },
    { x: 568, cols: 9, floors: 5, style: 'concrete' },
    // the Sky High Bar
    { x: 660, cols: 10, floors: 5, style: 'brick' },
    // mid-rises
    { x: 760, cols: 8, floors: 6, style: 'concrete' },
    { x: 840, cols: 9, floors: 5, style: 'brick', shopFront: true },
    { x: 925, cols: 8, floors: 7, style: 'concrete' },
    { x: 1000, cols: 10, floors: 6, style: 'brick', shopFront: true },
    { x: 1090, cols: 8, floors: 5, style: 'concrete' },
    // office towers, Lunch Break 1 in the middle
    { x: 1180, cols: 9, floors: 8, style: 'office' },
    { x: 1262, cols: 8, floors: 10, style: 'office' },
    { x: 1336, cols: 10, floors: 9, style: 'office' },
    { x: 1426, cols: 9, floors: 10, style: 'office' },
    { x: 1510, cols: 8, floors: 8, style: 'office' },
    { x: 1584, cols: 10, floors: 9, style: 'office' },
    // parking garage 1
    { x: 1700, cols: 12, floors: 5, style: 'concrete' },
    // the square: stores on both sides, the subway in the middle
    { x: 1820, cols: 9, floors: 5, style: 'brick', shopFront: true },
    { x: 1905, cols: 8, floors: 6, style: 'concrete', shopFront: true },
    { x: 1982, cols: 9, floors: 4, style: 'brick', shopFront: true },
    { x: 2450, cols: 9, floors: 5, style: 'brick', shopFront: true },
    { x: 2535, cols: 8, floors: 6, style: 'concrete', shopFront: true },
    // mid-rises
    { x: 2615, cols: 9, floors: 5, style: 'brick' },
    { x: 2700, cols: 8, floors: 6, style: 'concrete' },
    // office towers, Lunch Break 2 among them
    { x: 2780, cols: 8, floors: 10, style: 'office' },
    { x: 2854, cols: 10, floors: 9, style: 'office' },
    { x: 2944, cols: 9, floors: 8, style: 'office' },
    { x: 3026, cols: 8, floors: 10, style: 'office' },
    { x: 3100, cols: 10, floors: 9, style: 'office' },
    { x: 3190, cols: 9, floors: 8, style: 'office' },
    { x: 3272, cols: 8, floors: 10, style: 'office' },
    { x: 3346, cols: 10, floors: 9, style: 'office' },
    { x: 3436, cols: 9, floors: 10, style: 'office' },
    { x: 3518, cols: 8, floors: 8, style: 'office' },
    { x: 3592, cols: 10, floors: 9, style: 'office' },
    { x: 3682, cols: 9, floors: 7, style: 'office' },
    // parking garage 2
    { x: 3770, cols: 9, floors: 5, style: 'concrete' },
    { x: 3855, cols: 12, floors: 5, style: 'concrete' },
    // the factory district: the lab, then the factories up to the army's roadblock
    { x: 3970, cols: 8, floors: 6, style: 'factoryConcrete' },
    { x: 4050, cols: 9, floors: 5, style: 'brick' }, // the lab
    { x: 4140, cols: 9, floors: 5, style: 'factoryBrick' },
    { x: 4225, cols: 10, floors: 4, style: 'factoryTin' },
    // (the blockade at 4390) the plant's yard: a factory either side of the chemical plant (4660)
    { x: 4500, cols: 8, floors: 4, style: 'factoryBrick' },
    { x: 4750, cols: 9, floors: 5, style: 'factoryTin' },
  ],
  props: [
    { kind: 'lamp', x: 230 },
    { kind: 'hydrant', x: 400 },
    { kind: 'trash', x: 563 },
    { kind: 'lamp', x: 750 },
    { kind: 'mailbox', x: 920 },
    { kind: 'lamp', x: 1170 },
    { kind: 'hydrant', x: 1330 },
    { kind: 'trash', x: 1505 },
    { kind: 'lamp', x: 1690 },
    // the square
    { kind: 'lamp', x: 2085 },
    { kind: 'pine', x: 2110 },
    { kind: 'bench', x: 2140 },
    { kind: 'pine', x: 2170 },
    { kind: 'lamp', x: 2200 },
    { kind: 'lamp', x: 2300 },
    { kind: 'pine', x: 2330 },
    { kind: 'bench', x: 2360 },
    { kind: 'pine', x: 2390 },
    { kind: 'lamp', x: 2430 },
    { kind: 'hydrant', x: 2610 },
    { kind: 'trash', x: 2775 },
    { kind: 'lamp', x: 2848 },
    { kind: 'trash', x: 3096 },
    { kind: 'lamp', x: 3342 },
    { kind: 'mailbox', x: 3588 },
    { kind: 'lamp', x: 3765 },
    { kind: 'hydrant', x: 3965 },
    { kind: 'lamp', x: 4135 },
    { kind: 'trash', x: 4320 },
    { kind: 'lamp', x: 4580 },
  ],
  crowds: [
    { x: 400, n: 6 },
    { x: 900, n: 6 },
    { x: 1400, n: 8, spread: 40 },
    { x: 2250, n: 18, spread: 140 },
    { x: 2750, n: 6 },
    { x: 2980, n: 8, spread: 40 },
    { x: 3480, n: 8, spread: 40 },
    { x: 4100, n: 8, spread: 50 },
    { x: 4660, n: 12, spread: 70 },
  ],
  icecream: [],
  centerpieces: [{ kind: 'chemplant', x: 4660 }],
};

/** Level 4: old downtown and the subway, El Train 1, the government quarter, the bar, towers and Lunch Break, the lab,
 * El Train 2, the garage, and the football stadium as the finale. */
const THE_CAPITAL: LevelLayout = {
  buildings: [
    // old downtown
    { x: 150, cols: 9, floors: 5, style: 'brick', shopFront: true },
    { x: 235, cols: 8, floors: 6, style: 'concrete', shopFront: true },
    { x: 312, cols: 10, floors: 5, style: 'brick', shopFront: true },
    { x: 405, cols: 8, floors: 6, style: 'concrete', shopFront: true },
    { x: 482, cols: 9, floors: 4, style: 'brick', shopFront: true },
    { x: 568, cols: 9, floors: 5, style: 'concrete', shopFront: true },
    { x: 655, cols: 8, floors: 6, style: 'brick', shopFront: true },
    { x: 732, cols: 10, floors: 5, style: 'concrete', shopFront: true },
    { x: 820, cols: 8, floors: 6, style: 'brick', shopFront: true },
    // (the subway plaza, 890-1110)
    // mid-rises growing into office towers
    { x: 1110, cols: 9, floors: 6, style: 'concrete' },
    { x: 1195, cols: 8, floors: 7, style: 'concrete' },
    { x: 1270, cols: 10, floors: 6, style: 'brick' },
    { x: 1360, cols: 9, floors: 8, style: 'office' },
    { x: 1442, cols: 8, floors: 9, style: 'office' },
    { x: 1516, cols: 10, floors: 8, style: 'office' },
    { x: 1606, cols: 9, floors: 9, style: 'office' },
    { x: 1688, cols: 10, floors: 10, style: 'office' },
    // behind El Train 1 (its tower stands just past the track)
    { x: 1785, cols: 9, floors: 8, style: 'office' },
    { x: 1870, cols: 8, floors: 9, style: 'office' },
    { x: 1945, cols: 10, floors: 7, style: 'concrete' },
    { x: 2035, cols: 9, floors: 8, style: 'office' },
    // the government quarter: wide, low, stately
    { x: 2285, cols: 14, floors: 3, style: 'civicSand' },
    { x: 2410, cols: 12, floors: 4, style: 'civicGranite' },
    { x: 2520, cols: 14, floors: 3, style: 'civicTownHall' },
    { x: 2650, cols: 12, floors: 4, style: 'civicGranite' },
    { x: 2760, cols: 10, floors: 3, style: 'civicSand' },
    // the Sky High Bar among mid-rises
    { x: 2860, cols: 9, floors: 5, style: 'brick' },
    { x: 2945, cols: 10, floors: 5, style: 'brick' },
    { x: 3035, cols: 8, floors: 6, style: 'concrete' },
    // high-rises, Lunch Break in the middle
    { x: 3110, cols: 9, floors: 9, style: 'office' },
    { x: 3192, cols: 8, floors: 11, style: 'office' },
    { x: 3266, cols: 10, floors: 10, style: 'office' },
    { x: 3356, cols: 9, floors: 11, style: 'office' },
    { x: 3438, cols: 8, floors: 9, style: 'office' },
    { x: 3512, cols: 10, floors: 11, style: 'office' },
    { x: 3602, cols: 9, floors: 10, style: 'office' },
    { x: 3684, cols: 8, floors: 9, style: 'office' },
    { x: 3758, cols: 10, floors: 10, style: 'office' },
    // behind El Train 2
    { x: 3860, cols: 9, floors: 8, style: 'office' },
    { x: 3945, cols: 8, floors: 8, style: 'office' },
    { x: 4020, cols: 10, floors: 9, style: 'office' },
    { x: 4110, cols: 9, floors: 10, style: 'office' },
    { x: 4192, cols: 8, floors: 8, style: 'office' },
    { x: 4266, cols: 10, floors: 9, style: 'office' },
    // the lab
    { x: 4356, cols: 9, floors: 5, style: 'brick' },
    // dense towers, the parking garage
    { x: 4640, cols: 9, floors: 10, style: 'office' },
    { x: 4722, cols: 8, floors: 11, style: 'office' },
    { x: 4796, cols: 10, floors: 10, style: 'office' },
    { x: 4886, cols: 9, floors: 11, style: 'office' },
    { x: 4968, cols: 8, floors: 10, style: 'office' },
    { x: 5042, cols: 10, floors: 9, style: 'office' },
    { x: 5140, cols: 12, floors: 5, style: 'concrete' },
    { x: 5255, cols: 9, floors: 8, style: 'office' },
    // (the open approach, then the stadium at 5760)
  ],
  props: [
    { kind: 'lamp', x: 230 },
    { kind: 'hydrant', x: 400 },
    { kind: 'trash', x: 650 },
    // the subway plaza
    { kind: 'lamp', x: 905 },
    { kind: 'bench', x: 935 },
    { kind: 'pine', x: 960 },
    { kind: 'pine', x: 1040 },
    { kind: 'bench', x: 1065 },
    { kind: 'lamp', x: 1095 },
    { kind: 'mailbox', x: 1265 },
    { kind: 'lamp', x: 1600 },
    { kind: 'hydrant', x: 2270 },
    { kind: 'pine', x: 2402 },
    { kind: 'lamp', x: 2515 },
    { kind: 'pine', x: 2642 },
    { kind: 'trash', x: 2853 },
    { kind: 'lamp', x: 3105 },
    { kind: 'hydrant', x: 3432 },
    { kind: 'lamp', x: 3752 },
    { kind: 'trash', x: 3940 },
    { kind: 'lamp', x: 4635 },
    { kind: 'mailbox', x: 4962 },
    { kind: 'hydrant', x: 5250 },
    // the approach
    { kind: 'lamp', x: 5360 },
    { kind: 'bench', x: 5390 },
    { kind: 'lamp', x: 5440 },
    { kind: 'trash', x: 5470 },
    { kind: 'lamp', x: 5520 },
    { kind: 'bench', x: 5550 },
    { kind: 'lamp', x: 5600 },
  ],
  crowds: [
    { x: 450, n: 8, spread: 40 },
    { x: 1000, n: 14, spread: 80 },
    { x: 1500, n: 8, spread: 40 },
    { x: 2550, n: 12, spread: 100 },
    { x: 3400, n: 10, spread: 40 },
    { x: 4200, n: 8, spread: 40 },
    { x: 4900, n: 10, spread: 40 },
    { x: 5480, n: 14, spread: 80 },
  ],
  icecream: [],
  centerpieces: [{ kind: 'stadium', x: 5960 }],
};

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    name: 'SLEEPY PINES',
    tagline: 'A QUIET LITTLE NEIGHBORHOOD',
    blurb: 'A RUMBLE AWAKENS THE PEACEFUL LITTLE HAMLET OF SLEEPY PINES. A GIANT MONSTER SMASHES THEIR HARMONY AND TEARS APART THE PEACE.',
    width: 4640,
    drivein: { sign: 3370, screen: 3540, cars: 34 },
    // a grass verge from the sign to the screen, then the drive-in's gravel lot
    ground: [
      { kind: 'grass', from: 3290, to: 3540 },
      { kind: 'gravel', from: 3540, to: 4640 },
    ],
    blocker: { kind: 'drivein', x: 4480 },
    seed: 'sleepy-pines',
    backdrop: levelBackdrop(1, 'suburb'),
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
    layout: SLEEPY_PINES,
    tutorial: [
      { id: 'walk', at: 0, done: ['walk', 'run'], count: 40 },
      { id: 'stomp', at: 740, done: ['stomp'], count: 2 },
      { id: 'grab', at: 930, done: ['eat', 'throw'] },
      { id: 'sprint', at: 1040, done: ['sprint'] },
      { id: 'car', at: 2360, done: ['throwCar', 'crushCar'], car: true },
      { id: 'jump', at: 2560, done: ['jump', 'slam'], all: true },
      { id: 'punch', at: 2980, done: ['punch', 'eat'], all: true },
      { id: 'goal', at: 3240, done: [], stay: true },
    ],
    intro: 'intro-1',
    outro: 'outro-1',
    map: { x: 56, y: 150 },
    forces: [],
  },
  {
    id: 2,
    name: 'FORT PLAINE',
    backdrop: levelBackdrop(2, 'suburb'),
    tagline: 'THIS TOWN IS ABOUT TO GET INTERESTING',
    blurb: 'FORT PLAINE WON "MOST UNINTERESTING TOWN" 5 TIMES IN A ROW. ITS HOSPITAL KEEPS SOMETHING VERY INTERESTING IN THE BASEMENT: RADIOACTIVE ISOTOPES.',
    width: 4350,
    blocker: { kind: 'police', x: 3880 },
    // behind the police roadblock: Fort Plaine General and its isotope vault (won a few seconds after she drinks them)
    finale: true,
    seed: 'fort-plaine',
    zones: [CITY],
    lab: false,
    subway: [],
    bars: [2200, 3116],
    towers: [],
    garages: [1688, 2978],
    apartments: [],
    eltrain: [],
    clutter: CITY_CLUTTER,
    hotdogs: 2,
    icecream: 2,
    crowd: 1,
    traffic: 1,
    layout: FORT_PLAINE,
    tutorial: [
      { id: 'newGarage', at: 1500, done: ['mini'] },
      { id: 'newBar', at: 2040, done: ['mini'] },
    ],
    intro: 'intro-2',
    outro: 'outro-2',
    map: { x: 146, y: 104 },
    forces: [{ kind: 'police', max: 3 }],
  },
  {
    id: 3,
    name: 'PORT ORLEANDER',
    backdrop: levelBackdrop(3, 'city'),
    tagline: 'THAT CHEMICAL PLANT WAS ALWAYS AN EYESORE',
    blurb: 'THE OUTSKIRTS OF PORT ORLEANDER: OFFICE TOWERS, A SUBWAY, A SCIENCE LAB AND A CHEMICAL PLANT FULL OF GREEN GOO. THE POLICE ARE READY THIS TIME.',
    width: 4950,
    blocker: { kind: 'army', x: 4390 },
    // the chemical plant behind the blockade is the set piece: won a few seconds into its flood
    finale: true,
    seed: 'port-orleander',
    zones: [CITY],
    lab: true,
    labAt: 4050,
    subway: [2250],
    bars: [700],
    towers: [1470, 3478],
    garages: [1748, 3903],
    apartments: [],
    eltrain: [],
    clutter: CITY_CLUTTER,
    hotdogs: 3,
    icecream: 0,
    crowd: 1.15,
    traffic: 1.15,
    layout: PORT_ORLEANDER,
    tutorial: [
      { id: 'newLunch', at: 1240, done: ['mini'] },
      { id: 'newSubway', at: 2080, done: ['mini'] },
    ],
    intro: 'intro-3',
    outro: 'outro-3',
    map: { x: 238, y: 132 },
    forces: [
      { kind: 'police', max: 5 },
      { kind: 'swat', max: 3 },
      { kind: 'riot', max: 1 },
    ],
  },
  {
    id: 4,
    name: 'PORT ORLEANDER DOWNTOWN',
    backdrop: levelBackdrop(4, 'city'),
    tagline: 'TEN YARDS TO THE ENDZONE',
    blurb: 'THE ARMY HAS DUG IN AROUND DOWNTOWN. AT THE WATERFRONT, 10,000 FANS ARE WATCHING THE BIG GAME. THEIR LAST BIG GAME.',
    width: 6200,
    blocker: { kind: 'army', x: 5700 },
    seed: 'the-capital',
    zones: [CITY],
    lab: true,
    labAt: 4390,
    subway: [1000],
    bars: [2985],
    towers: [3640],
    garages: [5188],
    apartments: [],
    eltrain: [2050, 3880],
    // the army dug in: downtown, past the government quarter, the last stand before the stadium
    armyLines: [
      { x: 1500, tanks: 1, rifles: 4, rockets: 1 },
      { x: 3300, tanks: 2, rifles: 5, rockets: 2 },
      { x: 5420, tanks: 3, rifles: 6, rockets: 3 },
      // the stadium's guard, past the roadblock: in front of it and round its far side
      { x: 5800, tanks: 2, rifles: 7, rockets: 3, noBunker: true, guard: true },
      { x: 6050, tanks: 1, rifles: 5, rockets: 2, noBunker: true, guard: true },
    ],
    clutter: CITY_CLUTTER,
    hotdogs: 4,
    icecream: 0,
    crowd: 1.3,
    traffic: 1.4,
    layout: THE_CAPITAL,
    finale: true,
    tutorial: [
      { id: 'newTrain', at: 1800, done: ['mini'] },
      { id: 'finale', at: 5330, done: [] },
    ],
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
  backdrop: levelBackdrop(0, 'city'),
  width: 2820,
  blocker: { kind: 'army', x: 2540 },
  setPiece: 2700,
  seed: 'test-street',
  zones: [
    // the Sky High Bar's low block, the Happy Food Corp. tower, the parking garage, the lab
    { until: 0.246, styles: ['concrete'], floors: [4, 5], cols: [8, 9], gap: [14, 20] },
    { until: 0.349, styles: ['office'], floors: [7, 8], cols: [9, 10], gap: [14, 20] },
    { until: 0.468, styles: ['brick'], floors: [5, 6], cols: [10, 11], gap: [14, 20] },
    { until: 0.570, styles: ['concrete'], floors: [5, 6], cols: [8, 9], gap: [14, 20] },
    CITY,
  ],
  lab: true,
  labAt: 1220,
  subway: [360],
  bars: [520],
  towers: [730],
  garages: [1000],
  apartments: [1540],
  eltrain: [1820],
  snack: [320],
  comic: [{ x: 25, page: 'allOut' }, { x: 70, page: 'lineBroken' }, { x: 115, page: 'squish' }, { x: 160, page: 'eat' }, { x: 205, page: 'crush' }, { x: 250, page: 'mega' }, { x: 292 }],
  armyLines: [{ x: 2240, tanks: 2, rifles: 4, rockets: 2 }],
  clutter: CITY_CLUTTER,
  hotdogs: 1,
  icecream: 1,
  crowd: 0.7,
  traffic: 0.6,
  intro: 'intro-1',
  outro: 'outro',
  map: { x: 120, y: 0 },
  forces: [{ kind: 'police', max: 2 }, { kind: 'swat', max: 3 }, { kind: 'riot', max: 1 }, { kind: 'army', max: 6 }, { kind: 'tank', max: 2 }],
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
export const MAP_IMAGE: string | null = 'ui/map.png';
