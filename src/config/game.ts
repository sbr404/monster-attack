/** Core resolution & world constants. Everything is in game pixels. */
export const GAME_WIDTH = 384;
export const GAME_HEIGHT = 216;

/** Building tile size. */
export const TILE = 8;
/** Tile rows per building floor. */
export const ROWS_PER_FLOOR = 2;
export const FLOOR_HEIGHT = TILE * ROWS_PER_FLOOR;

/** Y of the street surface: feet stand here. */
export const GROUND_Y = 196;
export const WORLD_WIDTH = 3600;

/** Fraction of a floor's tiles that must be destroyed before it gives way. */
export const FLOOR_COLLAPSE_RATIO = 0.5;

export const Depth = {
  sky: 0,
  skyline: 1,
  buildings: 10,
  props: 12,
  decals: 15,
  debris: 18,
  wrecks: 16,
  civilians: 20,
  vehicles: 22,
  monster: 30,
  held: 31,
  particles: 40,
  popups: 50,
} as const;

export const MonsterTuning = {
  maxHp: 100,
  hungerPerSecond: 1.2,
  walkSpeed: 70,
  jumpVelocity: -230,
  gravity: 520,
  climbSpeed: 50,
  punchDamage: 3,
  punchCooldownMs: 260,
  eatHeal: 18,
  /** HP per passenger juiced in a squeezed car. */
  squeezeHealPerPassenger: 7,
  /** Drinking a squeezed bus: heals like eating this many people; the action lasts this long (s). */
  busDrinkPeople: 100,
  drinkTime: 2.4,
  /** After a super attack, kills don't charge the next one for this long (s). */
  superLockTime: 6,
  /** Shift: run this many times faster (the walk cycle plays faster too). */
  sprintMul: 1.9,
  /** Space + direction: sideways speed of a leap (kept through the air). */
  leapSpeed: 95,
  /** Landing on a roof faster than this (px/s) caves in the top storey; past `heavyLand`, two. */
  roofCaveSpeed: 165,
  heavyLand: 220,
  /** Super attacks. dash: speed (px/s) and distance (px). blast: ring speed (px/s), wind-up (s). */
  dashSpeed: 300,
  dashDistance: 384,
  blastSpeed: 420,
  blastWindup: 1.1,
  /** Growth: from this level, walking through buildings damages them; from `growLevelLevel`, levels them. */
  /** Super attacks tilt the camera this much (radians) with the lens effect, for this long (s). */
  /** Inhale super: seconds of suction, how fast the pull builds, people caught per second (×strength), flight speed (px/s). */
  inhaleTime: 3.2,
  inhaleRamp: 0.8,
  inhaleRate: 1.6,
  inhaleSpeed: 260,
  /** Seconds between gusts that tear windows out (and pull people from them). */
  inhaleGust: 0.07,
  /** Seconds between storeys ripped off the tops of nearby buildings (once the pull is at full strength). */
  inhaleRip: 0.7,
  superTilt: 0.05,
  superMoodTime: 2.4,
  growDamageLevel: 5,
  growLevelLevel: 8,
  /** Stomp (F): instant squish radius around the foot, and fling radius (px, at size 1). */
  stompSquish: 16,
  stompFling: 64,
  /** Growth levels 1..9 interpolate from size 1 to the size where the body is this tall (px). */
  growMaxHeight: 186,
  /** Landing from a jump: squish/flatten radius beyond the body half-width, and tile damage. */
  /** Down in mid-air: slam straight down at this speed; the landing hits harder and wider. */
  slamSpeed: 430,
  slamDamage: 3,
  slamRadiusMul: 1.8,
  /** People out to this far (px, ×size) beyond the slam's squish radius are flung. */
  slamFling: 60,
  landRadius: 16,
  landDamage: 2,
};

export const CivilianTuning = {
  maxAlive: 200,
  initial: 170,
  /** Chance a destroyed tile reveals a person standing in the hole. */
  insiderChance: 0.3,
  /** Chance (instead) that someone tumbles out of a destroyed window. */
  ejectChance: 0.2,
  walkSpeed: 14,
  panicSpeed: 46,
  panicRadius: 110,
  fatalFallSpeed: 190,
};

export const BuildingTuning = {
  /** People killed inside every storey that collapses. */
  floorKillsMin: 30,
  floorKillsMax: 50,
};

/** Damage thrown things do to the building tiles they hit. */
export const ThrowTuning = {
  carDamage: 7,
  carRadius: 12,
  personDamage: 4,
  personRadius: 6,
};

