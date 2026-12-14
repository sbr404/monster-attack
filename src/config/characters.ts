import type { FistTone } from '../assets/art/skybar';
import { MonsterTuning } from './game';
import { Palette } from './palette';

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
export type SayKind = 'grab' | 'grabCar' | 'grabBus' | 'eat' | 'squeeze' | 'drink' | 'throw' | 'bus' | 'super' | 'die' | 'win';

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
  lines: Record<SayKind, string[]>;
  superAttack: SuperAttack;
  /** Skin tone of the close-up fist (mini-games). */
  skin: FistTone;
  /** Close-up face portrait PNG (mini-games); falls back to a crop of the idle frame. Texture key `face_<id>`. */
  face?: string;
  /** Close-up fist PNGs (mini-games): `fist` seen from the front, `arm` the forearm behind it. Textures `fist_<id>` / `arm_<id>`. */
  fist?: { fist: string; arm: string; /** drawn this many times too big (integer): shrunk at load */ shrink?: number };
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'maxine',
    skin: 'light',
    face: 'sprites/maxine/face.png',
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
    lines: {
      grab: ['GOTCHA!', "C'MERE, CUTIE!", 'MINE!', 'SNACK TIME!', 'HELLO, TINY!'],
      grabCar: ['NICE RIDE!', 'BEEP BEEP!', 'TAKEOUT!', 'TO GO, PLEASE!'],
      grabBus: ['JUICE BOX!', 'FAMILY SIZE!', 'SIX-PACK!'],
      eat: ['YUM!', 'DELISH!', 'CRUNCHY!', 'MORE!', 'MMM, SALTY!'],
      squeeze: ['FRESH JUICE!', 'SQUEEZE!', 'JUICY!', 'POP!'],
      drink: ['AAAH, REFRESHING!', 'BOTTOMS UP!', 'HITS THE SPOT!'],
      throw: ['YEET!', 'CATCH!', 'BYE BYE!', 'FETCH!'],
      bus: ['OOPS!', 'LAST STOP!', 'MIND THE GAP!', 'TICKETS PLEASE!'],
      super: ['TITAN STAMPEDE!'],
      die: ['SO... HUNGRY...'],
      win: ['NEXT STOP: NOWHERE!', 'MIND THE GAP!', 'END OF THE LINE!'],
    },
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
    lines: {
      grab: ['CAUGHT YOU!', 'TOO SLOW!', 'HELLO, LITTLE ONE!', 'COME HERE!'],
      grabCar: ['NICE AND SHINY!', 'TOY CAR!', 'MINE NOW!'],
      grabBus: ['LUNCH BOX!', 'EVERYONE INSIDE?'],
      eat: ['CRISPY!', 'MMM!', 'ANOTHER!', 'NOT BAD!'],
      squeeze: ['POP!', 'SQUEEZE!', 'SO FRAGILE!'],
      drink: ['AAAH!', 'REFRESHING!', 'BOTTOMS UP!'],
      throw: ['FLY!', 'CATCH!', 'GOODBYE!'],
      bus: ['WRONG STOP!', 'HA!', 'OOPS!'],
      super: ['DEEP BREATH!'],
      die: ['NOT... YET...'],
      win: ['TOO EASY!', 'NEXT!', 'IS THAT ALL?'],
    },
    superAttack: { kind: 'inhale', name: 'DEEP BREATH!', kills: 250, anim: 'idle', reach: 80 },
  },
  {
    id: 'jasiri',
    skin: 'dark',
    face: 'sprites/jasiri/face.png',
    fist: { fist: 'sprites/jasiri/fist.png', arm: 'sprites/jasiri/arm.png', shrink: 2 },
    name: 'JASIRI',
    nameColor: Palette.orange,
    frameWidth: 59,
    frameHeight: 117,
    feetY: 115,
    centerX: 28,
    body: { w: 26, h: 112 },
    anim: 'jasiri',
    hasPickup: true,
    pickupGrabAt: 0.22,
    lowSmash: { dx: 2, w: 30, low: -2, high: 40 },
    canClimb: true,
    hands: {
      hold: { x: 53, y: 37 },
      walk: { x: 50, y: 58 },
      mouth: { x: 31, y: 24 },
      squeeze: { x: 36, y: 31 },
      ground: { x: 32, y: 106 },
    },
    punch: { dx: 6, w: 30, low: 52, high: 98 },
    grabGround: { dx: 0, w: 32, low: -4, high: 30 },
    deathLift: 26,
    portrait: { key: 'jasiri_idle', frame: 0 },
    tuning: { ...MonsterTuning, walkSpeed: 62, jumpVelocity: -260, punchDamage: 4 },
    lines: {
      grab: ['HEY THERE, SHORTY!', 'GOT YOU!', 'HELLO, SNACK!', 'NO RUNNING!'],
      grabCar: ['PARKING TICKET!', 'NICE WHEELS!', 'MINE NOW!'],
      grabBus: ['ALL ABOARD!', 'FAMILY PACK!'],
      eat: ['MMM-HMM!', 'TASTY!', 'PROTEIN!', 'GAINS!'],
      squeeze: ['SQUEEZE!', 'GRIP STRENGTH!', 'FRESH PRESSED!'],
      drink: ['POST-WORKOUT SHAKE!', 'AAAH!', 'BOTTOMS UP!'],
      throw: ['HEADS UP!', 'CATCH!', 'SHOT PUT!'],
      bus: ['MISSED YOUR STOP?', 'HA HA HA!', 'OOPSIE!'],
      super: ['POWER SURGE!'],
      die: ['NEED... PROTEIN...'],
      win: ['TOO EASY!', 'WHO\'S NEXT?', 'LOOK AT THESE GUNS!'],
    },
    superAttack: { kind: 'blast', name: 'POWER SURGE!', kills: 300, anim: 'laugh', reach: 90 },
  },
];

export function getCharacter(id: string | undefined): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
