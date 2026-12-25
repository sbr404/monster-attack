import type { FistTone } from '../assets/art/skybar';
import { MonsterTuning, StatTuning } from './game';
import RAW_BIOS from '../content/bios.txt?raw';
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
export type SayKind = 'quirk' | 'grab' | 'grabCar' | 'grabBus' | 'eat' | 'squeeze' | 'drink' | 'throw' | 'bus' | 'super' | 'die' | 'win' | 'barrel' | 'mega' | 'hotdog' | 'icecream' | 'laugh' | 'train' | 'lick' | 'giga';

const KINDS: SayKind[] = ['quirk', 'grab', 'grabCar', 'grabBus', 'eat', 'squeeze', 'drink', 'throw', 'bus', 'super', 'die', 'win', 'barrel', 'mega', 'hotdog', 'icecream', 'laugh', 'train', 'lick', 'giga'];

/** Every giant's dialogue, from `src/content/lines.txt` (`[id.kind]` sections, one line each). */
const LINES: Record<string, Partial<Record<SayKind, string[]>>> = {};
/** Per-quirk lines (`[id.quirk.<kind>]` sections), said instead of the plain `[id.quirk]` ones. */
const QUIRK_LINES: Record<string, Partial<Record<string, string[]>>> = {};
/** Any other `[id.key]` section (cutscene lines such as `[maxine.intro1a]`), by lower-case key. */
const CUT_LINES: Record<string, Partial<Record<string, string[]>>> = {};
{
  let cur: string[] | null = null;
  for (const raw of RAW_LINES.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const head = /^\[(\w+)\.(\w+)(?:\.(\w+))?\]$/.exec(line);
    if (head) {
      const id = head[1].toLowerCase();
      const kind = KINDS.find((k) => k.toLowerCase() === head[2].toLowerCase());
      if (head[3]) cur = kind === 'quirk' ? ((QUIRK_LINES[id] ??= {})[head[3].toLowerCase()] ??= []) : null;
      else cur = kind ? (((LINES[id] ??= {})[kind] ??= [])) : ((CUT_LINES[id] ??= {})[head[2].toLowerCase()] ??= []);
      continue;
    }
    cur?.push(line.toUpperCase());
  }
}

