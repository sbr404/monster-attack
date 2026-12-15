import type { FistTone } from '../assets/art/skybar';
import { MonsterTuning } from './game';
import { Palette } from './palette';
import RAW_LINES from '../content/lines.txt?raw';

/** A point in frame space (facing right, origin top-left of the frame). */
export interface FramePoint {
  x: number;
  y: number;
}

/** A hit rectangle relative to the character: dx/w in front of the body centre, y measured UP from the feet. */
export interface ReachBox {
  dx: number;
  w: number;
  /** Bottom and top of the box, in px above the feet. */
  low: number;
  high: number;
}

/** Things a giant says out loud (shown in a white speech bubble). */
export type SayKind = 'quirk' | 'grab' | 'grabCar' | 'grabBus' | 'eat' | 'squeeze' | 'drink' | 'throw' | 'bus' | 'super' | 'die' | 'win' | 'barrel' | 'mega' | 'hotdog' | 'icecream';

const KINDS: SayKind[] = ['quirk', 'grab', 'grabCar', 'grabBus', 'eat', 'squeeze', 'drink', 'throw', 'bus', 'super', 'die', 'win', 'barrel', 'mega', 'hotdog', 'icecream'];

/** Every giant's dialogue, from `src/content/lines.txt` (`[id.kind]` sections, one line each). */
const LINES: Record<string, Partial<Record<SayKind, string[]>>> = {};
{
  let cur: string[] | null = null;
  for (const raw of RAW_LINES.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const head = /^\[(\w+)\.(\w+)\]$/.exec(line);
    if (head) {
      const kind = KINDS.find((k) => k.toLowerCase() === head[2].toLowerCase());
      cur = kind ? (((LINES[head[1].toLowerCase()] ??= {})[kind] ??= [])) : null;
      continue;
    }
    cur?.push(line.toUpperCase());
  }
}

function linesFor(id: string): Record<SayKind, string[]> {
  const got = LINES[id] ?? {};
  return Object.fromEntries(KINDS.map((k) => [k, got[k]?.length ? got[k] : ['...']])) as Record<SayKind, string[]>;
}

/**
 * Signature quirks: sometimes done instead of the plain eat (or grab). They all still feed her.
 * squish: crush them in the fist. zap: static electricity. juggle: toss them up, catch in the mouth.
 * flick: flick them away in a trail of blood. spike: slam them into the street.
 * handful: grab a dozen at once and stuff them in her mouth.
 */
export type QuirkKind = 'squish' | 'zap' | 'juggle' | 'flick' | 'spike' | 'handful';

/** Charged by kills; levels the building in front of the giant. */
export interface SuperAttack {
  /**
   * stomp: level the building in front. dash: sprint a screen-length in the facing
   * direction, levelling everything in the way. blast: wind up, then a shock wave from
   * the body flattens everything on screen. inhale: a huge breath sucks every person on
   * screen (and some out of the windows) into her mouth, the wind wrecking buildings and
   * flinging cars; she swallows them all for HP and kills.
   */
  kind: 'stomp' | 'dash' | 'blast' | 'inhale';
  /** Shouted in the speech bubble. */
  name: string;
  /** Kills needed to charge it (counted from the last use). */
  kills: number;
  /** Animation suffix played while it fires (`${anim}_${this}`). */
  anim: string;
  /** How far in front of the giant (px) a building may stand to be flattened. */
  reach: number;
}

/**
 * Everything that differs between playable giants. Add a new character by
 * adding sheets + anims to the asset manifest and an entry here.
 */
