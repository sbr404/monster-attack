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
export type SayKind = 'grab' | 'grabCar' | 'eat' | 'squeeze' | 'throw' | 'bus' | 'super' | 'die';

/** Charged by kills; levels the building in front of the giant. */
export interface SuperAttack {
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
  /** Frame-space Y of the bottom of the feet. */
  feetY: number;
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
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'maxine',
    name: 'MAXINE',
    nameColor: Palette.pink,
    frameWidth: 128,
    frameHeight: 128,
    feetY: 126,
    body: { w: 28, h: 116 },
    anim: 'maxine',
    hasPickup: true,
    pickupGrabAt: 0.27,
    lowSmash: { dx: 4, w: 30, low: -2, high: 40 },
    canClimb: false,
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
      eat: ['YUM!', 'DELISH!', 'CRUNCHY!', 'MORE!', 'MMM, SALTY!'],
      squeeze: ['FRESH JUICE!', 'SQUEEZE!', 'JUICY!', 'POP!'],
      throw: ['YEET!', 'CATCH!', 'BYE BYE!', 'FETCH!'],
      bus: ['OOPS!', 'LAST STOP!', 'MIND THE GAP!', 'TICKETS PLEASE!'],
      super: ['TITAN STOMP!'],
      die: ['SO... HUNGRY...'],
    },
    superAttack: { name: 'TITAN STOMP!', kills: 150, anim: 'smash', reach: 90 },
  },
  {
    id: 'grumblor',
    name: 'GRUMBLOR',
    nameColor: Palette.monsterLight,
    frameWidth: 48,
    frameHeight: 48,
    feetY: 48,
    body: { w: 22, h: 34 },
    anim: 'monster',
    hasPickup: false,
    pickupGrabAt: 0,
    lowSmash: null,
    canClimb: true,
    hands: {
      hold: { x: 38, y: 12 },
      walk: { x: 37, y: 30 },
      mouth: { x: 36, y: 20 },
      squeeze: { x: 38, y: 14 },
      ground: { x: 42, y: 40 },
    },
    punch: { dx: 5, w: 20, low: 12, high: 28 },
    grabGround: { dx: 5, w: 24, low: -6, high: 34 },
    deathLift: 14,
    portrait: { key: 'monster', frame: 0 },
    tuning: { ...MonsterTuning },
    lines: {
      grab: ['GRAAH!', 'SNACK!', 'MINE!'],
      grabCar: ['SHINY!', 'CRUNCHY CAN!'],
      eat: ['NOM!', 'URP!', 'MORE!'],
      squeeze: ['SQUISHY!', 'GRRRK!'],
      throw: ['HRAAH!', 'BEGONE!'],
      bus: ['BIG SNACK BOX!', 'HEH HEH!'],
      super: ['SWAMP QUAKE!'],
      die: ['BLEURGH...'],
    },
    superAttack: { name: 'SWAMP QUAKE!', kills: 120, anim: 'punch', reach: 70 },
  },
];

export function getCharacter(id: string | undefined): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