export const STAT_KEYS = ['power', 'speed', 'jump', 'toughness', 'appetite'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type CharacterStats = Record<StatKey, number>;

/** Stars → tuning (`StatTuning` in config/game.ts). */
export function statsTuning(st: CharacterStats): typeof MonsterTuning {
  const v = (k: Exclude<keyof typeof StatTuning, 'mid'>, stars: number) => StatTuning[k].at3 + StatTuning[k].per * (stars - StatTuning.mid);
  return {
    ...MonsterTuning,
    punchDamage: v('punchDamage', st.power),
    stompMul: v('stompMul', st.power),
    walkSpeed: Math.round(v('walkSpeed', st.speed)),
    jumpVelocity: Math.round(v('jumpVelocity', st.jump)),
    maxHp: Math.round(v('maxHp', st.toughness)),
    hungerPerSecond: v('hungerPerSecond', st.appetite),
    eatHeal: Math.round(v('eatHeal', st.appetite)),
  };
}

/** Bios from `src/content/bios.txt` (`[id]` sections, lines joined). */
const BIOS: Record<string, string> = {};
{
  let cur: string | null = null;
  for (const raw of RAW_BIOS.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const head = /^\[(\w+)\]$/.exec(line);
    if (head) {
      cur = head[1].toLowerCase();
      BIOS[cur] = '';
      continue;
    }
    if (cur) BIOS[cur] = (BIOS[cur] ? BIOS[cur] + ' ' : '') + line.toUpperCase();
  }
}

function bioFor(id: string): string {
  return BIOS[id] ?? '';
}

/** Her cutscene lines for `key` (`[id.key]` in lines.txt); empty if she has none. */
export function cutLines(def: CharacterDef, key: string): string[] {
  return CUT_LINES[def.id]?.[key.toLowerCase()] ?? [];
}

/** A cutscene line for the tinies' side (`face` steps with `who`): her own `[id.key]` if she has one, else `[cast.key]`. */
export function castLines(def: CharacterDef, key: string): string[] {
  const own = cutLines(def, key);
  return own.length ? own : (CUT_LINES.cast?.[key.toLowerCase()] ?? []);
}

/** Her lines for one quirk (`[id.quirk.<kind>]`), else her plain quirk lines. */
/** Her skin set in the shared hand / foot art (side.png, grab.png, comic/foot.png): 0 light, 1 dark, 2 Fernanda, 3 Ruòqiáng. */
export const toneOf = (def: CharacterDef): number => def.sideHand ?? (def.skin === 'dark' ? 1 : 0);

export function quirkLines(def: CharacterDef, kind: QuirkKind): string[] {
  const own = QUIRK_LINES[def.id]?.[kind.toLowerCase()];
  return own?.length ? own : def.lines.quirk;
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
export type QuirkKind = 'squish' | 'zap' | 'juggle' | 'flick' | 'spike' | 'handful' | 'pop' | 'tear' | 'bubble' | 'tug';

/** Charged by kills; levels the building in front of the giant. */
export interface SuperAttack {
  /**
   * stomp: level the building in front. dash: sprint a screen-length in the facing
   * direction, levelling everything in the way. blast: wind up, then a shock wave from
   * the body flattens everything on screen. inhale: a huge breath sucks every person on
   * screen (and some out of the windows) into her mouth, the wind wrecking buildings and
   * flinging cars; she swallows them all for HP and kills. spin: a twister drifting forward for as long as the dash,
   * blowing apart and flinging every building it touches, whirling people and cars away.
   */
  kind: 'stomp' | 'dash' | 'blast' | 'inhale' | 'spin' | 'flop';
  /**
   * flop (the belly flop): frames played by hand, 'sheet:frame' and ms each; the impact lands on frame `impact` and she
   * stays put. On impact every window on screen bursts and a shockwave levels the street both ways (`FlopTuning`).
   */
  seq?: readonly (readonly [string, number])[];
  impact?: number;
  /** flop: the frame she leaves the ground on and the one she's frozen on at the top (`FlopTuning.lift` / `peakHold`). */
  rise?: number;
  peak?: number;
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
/** Reaction shots (the framed face that pops up on the HUD): gloating, pleased, furious. */
export type ReactionMood = 'gloat' | 'happy' | 'angry';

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
  /** The low hit's timing (s): when it lands and when the move ends; default a quick jab (0.1 / 0.26). */
  lowHit?: { at: number; end: number };
  /** Stomp timing (s): when the foot comes down and when the stomp is over (default 0.22 / 0.45). */
  stompHit?: { at: number; end: number };
  /** Walk frames (sheet frame numbers) where a foot plants: a footstep thump (`StepTuning`). Heavy giants use `heavy.frames`. */
  steps?: number[];
  /** Where the stomping foot lands: px in front of `centerX` in her stomp art at the impact frame (default 6). */
  stompFoot?: number;
  canClimb: boolean;
  /** Where things are held, frame space. */
  hands: { hold: FramePoint; walk: FramePoint; mouth: FramePoint; squeeze: FramePoint; ground: FramePoint };
  /**
   * Where the holding fist really is in each frame (frame pixels), by sheet key and frame index; `null` or a
   * missing entry falls back to the `hands` point for the action. Held things follow it frame by frame.
   */
  handFrames?: Record<string, (FramePoint | null)[]>;
  punch: ReachBox;
  /** Reach for L-grabs of things standing on the ground in front. */
  grabGround: ReachBox;
  /** Shift when keeling over on death so the body lies on the street. */
  deathLift: number;
  /** Portrait for the title screen. */
  portrait: { key: string; frame: number | string };
  /** Her tuning, built from `stats` (`statsTuning`). */
  tuning: typeof MonsterTuning;
  /** 1-5 stars each, shown on the character select screen; they set her tuning. */
  stats: CharacterStats;
  /** A short bio for the character select screen (`content/bios.txt`). */
  bio: string;
  /** Her signature quirks (see `QuirkKind`). */
  quirks: QuirkKind[];
  /** `tear` quirk (her `<anim>_tear` anim): where both hands grip the tiny, and the two fists it's torn apart into (frame space). */
  tear?: { grip: FramePoint; left: FramePoint; right: FramePoint };
  /** `bubble` quirk (her `<anim>_bubble` sheet, 48x48 frames): where the bubble comes out of her lips (frame space). */
  bubble?: { mouth: FramePoint; idle?: boolean };
  /** Chugging a lab barrel: where its lip touches her lips (frame space, on her drink frames), else `hands.mouth`; the barrel
   * tips up from there, its bottom out in front of her face (`LabTuning.chugTilt` / `chugLip`). */
  chug?: FramePoint;
  /** Where her speech bubble hangs from (frame space; it sits above and in front), else `hands.mouth`. */
  speech?: FramePoint;
  /** `tug` quirk (Monika): the sheet and its frames: the bite (hand up to the mouth), the tug's near (hand at the
   * mouth) and far (pulled away) frames, the hand going back down; her mouth and fist on the near and far frames. */
  tug?: {
    sheet: string;
    bite: readonly string[];
    near: string;
    far: string;
    after: readonly string[];
    mouth: FramePoint;
    nearFist: FramePoint;
    farFist: FramePoint;
  };
  lines: Record<SayKind, string[]>;
  superAttack: SuperAttack;
  /** Skin tone of the close-up fist (mini-games). */
  skin: FistTone;
  /** Her set of three in `hands/side.png` (El Train's hand: 0 light, 1 dark, 2 Fernanda, 3 Ruòqiáng); default by `skin`. */
  sideHand?: number;
  /** Close-up face portrait PNG (mini-games); falls back to a crop of the idle frame. Texture key `face_<id>`. */
  face?: string;
  /** Her country's flag (15x10 PNG, drawn 1:1), pinned to her framed face on the select screen. Texture key `flag_<id>`. */
  flag?: string;
  /** Heavy (Kabira): her walk pounds the street on these walk-sheet frames, where a foot plants (`HeavyTuning`). */
  heavy?: { frames: readonly number[] };
  /** Her chibi on the campaign map (feet on the bottom row; drawn at half size, so 1:1 on the 2x canvas). Texture key `chibi_<id>`. */
  chibi?: string;
  /**
   * Reaction-shot faces (64x64 PNGs, bigger ones cropped to the middle; textures `react_<id>_<mood>_<n>`), one or more per
   * mood (a random one each time); a missing mood shows `face`.
   */
  reactions?: Partial<Record<ReactionMood, string | string[]>>;
  /** Comic pages (`systems/Comics`): which of her reaction faces (file name in `faces/`, no extension) is her wicked grin
   * and which her blissful one (the squish comic); else a gloat / happy face. */
  comicFaces?: { grin: string; savor: string };
  /** The select screen's portrait: a random one of these ('face' = `face`, a mood = her faces for it). Default: gloat and happy. */
  selectFaces?: ('face' | ReactionMood)[];
  /** Raise the close-up face this many px (so the eyes clear the fist). */
  faceLift?: number;
  /** The face every mini-game shows (else `face`): her first face of `mood`, its mouth at `mouth`; for a `face` cropped too tight. */
  miniFace?: { mood: ReactionMood; mouth: { x: number; y: number } };
  /** Apartment Squish: her own pointing hand + fingertip (else the shared `sprites/hands/` pair). */
  poke?: { hand: string; finger: string };
  /** Left out of the title screen's choice for now (code and art kept). */
  hidden?: boolean;
  /** Cutscenes: her pose (`pose` step; default `victory`) and laugh (`laugh` step; default her `laugh` anim, else a bounce). */
  cutPose?: string;
  /** Her pose when she wins (mini-games, the level outro): an anim suffix, default 'victory' (Maxine: 'laugh'). */
  winPose?: string;
  cutLaugh?: string;
  /** Mouth on the face portrait (px from its top-left): Lunch Break's tongue comes out of here. */
  faceMouth?: { x: number; y: number };
  /** El Train finale: a 2-frame strip of square mouth close-ups (open, chomp; texture `mouth_<id>`; `size` px, default 64), where the mouth is in a frame and `lift` (view px) to raise it in the hole. Without it the face portrait and a drawn mouth stand in. */
  mouth?: { url: string; x: number; y: number; size?: number; lift?: number };
  /** Close-up fist PNGs (mini-games): `fist` seen from the front, `arm` the forearm behind it. Textures `fist_<id>` / `arm_<id>`. */
  fist?: { fist: string; arm: string; /** drawn this many times too big (integer): shrunk at load */ shrink?: number };
}

const DEFS: Omit<CharacterDef, 'tuning'>[] = [
  {
    id: 'maxine',
    chibi: 'sprites/maxine/chibi.png',
    skin: 'light',
    face: 'sprites/maxine/face.png',
    flag: 'sprites/maxine/flag.png',
    comicFaces: { grin: 'cackle', savor: 'laugh' },
    reactions: {
      gloat: ['sprites/maxine/faces/cackle.png'],
      happy: 'sprites/maxine/faces/laugh.png',
      angry: ['sprites/maxine/faces/shout.png', 'sprites/maxine/faces/snarl.png'],
    },
    faceMouth: { x: 34, y: 48 },
    mouth: { url: 'sprites/maxine/mouth.png', x: 35, y: 47 },
    fist: { fist: 'sprites/maxine/fist.png', arm: 'sprites/maxine/arm.png', shrink: 2 },
    name: 'MAXINE',
    nameColor: Palette.pink,
    frameWidth: 128,
    frameHeight: 128,
    feetY: 124,
    centerX: 61,
    steps: [1, 5], // walk frames where a foot plants (feet widest apart)
    stompFoot: 22, // the front foot at the stomp's impact frame
    body: { w: 28, h: 114 },
    anim: 'maxine',
    winPose: 'laugh',
    hasPickup: true,
    pickupGrabAt: 0.27,
    // the low punch is a kick (kick.png): the foot sweeps up to knee-high and well out in front
    lowSmash: { dx: 4, w: 42, low: -2, high: 70 },
    lowHit: { at: 0.17, end: 0.5 },
    stompHit: { at: 0.39, end: 0.6 },
    canClimb: true,
    hands: {
      hold: { x: 92, y: 38 },
      walk: { x: 92, y: 60 },
      mouth: { x: 66, y: 22 },
      squeeze: { x: 80, y: 30 },
      ground: { x: 92, y: 118 },
    },
    handFrames: {
      maxine_walk: [{ x: 92, y: 38 }, { x: 93, y: 44 }, { x: 91, y: 53 }, { x: 87, y: 59 }, { x: 82, y: 65 }, { x: 79, y: 68 }, { x: 82, y: 65 }, { x: 88, y: 59 }],
      maxine_flex: [{ x: 92, y: 38 }, { x: 81, y: 24 }, { x: 77, y: 23 }, { x: 72, y: 22 }, { x: 72, y: 22 }, { x: 74, y: 22 }, { x: 88, y: 26 }, { x: 93, y: 32 }],
      maxine_pickup: [{ x: 92, y: 38 }, { x: 96, y: 42 }, { x: 102, y: 57 }, { x: 101, y: 95 }, { x: 93, y: 118 }, { x: 83, y: 101 }, { x: 84, y: 76 }, { x: 88, y: 55 }],
    },
    punch: { dx: 6, w: 30, low: 55, high: 100 },
    grabGround: { dx: 4, w: 34, low: -4, high: 30 },
    deathLift: 28,
    portrait: { key: 'maxine_portrait', frame: 0 },
    stats: { power: 4, speed: 3, jump: 2, toughness: 3, appetite: 3 },
    bio: bioFor('maxine'),
    quirks: ['flick', 'tear', 'squish'],
    tear: { grip: { x: 77, y: 44 }, left: { x: 62, y: 50 }, right: { x: 80, y: 48 } },
    lines: linesFor('maxine'),
    superAttack: { kind: 'dash', name: 'TITAN STAMPEDE!', kills: 300, anim: 'walk', reach: 90 },
  },
  {
    id: 'ruoqiang',
    hidden: true,
    chibi: 'sprites/ruoqiang/chibi.png',
    skin: 'light',
    sideHand: 3,
    // El Train finale: her bloody bite (open, chomp), 80x80 frames
    mouth: { url: 'sprites/ruoqiang/mouth.png', x: 40, y: 54, size: 80 },
    // HUD/bubble font has no accents: the name is RUÒQIÁNG
    name: 'RUOQIANG',
    nameColor: Palette.bloodLight,
    frameWidth: 128,
    frameHeight: 128,
    feetY: 124,
    centerX: 62,
    steps: [1, 5], // walk frames where a foot plants (feet widest apart)
    stompFoot: 8, // the front foot at the stomp's impact frame
    body: { w: 26, h: 114 },
    anim: 'ruoqiang',
    face: 'sprites/ruoqiang/face.png',
    flag: 'sprites/ruoqiang/flag.png',
    comicFaces: { grin: 'grin', savor: 'grin' },
    reactions: {
      gloat: 'sprites/ruoqiang/faces/grin.png',
      happy: 'sprites/ruoqiang/faces/grin.png',
      angry: ['sprites/ruoqiang/faces/shout.png', 'sprites/ruoqiang/faces/snarl.png', 'sprites/ruoqiang/faces/annoyed.png', 'sprites/ruoqiang/faces/shocked.png', 'sprites/ruoqiang/faces/sad.png'],
    },
    faceMouth: { x: 32, y: 48 },
    fist: { fist: 'sprites/ruoqiang/fist.png', arm: 'sprites/ruoqiang/arm.png', shrink: 2 },
    hasPickup: true,
    // pickup.png: lowest on f5 (16 fps)
    pickupGrabAt: 0.34,
    lowSmash: null,
    canClimb: true,
    hands: {
      hold: { x: 82, y: 26 },
      walk: { x: 88, y: 40 },
      mouth: { x: 66, y: 22 },
      squeeze: { x: 86, y: 32 },
      ground: { x: 87, y: 118 },
    },
    handFrames: {
      ruoqiang_walk: [{ x: 89, y: 35 }, { x: 90, y: 35 }, { x: 91, y: 41 }, { x: 91, y: 51 }, { x: 85, y: 62 }, { x: 80, y: 68 }, { x: 72, y: 64 }, { x: 70, y: 60 }],
      ruoqiang_mouth: [{ x: 89, y: 33 }, { x: 82, y: 26 }, { x: 78, y: 26 }, { x: 69, y: 24 }, { x: 68, y: 22 }, { x: 67, y: 23 }, { x: 82, y: 29 }, { x: 88, y: 43 }],
    },
    punch: { dx: 6, w: 30, low: 55, high: 100 },
    grabGround: { dx: 4, w: 34, low: -4, high: 30 },
    deathLift: 28,
    portrait: { key: 'ruoqiang_idle', frame: 0 },
    stats: { power: 1, speed: 4, jump: 3, toughness: 2, appetite: 4 },
    bio: bioFor('ruoqiang'),
    quirks: ['juggle', 'tear', 'squish'],
    // the tear on her squeeze frames (no tear anim of her own yet): at her raised fist
    tear: { grip: { x: 77, y: 29 }, left: { x: 72, y: 31 }, right: { x: 83, y: 31 } },
    lines: linesFor('ruoqiang'),
    superAttack: { kind: 'inhale', name: 'DEEP BREATH!', kills: 250, anim: 'idle', reach: 80 },
  },
  {
    id: 'jasiri',
    chibi: 'sprites/jasiri/chibi.png',
    skin: 'dark',
    face: 'sprites/jasiri/face.png',
    flag: 'sprites/jasiri/flag.png',
    comicFaces: { grin: 'smirk', savor: 'laugh' },
    reactions: {
      gloat: ['sprites/jasiri/faces/laugh.png', 'sprites/jasiri/faces/smirk.png'],
      happy: 'sprites/jasiri/faces/grin.png',
      angry: ['sprites/jasiri/faces/shout.png', 'sprites/jasiri/faces/gasp.png'],
    },
    faceMouth: { x: 32, y: 48 },
    mouth: { url: 'sprites/jasiri/mouth.png', x: 37, y: 45 },
    fist: { fist: 'sprites/jasiri/fist.png', arm: 'sprites/jasiri/arm.png', shrink: 2 },
    name: 'JASIRI',
    nameColor: Palette.orange,
    frameWidth: 64,
    frameHeight: 117,
    feetY: 115,
    centerX: 30,
    steps: [0, 4], // walk frames where a foot plants (feet widest apart)
    stompFoot: 12, // the front foot at the stomp's impact frame
    body: { w: 26, h: 112 },
    anim: 'jasiri',
    hasPickup: true,
    pickupGrabAt: 0.22,
    lowSmash: { dx: 2, w: 32, low: -2, high: 70 },
    lowHit: { at: 0.17, end: 0.5 },
    canClimb: true,
    hands: {
      hold: { x: 55, y: 37 },
      walk: { x: 52, y: 58 },
      mouth: { x: 33, y: 24 },
      squeeze: { x: 38, y: 31 },
      ground: { x: 34, y: 106 },
    },
    handFrames: {
      jasiri_walk: [{ x: 56, y: 40 }, { x: 57, y: 44 }, { x: 55, y: 51 }, { x: 50, y: 60 }, { x: 46, y: 63 }, { x: 47, y: 61 }, { x: 50, y: 59 }, { x: 52, y: 49 }],
      jasiri_eat: [{ x: 57, y: 44 }, { x: 53, y: 33 }, { x: 42, y: 26 }, { x: 34, y: 25 }, { x: 33, y: 26 }, { x: 49, y: 27 }, { x: 57, y: 51 }, { x: 49, y: 55 }],
      jasiri_taunt: [null, null, null, null, null, null, null, null, null, { x: 53, y: 36 }, { x: 48, y: 42 }, { x: 43, y: 39 }, { x: 48, y: 45 }, { x: 42, y: 39 }, { x: 46, y: 34 }, null],
      jasiri_pickup: [{ x: 57, y: 41 }, { x: 57, y: 54 }, { x: 51, y: 66 }, { x: 28, y: 104 }, { x: 26, y: 109 }, { x: 28, y: 98 }, { x: 32, y: 80 }, { x: 54, y: 54 }],
    },
    punch: { dx: 6, w: 30, low: 52, high: 98 },
    grabGround: { dx: 0, w: 32, low: -4, high: 30 },
    deathLift: 26,
    portrait: { key: 'jasiri_idle', frame: 0 },
    stats: { power: 5, speed: 2, jump: 2, toughness: 5, appetite: 2 },
    bio: bioFor('jasiri'),
    quirks: ['squish', 'pop'],
    lines: linesFor('jasiri'),
    superAttack: { kind: 'blast', name: 'POWER SURGE!', kills: 300, anim: 'laugh', reach: 90 },
  },
  {
    id: 'kabira',
    chibi: 'sprites/kabira/chibi.png',
    hidden: true,
    flag: 'sprites/kabira/flag.png',
    face: 'sprites/kabira/face.png',
    comicFaces: { grin: 'grin', savor: 'smile' },
    reactions: {
      gloat: ['sprites/kabira/faces/laugh.png', 'sprites/kabira/faces/grin.png'],
      happy: ['sprites/kabira/faces/smile.png', 'sprites/kabira/face.png'],
    },
    faceMouth: { x: 30, y: 40 },
    skin: 'dark',
    // no fist art of her own yet: borrows Jasiri's (same skin tone)
    fist: { fist: 'sprites/jasiri/fist.png', arm: 'sprites/jasiri/arm.png', shrink: 2 },
    name: 'KABIRA',
    nameColor: Palette.peach,
    frameWidth: 75,
    frameHeight: 126,
    feetY: 123,
    centerX: 37,
    stompFoot: 13, // the front foot at the stomp's impact frame
    body: { w: 40, h: 120 },
    anim: 'kabira',
    hasPickup: true,
    pickupGrabAt: 0.27,
    // the low hit is a knee strike (stomp.png's knee-up frames): knee-high, close in front
    lowSmash: { dx: 2, w: 36, low: -2, high: 60 },
    lowHit: { at: 0.14, end: 0.39 },
    // the foot comes down on stomp.png's f5
    stompHit: { at: 0.31, end: 0.5 },
    // so heavy her walk breaks the street: a footfall on each foot's plant in walk.png
    heavy: { frames: [0, 6] },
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
    stats: { power: 4, speed: 1, jump: 1, toughness: 5, appetite: 5 },
    bio: bioFor('kabira'),
    quirks: ['handful', 'spike', 'squish'],
    lines: linesFor('kabira'),
    superAttack: {
      kind: 'flop',
      name: 'BELLY FLOP!',
      kills: 280,
      anim: 'flop',
      reach: 100,
      // wind-up and hop at a steady pace, the curl fast, the landing snappy; flat out a moment, then up via the pick-up frames
      seq: [
        ...[0, 1, 2, 3, 4, 5].map((i) => [`kabira_super:f${i}`, 83] as const),
        ...[6, 7, 8, 9].map((i) => [`kabira_super:f${i}`, 50] as const),
        ['kabira_super:f10', 60],
        ['kabira_super:f11', 42],
        ['kabira_super:f12', 42],
        ['kabira_super:f13', 80],
        ['kabira_super:f14', 80],
        ['kabira_super:f15', 600],
        ['kabira_pickup:f4', 90],
        ['kabira_pickup:f5', 90],
        ['kabira_pickup:f6', 90],
        ['kabira_pickup:f7', 110],
      ],
      impact: 10,
      rise: 4,
      peak: 6,
    },
  },
  {
    id: 'fernanda',
    hidden: true,
    chibi: 'sprites/fernanda/chibi.png',
    skin: 'dark',
    sideHand: 2,
    face: 'sprites/fernanda/face.png',
    flag: 'sprites/fernanda/flag.png',
    // El Train finale: her bloody bite (open, chomp), 80x80 frames
    mouth: { url: 'sprites/fernanda/mouth.png', x: 41, y: 53, size: 80 },
    comicFaces: { grin: 'gloat', savor: 'laugh' },
    reactions: {
      gloat: ['sprites/fernanda/faces/gloat.png', 'sprites/fernanda/faces/cackle.png'],
      happy: 'sprites/fernanda/faces/laugh.png',
      angry: 'sprites/fernanda/faces/shout.png',
    },
    faceMouth: { x: 32, y: 48 },
    fist: { fist: 'sprites/fernanda/fist.png', arm: 'sprites/fernanda/arm.png', shrink: 2 },
    name: 'FERNANDA',
    nameColor: Palette.glassLight,
    frameWidth: 70,
    frameHeight: 124,
    feetY: 122,
    centerX: 33,
    steps: [6, 13], // walk frames where a foot plants (feet widest apart)
    stompFoot: 24, // the front foot at the stomp's impact frame
    body: { w: 32, h: 116 },
    anim: 'fernanda',
    hasPickup: true,
    // pickup.png: lowest on f4 / f5 (16 fps)
    pickupGrabAt: 0.28,
    lowSmash: { dx: 2, w: 32, low: -2, high: 70 },
    lowHit: { at: 0.13, end: 0.46 },
    canClimb: true,
    hands: {
      hold: { x: 64, y: 27 },
      walk: { x: 60, y: 45 },
      mouth: { x: 42, y: 19 },
      squeeze: { x: 56, y: 34 },
      // her hand only reaches her thighs on pickup.png (f5)
      ground: { x: 55, y: 74 },
    },
    handFrames: {
      fernanda_walk: [
        { x: 63, y: 25 }, { x: 62, y: 28 }, { x: 62, y: 35 }, { x: 62, y: 43 }, { x: 63, y: 50 }, { x: 60, y: 58 }, { x: 52, y: 63 }, { x: 50, y: 45 },
        { x: 48, y: 45 }, { x: 48, y: 50 }, { x: 52, y: 55 }, { x: 49, y: 51 }, { x: 50, y: 47 }, { x: 52, y: 42 }, { x: 53, y: 35 },
      ],
      fernanda_eatseq: [
        { x: 60, y: 32 }, { x: 54, y: 26 }, { x: 45, y: 26 }, { x: 42, y: 23 }, { x: 41, y: 23 }, { x: 42, y: 23 }, { x: 47, y: 24 }, { x: 57, y: 30 },
      ],
    },
    punch: { dx: 8, w: 30, low: 55, high: 100 },
    grabGround: { dx: 4, w: 34, low: -4, high: 30 },
    deathLift: 28,
    portrait: { key: 'fernanda_idle', frame: 0 },
    // a dancer: light on her feet, quick, high jumps, softer punches
    stats: { power: 2, speed: 4, jump: 4, toughness: 3, appetite: 3 },
    bio: bioFor('fernanda'),
    quirks: ['pop', 'bubble', 'squish'],
    bubble: { mouth: { x: 36, y: 22 } },
    lines: linesFor('fernanda'),
    superAttack: { kind: 'dash', name: 'SAMBA STAMPEDE!', kills: 300, anim: 'walk', reach: 90 },
  },
  {
    id: 'monika',
    chibi: 'sprites/monika/chibi.png',
    // her portraits are 80x80: the laughing face is her default (the old cropped face.png is retired), then the grin
    face: 'sprites/monika/faces/laugh.png',
    faceMouth: { x: 51, y: 50 },
    flag: 'sprites/monika/flag.png',
    comicFaces: { grin: 'grin', savor: 'laugh' },
    reactions: {
      gloat: ['sprites/monika/faces/laugh.png', 'sprites/monika/faces/grin.png'],
      happy: ['sprites/monika/faces/laugh.png', 'sprites/monika/faces/grin.png'],
      angry: ['sprites/monika/faces/shout.png', 'sprites/monika/faces/scream.png', 'sprites/monika/faces/pained.png'],
    },
    selectFaces: ['face'],
    skin: 'light',
    // no fist art of her own yet: borrows Maxine's (same skin tone)
    fist: { fist: 'sprites/maxine/fist.png', arm: 'sprites/maxine/arm.png', shrink: 2 },
    mouth: { url: 'sprites/monika/mouth.png', x: 54, y: 52, size: 80, lift: 6 },
    name: 'MONIKA',
    nameColor: Palette.yellow,
    frameWidth: 96,
    frameHeight: 152,
    feetY: 147,
    centerX: 44,
    steps: [0, 6], // walk frames where a foot plants (feet widest apart)
    stompFoot: 21, // the front foot at the stomp's impact frame
    body: { w: 40, h: 140 },
    anim: 'monika',
    hasPickup: true,
    pickupGrabAt: 0.29,
    lowSmash: { dx: 4, w: 44, low: -2, high: 80 },
    lowHit: { at: 0.25, end: 0.5 },
    canClimb: true,
    hands: {
      hold: { x: 84, y: 37 },
      walk: { x: 84, y: 40 },
      mouth: { x: 62, y: 28 },
      squeeze: { x: 72, y: 46 },
      ground: { x: 60, y: 140 },
    },
    // the raised hand's pinch (fingertips + 6 px) per frame: the held tiny or car follows it
    handFrames: {
      monika_idle: [{ x: 84, y: 37 }, { x: 84, y: 37 }, { x: 84, y: 37 }, { x: 84, y: 37 }, { x: 84, y: 37 }, { x: 84, y: 37 }, { x: 84, y: 37 }, { x: 84, y: 38 }],
      // eat.png: the hand comes up to her mouth (f2-f6), the tug's f7 / f8, back down
      monika_eat: [{ x: 84, y: 37 }, { x: 70, y: 32 }, { x: 60, y: 30 }, { x: 62, y: 31 }, { x: 63, y: 31 }, { x: 63, y: 31 }, { x: 64, y: 31 }, { x: 67, y: 33 }, { x: 79, y: 35 }, { x: 82, y: 37 }, { x: 84, y: 40 }],
      monika_walk: [{ x: 84, y: 37 }, { x: 84, y: 37 }, { x: 84, y: 39 }, { x: 84, y: 40 }, { x: 84, y: 40 }, { x: 84, y: 40 }, { x: 84, y: 42 }, { x: 84, y: 41 }, { x: 84, y: 40 }, { x: 84, y: 39 }, { x: 84, y: 40 }, { x: 84, y: 40 }],
    },
    punch: { dx: 10, w: 34, low: 64, high: 116 },
    grabGround: { dx: 6, w: 38, low: -4, high: 34 },
    deathLift: 34,
    portrait: { key: 'monika_idle', frame: 0 },
    // the tallest: strong and sturdy, slow, low jumps (placeholder stars)
    stats: { power: 4, speed: 2, jump: 2, toughness: 4, appetite: 3 },
    bio: bioFor('monika'),
    quirks: ['tug', 'bubble', 'squish'],
    // the bubble is blown from her idle pose (her lips on idle.png)
    bubble: { mouth: { x: 55, y: 28 }, idle: true },
    // speech bubbles above her head, not over her face
    speech: { x: 57, y: 16 },
    // eat.png: the quirk starts on f3 of her eat; f3-f6 bring the tiny up and bite, f7 (hand at the mouth) / f8 (pulled away) the tug-of-war
    tug: {
      sheet: 'monika_eat',
      bite: ['f3', 'f4', 'f5', 'f6'],
      near: 'f7',
      far: 'f8',
      after: ['f9', 'f10'],
      mouth: { x: 65, y: 28 },
      nearFist: { x: 67, y: 29 },
      farFist: { x: 73, y: 30 },
    },
    lines: linesFor('monika'),
    superAttack: { kind: 'spin', name: 'ALPINE TWISTER!', kills: 280, anim: 'spin', reach: 100 },
  },
];

/** The line-up order on the select screen (and the dev key C's hidden giants after them). */
const ORDER = ['maxine', 'jasiri', 'monika', 'fernanda', 'ruoqiang', 'kabira'];

export const CHARACTERS: CharacterDef[] = DEFS.map((d) => ({ ...d, tuning: statsTuning(d.stats) })).sort(
  (a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id),
);

/** The giants on offer (not hidden). */
export const PLAYABLE: CharacterDef[] = CHARACTERS.filter((c) => !c.hidden);

/** Her def by id (hidden giants too: the select screen's dev key C offers them); unknown ids get the first playable. */
export function getCharacter(id: string | undefined): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? PLAYABLE[0];
}