export interface CharacterDef {
  id: string;
  /** Shown in the HUD, title and game-over screens. */
  name: string;
  nameColor: number;
  frameWidth: number;
  frameHeight: number;
  /** Frame-space Y the street line is drawn at (bottom of the feet, minus a px so they plant). */
  feetY: number;
  /** Frame-space X of the body's centre line: the sprite flips around it. */
  centerX: number;
  body: { w: number; h: number };
  /** Animation key prefix: `${prefix}_idle`, `_walk`, `_jump`, … */
  anim: string;
  /** Has a bend-down pick-up animation (`_pickup`); grabbing from the ground uses it. */
  hasPickup: boolean;
  /** Time into `_pickup` when the hand reaches the ground (seconds). */
  pickupGrabAt: number;
  /** Down+J: low smash in front (`_smash` anim). Without it, Down+J only smashes a roof under the feet. */
  lowSmash: ReachBox | null;
  canClimb: boolean;
  /** Where things are held, frame space. */
  hands: { hold: FramePoint; walk: FramePoint; mouth: FramePoint; squeeze: FramePoint; ground: FramePoint };
  punch: ReachBox;
  /** Reach for L-grabs of things standing on the ground in front. */
  grabGround: ReachBox;
  /** Shift when keeling over on death so the body lies on the street. */
  deathLift: number;
  /** Portrait for the title screen. */
  portrait: { key: string; frame: number | string };
  tuning: typeof MonsterTuning;
  /** Her signature quirks (see `QuirkKind`). */
  quirks: QuirkKind[];
  lines: Record<SayKind, string[]>;
  superAttack: SuperAttack;
  /** Skin tone of the close-up fist (mini-games). */
  skin: FistTone;
  /** Close-up face portrait PNG (mini-games); falls back to a crop of the idle frame. Texture key `face_<id>`. */
  face?: string;
  /** Raise the close-up face this many px (so the eyes clear the fist). */
  faceLift?: number;
  /** Mouth on the face portrait (px from its top-left): Lunch Break's tongue comes out of here. */
  faceMouth?: { x: number; y: number };
  /** Close-up fist PNGs (mini-games): `fist` seen from the front, `arm` the forearm behind it. Textures `fist_<id>` / `arm_<id>`. */
  fist?: { fist: string; arm: string; /** drawn this many times too big (integer): shrunk at load */ shrink?: number };
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'maxine',
    skin: 'light',
    face: 'sprites/maxine/face.png',
    faceMouth: { x: 32, y: 51 },
    fist: { fist: 'sprites/maxine/fist.png', arm: 'sprites/maxine/arm.png', shrink: 2 },
    name: 'MAXINE',
    nameColor: Palette.pink,
    frameWidth: 128,
    frameHeight: 128,
    feetY: 124,
    centerX: 61,
    body: { w: 28, h: 114 },
    anim: 'maxine',
    hasPickup: true,
    pickupGrabAt: 0.27,
    lowSmash: { dx: 4, w: 30, low: -2, high: 40 },
    canClimb: true,
    hands: {
      hold: { x: 92, y: 38 },
      walk: { x: 92, y: 60 },
      mouth: { x: 66, y: 22 },
      squeeze: { x: 80, y: 30 },
      ground: { x: 92, y: 118 },
    },
    punch: { dx: 6, w: 30, low: 55, high: 100 },
    grabGround: { dx: 4, w: 34, low: -4, high: 30 },
    deathLift: 28,
    portrait: { key: 'maxine_portrait', frame: 0 },
    tuning: { ...MonsterTuning, walkSpeed: 58, jumpVelocity: -250, punchDamage: 3 },
    quirks: ['flick'],
    lines: linesFor('maxine'),
    superAttack: { kind: 'dash', name: 'TITAN STAMPEDE!', kills: 300, anim: 'walk', reach: 90 },
  },
  {
    id: 'ruoqiang',
    skin: 'light',
    // HUD/bubble font has no accents: the name is RUÒQIÁNG
    name: 'RUOQIANG',
    nameColor: Palette.bloodLight,
    frameWidth: 128,
    frameHeight: 128,
    feetY: 124,
    centerX: 62,
    body: { w: 26, h: 114 },
    anim: 'ruoqiang',
    face: 'sprites/ruoqiang/face.png',
    faceMouth: { x: 33, y: 59 },
    // no fist art of her own yet: borrows Maxine's
    fist: { fist: 'sprites/maxine/fist.png', arm: 'sprites/maxine/arm.png', shrink: 2 },
    hasPickup: false,
    pickupGrabAt: 0,
    lowSmash: null,
    canClimb: true,
    hands: {
      hold: { x: 88, y: 34 },
      walk: { x: 88, y: 40 },
      mouth: { x: 66, y: 22 },
      squeeze: { x: 86, y: 32 },
      ground: { x: 90, y: 118 },
    },
    punch: { dx: 6, w: 30, low: 55, high: 100 },
    grabGround: { dx: 4, w: 34, low: -4, high: 30 },
    deathLift: 28,
    portrait: { key: 'ruoqiang_idle', frame: 0 },
    tuning: { ...MonsterTuning, walkSpeed: 64, jumpVelocity: -255, punchDamage: 3 },
    quirks: ['juggle'],
    lines: linesFor('ruoqiang'),
    superAttack: { kind: 'inhale', name: 'DEEP BREATH!', kills: 250, anim: 'idle', reach: 80 },
  },
  {
    id: 'jasiri',
    skin: 'dark',
    face: 'sprites/jasiri/face.png',
    faceMouth: { x: 30, y: 51 },
    faceLift: 5,
    fist: { fist: 'sprites/jasiri/fist.png', arm: 'sprites/jasiri/arm.png', shrink: 2 },
    name: 'JASIRI',
    nameColor: Palette.orange,
    frameWidth: 64,
    frameHeight: 117,
    feetY: 115,
    centerX: 30,
    body: { w: 26, h: 112 },
    anim: 'jasiri',
    hasPickup: true,
    pickupGrabAt: 0.22,
    lowSmash: { dx: 2, w: 30, low: -2, high: 40 },
    canClimb: true,
    hands: {
      hold: { x: 55, y: 37 },
      walk: { x: 52, y: 58 },
      mouth: { x: 33, y: 24 },
      squeeze: { x: 38, y: 31 },
      ground: { x: 34, y: 106 },
    },
    punch: { dx: 6, w: 30, low: 52, high: 98 },
    grabGround: { dx: 0, w: 32, low: -4, high: 30 },
    deathLift: 26,
    portrait: { key: 'jasiri_idle', frame: 0 },
    tuning: { ...MonsterTuning, walkSpeed: 62, jumpVelocity: -260, punchDamage: 4 },
    quirks: ['squish', 'zap'],
    lines: linesFor('jasiri'),
    superAttack: { kind: 'blast', name: 'POWER SURGE!', kills: 300, anim: 'laugh', reach: 90 },
  },
  {
    id: 'kabira',
    skin: 'dark',
    // no fist art of her own yet: borrows Jasiri's (same skin tone)
    fist: { fist: 'sprites/jasiri/fist.png', arm: 'sprites/jasiri/arm.png', shrink: 2 },
    name: 'KABIRA',
    nameColor: Palette.peach,
    frameWidth: 75,
    frameHeight: 126,
    feetY: 125,
    centerX: 37,
    body: { w: 40, h: 120 },
    anim: 'kabira',
    hasPickup: false,
    pickupGrabAt: 0,
    lowSmash: null,
    canClimb: true,
    hands: {
      hold: { x: 68, y: 38 },
      walk: { x: 64, y: 44 },
      mouth: { x: 38, y: 27 },
      squeeze: { x: 62, y: 34 },
      ground: { x: 50, y: 116 },
    },
    punch: { dx: 10, w: 30, low: 55, high: 100 },
    grabGround: { dx: 6, w: 34, low: -4, high: 30 },
    deathLift: 30,
    portrait: { key: 'kabira_idle', frame: 0 },
    // heavy: slower, lower jumps, hits hard, gets hungry slower
    tuning: { ...MonsterTuning, walkSpeed: 56, jumpVelocity: -215, punchDamage: 5, hungerPerSecond: 1 },
    quirks: ['handful', 'spike'],
    lines: linesFor('kabira'),
    superAttack: { kind: 'stomp', name: 'BODY SLAM!', kills: 280, anim: 'jump', reach: 100 },
  },
];

export function getCharacter(id: string | undefined): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