export const ComboTuning = {
  /** Seconds without a kill before the combo ends. */
  window: 3,
  /** Points per kill paid out when a combo of at least `minBonus` ends. */
  bonusPerKill: 10,
  minBonus: 10,
  /** Commentator calls, by combo size. */
  tiers: [
    { at: 10, text: 'KILLING SPREE!' },
    { at: 25, text: 'RAMPAGE!' },
    { at: 50, text: 'ULTRA KILL!' },
    { at: 100, text: 'MASSACRE!' },
    { at: 200, text: 'CARNAGE!' },
    { at: 400, text: 'ANNIHILATION!' },
    { at: 800, text: 'ARMAGEDDON!' },
    { at: 1500, text: 'EXTINCTION EVENT!' },
  ],
};

/** Subway Rush mini-game. */
export const SubwayTuning = {
  /** Where the entrances are on the street (world x). */
  entrances: [560, 1660, 2820],
  intro: 1.3,
  windup: 0.9,
  outro: 4.2,
  track: { beats: 16, firstGap: 1.0, accel: 0.91, minGap: 0.44, window: 0.9, minWindow: 0.32, perfect: 0.45, lives: 2, lead: 0.3, whiffLock: 0.35 },
  /** During the close-up nobody else may stand within this many px of the entrance. */
  clearRadius: 130,
  /** Commuters run out from the stairs this far (px, ×size) before they're under a foot. */
  runOut: 12,
  /** Dutch angle (radians) and lens effect strength during the close-up. */
  tilt: -0.07,
  lens: 1,
  /** A miss: this many commuters flood out and escape. */
  floodCount: 14,
  /** Finale: kills = base + per PERFECT + per GOOD (fail: failKills). */
  baseKills: 80,
  perfectKills: 20,
  goodKills: 10,
  failKills: 20,
  bonus: 3000,
  perfectBonus: 300,
  /** The cave-in runs this many steps out from the entrance, this far apart (px). */
  caveSteps: 9,
  caveSpacing: 22,
};

export const SkyBarTuning = {
  /** Bars go on the buildings nearest these x positions (low enough for her to reach). */
  targets: [1100, 2250, 3250],
  /** Only buildings this many floors or fewer get a bar. */
  maxFloors: 6,
  /** Stay this far (px) from subway entrances. */
  avoid: 90,
  intro: 1.4,
  windup: 1.2,
  outro: 4.2,
  /** Squish this many runners to win; this many escapes and it's over. */
  goal: 12,
  maxEscapes: 3,
  /** Runners: seconds between them (shrinks ×accel to minGap), run speed (grows by speedStep to maxSpeed). */
  firstGap: 1.6,
  accel: 0.88,
  minGap: 0.5,
  speed: 28,
  speedStep: 3.5,
  maxSpeed: 72,
  /** The fist: hover height above the roof, top speed (px/s), acceleration, hit half-width. */
  hover: 30,
  fistSpeed: 160,
  fistAccel: 1100,
  hitRadius: 9,
  /** Character fist art: hit half-width as a share of its width; forearm centre relative to the fist's top centre. */
  fistReach: 0.3,
  armOffset: [6, 3] as [number, number],
  /** Seconds the fist needs to come back up after a hit / after punching empty roof. */
  riseHit: 0.22,
  riseMiss: 0.6,
  /** Finale: extra kills on top of the building collapse. */
  baseKills: 40,
  bonus: 2500,
  /** Close-up: dutch angle and lens. */
  tilt: 0.06,
  lens: 1,
  /**
   * The set: a fake roof `stageCols` tiles wide (spans most of the close-up), a `gap` (px) on
   * each side to fall into, and two towers `towerCols` wide and `towerExtra` floors taller.
   */
  stageCols: 18,
  gap: 6,
  towerCols: 6,
  towerExtra: 8,
  /** Face portrait: its bottom edge sits this far below the roof line (behind the set), eyes just under the hovering fist. */
  faceDrop: 12,
  /** Furniture and people on the set roof are drawn at this scale (smaller = the giant looks bigger). */
  setScale: 0.7,
  /** Seconds the set takes to fade away while the camera pulls back. */
  strike: 0.7,
};

export const Score = {
  tileDamaged: 5,
  tileDestroyed: 25,
  floorCollapsed: 250,
  buildingLeveled: 1500,
  squish: 50,
  eat: 100,
  throwKill: 75,
  carCrush: 150,
  passenger: 40,
  busCrush: 2500,
};

export const TrafficTuning = {
  maxCars: 12,
  initialCars: 9,
  spawnMin: 1.4,
  spawnMax: 3.2,
  /** Chance a spawn is the bus (only one bus at a time). */
  busChance: 0.18,
  busCooldown: 14,
  /** Share of the bus's passengers killed by squishing ONE of its three parts. The rest die in the finale. */
  busPartKillShare: 0.12,
  /** Wrecks & pancakes fade after this many seconds. */
  wreckLife: 45,
  maxWrecks: 24,
};
