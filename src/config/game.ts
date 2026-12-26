/** Core resolution & world constants. Everything is in game pixels. */
export const GAME_WIDTH = 384;
export const GAME_HEIGHT = 216;
/**
 * Canvas pixels per game pixel. The canvas is GAME_WIDTH*RES wide so a zoomed-out camera (a grown
 * giant at 0.5x) still lands every art pixel on a whole canvas pixel. Layout stays in game pixels:
 * screen scenes use `pixelView`, GameScene's CameraFx multiplies its zoom by RES.
 */
export const RES = 2;

/** Building tile size. */
export const TILE = 8;
/** Tile rows per building floor. */
export const ROWS_PER_FLOOR = 2;
export const FLOOR_HEIGHT = TILE * ROWS_PER_FLOOR;

/** Y of the street surface: feet stand here. */
export const GROUND_Y = 196;
/**
 * The street being played: set by GameScene from the level (`config/levels.ts`) before anything
 * is built. `width` in px; `crowd` / `traffic` scale how many people and cars there are.
 */
export const World = {
  width: 3600,
  crowd: 1,
  traffic: 1,
  /** Nobody spawns left of this x (level 1's empty start). */
  quietUntil: 0,
  /** No traffic spawns left of this x. */
  trafficFrom: 0,
  /** 0: both ways; -1 / 1: all traffic drives that way. */
  trafficDir: 0,
  /** Where the open street ends: the level's blocker until it's broken, else `width`. People, traffic and forces stay left of it. */
  end: 3600,
  /** People and traffic come in from the screen's edges only left of this x (level 1: nobody drives into the drive-in's lot). */
  spawnEnd: Infinity,
};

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
  /** Riot vans: in front of her legs (walking doesn't flatten them, so she mustn't seem to stand in one). */
  vans: 30.5,
  held: 31,
  particles: 40,
  popups: 50,
} as const;

/**
 * The army (`systems/ArmySystem`): defense lines placed by the level (`LevelDef.armyLines`), always there, dug in; tanks
 * (`Vehicle` model 'tank') and soldiers (`ARMY_VARIANT`); shells and rockets (`systems/Projectiles`). Fortifications are props
 * (`fort` sheet) with HP. Damage numbers are HP (she has about 100).
 */
export const ArmyTuning = {
  /** A line opens fire once she's within this many px of it (either side). */
  lineRange: 150,
  /** A line's layout, from its x (px; she comes from the left): the bunker's middle (barriers, sandbags, wire in one;
   * it blocks her until it's down), the soldiers in front of it, then the tanks behind. */
  bunkerAt: 36,
  soldiersAt: [8, 60] as [number, number],
  tankAt: 124,
  tankGap: 60,
  /** No buildings this close (px) to either end of a line: it stands in the open. */
  clearing: 60,
  /** Soldiers: this many kills near them before they break (braver than SWAT). */
  panicKills: 60,
  /** Riflemen: bursts like SWAT's. */
  burstEvery: [1.0, 1.8] as [number, number],
  burst: 3,
  burstGap: 0.1,
  hitChance: 0.2,
  damage: 1,
  /** Rocket troops: one rocket every few seconds (random in the range), its speed (px/s), aim spread (px) and damage. */
  rocketEvery: [3.5, 5.5] as [number, number],
  rocketSpeed: 150,
  rocketSpread: 12,
  rocketDamage: 4,
  /** Tanks: a shell every few seconds; its flight time (s, by distance), gravity, aim spread (px), damage to her and the blast. */
  tankEvery: [3.8, 5.5] as [number, number],
  shellTime: { per100: 0.35, min: 0.45, max: 1.2 },
  shellGravity: 220,
  shellSpread: 24,
  shellDamage: 7,
  /** A blast (shell or rocket): its radius (px) and the damage to buildings in it. */
  blast: 16,
  blastBuildings: 4,
  /** Crew aboard a tank (shaken out into her mouth like a riot van's). */
  tankCrew: 2,
  /** Stomps to flatten a tank, by her power stars 1..5 (more than a riot van). */
  tankStomps: [6, 5, 4, 4, 3],
  /** Holding a tank: her walk slows to this; thrown, it flies this share of a car's speed and hits this much harder. */
  carrySpeed: 0.6,
  throwSpeed: 0.45,
  throwDamageMul: 4,
  throwRadiusMul: 2,
  /** Fortifications: hits per damage stage (two stages: whole, battered at half, then it's down). Walking into them doesn't count. */
  fortHits: { bunker: 5 } as Record<'bunker', number>,
} as const;

/** The street's end (`systems/LevelEnd`): the blocker and the drop-in once the goal is met. */
export const LevelEndTuning = {
  /** Walking into the blocker too early: seconds between her lines; she turns after `turnAfter` s and steps back `stepBack` px. */
  nagEvery: 3,
  turnAfter: 1.5,
  stepBack: 6,
  /** Goal met: the camera's pan (s), then she drops in `landAt` px before the blocker, from `dropFrom` px up at `dropSpeed`;
   * she's back in control `landHold` s later. */
  panTime: 1.2,
  landAt: 50,
  dropFrom: 320,
  dropSpeed: 300,
  landHold: 1.4,
  /** Bursting through: debris, blasts across the blockade, smoke particles in the cloud, and seconds the wreck keeps smoking. */
  debris: 40,
  blasts: 3,
  smoke: 70,
  smokeLinger: 2.5,
} as const;

/** Army waves (levels with an `army` / `tank` force), by the wanted level: APCs from `apcFrom`, rolling tanks at ALL OUT. */
export const ArmyWaveTuning = {
  apcFrom: 3,
  /** APCs per wave (-1 = endless) and at once, for wanted apcFrom.. 4. */
  apcTotal: [2, -1],
  apcAtOnce: [1, 2],
  /** Seconds before a wave's first APC, and between APCs. */
  apcDelay: 5,
  apcEvery: 8,
  apcSpeed: 80,
  /** Soldiers out of an APC (the first `rockets` carry rockets), and aboard (driver and gunner: shaken out into her mouth). */
  squad: 5,
  rockets: 1,
  apcStay: 2,
  /** Parks this far from her (random in the range); drives after her once she's `regroup` px away (tanks too). */
  apcStopAt: [140, 190] as [number, number],
  regroup: 280,
  /** The auto-cannon: like the riot turret, heavier. */
  cannonRange: 240,
  cannonEvery: [1.4, 2.4] as [number, number],
  cannonBurst: 4,
  cannonGap: 0.14,
  cannonHitChance: 0.4,
  cannonDamage: 1.6,
  /** Squad soldiers keep this far from her, both sides, running at `runSpeed`. */
  range: [60, 130] as [number, number],
  runSpeed: 44,
  /** ALL OUT: tanks rolling in (-1 = endless), at once, delays, speed and where they park. */
  tankTotal: -1,
  tankAtOnce: 2,
  tankDelay: 6,
  tankEvery: 12,
  tankSpeed: 45,
  tankStopAt: [110, 170] as [number, number],
} as const;

/** Damage left on the street (`systems/StreetDamage`): most marks kept, least distance (px) between two of a kind. */
/** Tutorial popups (level 1): seconds before an ignored step goes away, the tick's stay, the slide. */
export const TutorialTuning = {
  timeout: 16,
  /** Seconds a mini-game's explainer card stays up once it has started. */
  explainTime: 4,
  /** A "NEW:" mini-game step goes away once no unplayed mini-game of its kind is left within this many px of its `at`. */
  miniRange: 700,
  /** Show the "NEW:" mini-game cards (and their explainers) at all; off for now. */
  minis: false,
  tickHold: 0.9,
  slide: 0.25,
  /** People / a car brought in for a step: this far ahead of her (px). */
  ahead: 90,
};

export const StreetTuning = {
  max: 150,
  /** From this growth level her plain walk leaves cracked footprints too. */
  printGrowth: 6,
  spacing: { crack0: 10, crack1: 10, print: 12, crater: 20, craterBig: 28 } as Record<'crack0' | 'crack1' | 'print' | 'crater' | 'craterBig', number>,
  /** Worn patches: the street is cut into `patchW` px slots; each mark adds its `wear` to its slot, and a slot past
   * `patchAt` gets a `patch` laid under the marks (neighbouring patches meet edge to edge). */
  patchW: 48,
  patchAt: 6,
  wear: { crack0: 1, crack1: 1, print: 1, crater: 2, craterBig: 3 } as Record<'crack0' | 'crack1' | 'print' | 'crater' | 'craterBig', number>,
};

/** Keep running (Shift) and she builds up to a sprint. */
export const SprintTuning = {
  /** Seconds of running before she starts to speed up, seconds to reach top speed, top speed × the run speed. */
  after: 2.5,
  ramp: 0.5,
  topMul: 2,
  /** A tread every this many px (× her size): camera shake, building damage (per tread, to what she brushes past). */
  stride: 22,
  shake: 0.12,
  damage: 1,
};

/**
 * Character stats (1-5 stars each, `CharacterDef.stats`) → her tuning: each value is `at3 + per * (stars - mid)`.
 * power: punch damage and stomp damage (×); speed: walk speed; jump: jump strength; toughness: max HP;
 * appetite: hunger drain and the HP an eaten person gives.
 */
export const StatTuning = {
  /** Stars that give the `at3` values (today's feel). */
  mid: 3,
  punchDamage: { at3: 10.1, per: 2 },
  stompMul: { at3: 1.5, per: 0.3 },
  walkSpeed: { at3: 74.4, per: 9.6 },
  jumpVelocity: { at3: -255, per: -12 },
  maxHp: { at3: 100, per: 20 },
  /** Appetite is all upside: more stars, a slower hunger drain and more HP per bite. */
  hungerPerSecond: { at3: 1.2, per: -0.15 },
  eatHeal: { at3: 27, per: 4.5 },
};

export const MonsterTuning = {
  maxHp: 100,
  /** Stomp damage multiplier (from her power). */
  stompMul: 1,
  hungerPerSecond: 1.2,
  walkSpeed: 70,
  jumpVelocity: -230,
  gravity: 520,
  /** Climbing buildings (W against a facade) is switched off for now; the code stays. */
  climb: false,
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
  /**
   * spin (Monika's twister): she drifts forward at `spinSpeed` px/s for `spinTurns` turns of her spin anim; everything within
   * `spinReach` px of her middle is caught: buildings blown apart and flung, people whirled off, cars flung
   * (`spinFling` px/s, up `spinLift`); `spinSwirl` wind / snow flakes circle her.
   */
  spinSpeed: 150,
  spinTurns: 2,
  spinReach: 34,
  spinFling: 260,
  spinLift: 220,
  spinSwirl: 110,
  blastSpeed: 420,
  blastWindup: 1.1,
  /** During the blast's wind-up she swells up to `blastGrow` bigger (0.2 = 20%), throbbing `blastPulse` times a second. */
  blastGrow: 0.2,
  blastPulse: 3,
  /** Growth: from this level, walking through buildings damages them; from `growLevelLevel`, levels them. */
  /** Super attacks tilt the camera this much (radians) with the lens effect, for this long (s). */
  /** Inhale super: seconds of suction, how fast the pull builds, people caught per second (×strength), flight speed (px/s). */
  inhaleTime: 3.2,
  inhaleRamp: 0.8,
  inhaleRate: 1.6,
  inhaleSpeed: 260,
  /** Seconds between gusts that tear windows out (and pull people from them). */
  inhaleGust: 0.07,
  /** Seconds between patches of facade torn off nearby buildings (once the pull is half strength). */
  inhalePeel: 0.12,
  /** Share of peeled tiles that break right through (holes, damage). */
  inhaleBreak: 0.2,
  /** Seconds of chewing the mouthful before the big swallow. */
  inhaleChew: 1.8,
  superTilt: 0.05,
  superMoodTime: 2.4,
  growDamageLevel: 5,
  growLevelLevel: 8,
  /** Stomp (F): instant squish radius around the foot (`CharacterDef.stompFoot`), and fling radius (px, at size 1): only the
   * shock wave's edge beyond the squish flings. */
  stompSquish: 30,
  stompFling: 50,
  /** Growth levels 1..`growLevels` (G + 1..9, 0 = 10) step evenly from size 1 up to this size. */
  growMaxScale: 2,
  growLevels: 10,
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
  /** Falling from higher than this many storeys splats them on the street. */
  fatalFallFloors: 3,
};

export const BuildingTuning = {
  /** People killed inside every storey that collapses. */
  floorKillsMin: 30,
  floorKillsMax: 50,
  /** Suburb houses are flimsy: their tiles get this share of the normal HP. */
  houseHp: 0.6,
};

/** What a stomp (F) does to the buildings next to her foot. */
export const StompTuning = {
  /** Damage to every tile in reach, and how high the reach goes (px, scaled with her size). */
  damage: 5,
  height: 32,
  /** Reach to each side of the foot, as a multiple of the squish radius. */
  widthMul: 1.5,
  /** A house comes down completely on this many stomps. */
  houseStomps: 2,
};

/** Damage thrown things do to the building tiles they hit. */
export const ThrowTuning = {
  carDamage: 7,
  carRadius: 12,
  personDamage: 4,
  personRadius: 6,
  /** S held while throwing: the throw goes this many degrees below level (speed kept). */
  downAngle: 45,
};

/** Super attacks on buildings that house a mini-game not played yet: this share of each storey's facade is knocked
 * out or cracked, but no storey comes down. */
export const SuperTuning = {
  batter: 0.5,
};

/** Levels: the city is won once this share of all its storeys is gone. */
/**
 * Gameplay cues (`cues`, `systems/ComicCues`): pages that always play, the 1 in `odds` chance for an action after its first time
 * in a level, a broken line's chance after the first, the fewest seconds between two pages.
 * Comic pages (`systems/Comics`, drawn by `ComicView`): a full-height column over the right of the screen, `width` px wide,
 * its left edge leaning `lean` px (top further in), its panels `edge` px in from it (white strip); the slanted gutter's y at
 * the left and right and its width; the word's tilt (share of the gutter's slope); a 2x close-up's drop (share of the face's
 * height below the panel's middle); her hand (centred on its panel): the held tiny's size (`elRiders<n>`), how far its feet sit below the fist's top, how far the fist drops to keep the pair centred, and where it stands on her open palm (px from the grip point) and its size there; the squish comic's turn of the open hand and the fist (degrees, - = CCW), a nudge for the tiny on the turned palm, the fist's thumb gap (px from the cell's middle, unturned); the gore (drawn `scale` x): burst drops, power, gibs, extra eyeballs / bones / skulls (each, drawn `bitsScale` x, their power and gravity in its px: they hang in the air longer), the gravity range of splats running down the panel (onto the divider), the share of falling blood above the divider that lands on it; the eat comic's bite (Lunch Break's jaws drawn `scale` x, centred `at` up the tiny, `open` px apart each, ms to close in, wait, snap, hold shut, px and ms to pull away) the crush comic's foot (the tiny's feet px below the panel's middle, the sole's place down the art, x nudge, px it sinks past the feet, ms before it falls, ms falling, the panel's jolt px, px out either side the gore squirts) the All Out street shot (drawn `scale` x; height px, drop below the panel's middle, tilt degrees, the street's height, the car's lane below its top, ms before the cars, ms braking, the van's lag, where the cruiser and the van stop, ms a light flash, the officers' and SWAT's places from their vehicle, px the SWAT stand nearer, in front of the van) the Line Broken shot (the bunker's middle and the tanks' from its left edge, the tank that turns on her and blows up (from the left edge, ms in), px the tanks roll away, soldiers, where they start from its left edge, px they run) the Mega pages (the growing foot's x from the shot's left and its sole below the street's top, px the growth shot is lifted, the crater's size per foot size, its sizes, ms to the first pulse and between, goo per pulse; the last shot's street height, where the building stands (and the foot lands), its columns and storeys, how hard its tiles fly, the foot's size, the crowd (people, px either side of the building they start, px they flee, px from the foot that are left flat; on impact all of them burst, the wave ms per px out, drops each), ms before it falls and falling, debris and dust, extra s on her grin before the stomp) and chewing (ms a frame, how many chomps, the dribble: px below and either side of her lip, drops a go); the thumb-gap gush (s, drops per 30 ms, power, lean in radians), the share of stains that stick on the fist and the particle pools; s between beats; s the page holds after the last; bubble text width; hit-stop frames.
 */
export const ComicTuning = { width: 176, lean: 14, edge: 4, gutter: [142, 102, 6] as const, wordTilt: 0.7, faceDrop: 0.12, handRider: 3, handPoke: 20, heldDrop: 10, palm: [2, 18] as const, palmRider: 2, handTurn: -90, palmAt: [-20, 14] as const, thumbGap: [36, 12] as const, gore: { scale: 2, burst: 220, power: 150, gibs: 2, bits: 3, bitsScale: 3, bitsPower: 55, bitsGravity: 110, run: [25, 90] as const, onLedge: 0.35, gush: 2.4, jet: 4, jetPower: 105, jetAngle: 0.45, onFist: 0.2, drops: 2400, decals: 500 }, bite: { scale: 4, at: 0.5, open: 30, inMs: 260, waitMs: 280, snapMs: 70, holdMs: 450, away: 140, awayMs: 260 }, foot: { ground: 28, sole: 0.95, dx: 0, sink: 4, waitMs: 320, fallMs: 110, jolt: 5, spread: 22 }, raid: { scale: 2, h: 104, dy: -4, tilt: -7, street: 28, lane: 16, inMs: 150, driveMs: 420, vanMs: 260, carStop: -52, vanStop: 26, flashMs: 140, cops: [-40, 40] as const, swat: [-26, -2, 24] as const, frontDrop: 6 }, rout: { bunker: -76, tanks: [150] as const, wreck: 96, boomMs: 900, tankRun: 110, soldiers: 5, from: 58, run: 80 }, mega: { footX: 70, sole: 4, growDy: -6, crater: 1.6, sizes: [0.5, 1, 1.5, 2] as const, growAt: 350, growGap: 520, goo: 14, wideStreet: 12, wideHit: 10, cols: 8, rows: 8, fling: 4, wideFoot: 1, crowd: 32, crowdSpread: 48, flee: [40, 90] as const, squash: 26, burstMs: 6, burstBlood: 22, stompWait: 900, stompFall: 160, debris: 40, dust: 24, pause: 1.2 }, chew: { ms: 220, chews: 3, lipDrop: 6, lipW: 10, drips: 2 }, beat: 0.9, hold: 3.6, cues: { always: ['allOut', 'mega'] as const, odds: 6, lineOdds: 0.5, gap: 20 }, bubbleW: 110, hitStop: 4 };

/** Cutscene title cards: the subtitle types on after `typeDelay` s, `typeEach` s a letter, then stays `read` s before the `fade` (s). */
export const CardTuning = { typeDelay: 0.4, typeEach: 0.035, read: 2, fade: 0.4 };

export const LevelTuning = {
  winRatio: 0.9,
  /** People killed count towards the destruction %: 1% per this many, up to `killCap` (a share, 0..1). */
  killsPerPercent: 200,
  killCap: 0.1,
  /** Seconds between the last storey falling and the win screen. */
  winDelay: 1.6,
  /** The victory lap: a big shake, then a dutch angle (radians) with the lens look for this long (s). */
  winShake: 1,
  winTilt: 0.09,
  winLens: 0.8,
  winMood: 3.4,
};

/** Signature quirks: now and then a giant does her own thing instead of the plain chomp (or plain grab). */
export const QuirkTuning = {
  /** Chance per eat (per grab for the handful) that the quirk happens, and the minimum seconds between two. */
  chance: 0.21,
  cooldown: 6,
  /** Handful: most people grabbed at once, the fewest that's worth it, extra reach (px) beyond the normal grab box. */
  handful: 12,
  handfulMin: 3,
  handfulReach: 60,
  /** HP per person in a swallowed handful. */
  handfulHeal: 9,
  /** Juggle: seconds in the air before the catch, and how high (px). */
  juggleTime: 0.7,
  juggleHeight: 70,
  /** Flick: seconds of flight, how far and how high (px) before the pop. */
  flickTime: 0.9,
  flickDist: 130,
  flickHeight: 95,
  /** Pop: squeezes (the head puffs up big and purple on each, then back), seconds between them, seconds the head stays
   * puffed, and the gore jet after the pop: seconds, drops per 40 ms, speed, lean from straight up (rad, forward), cone half width. */
  popSqueezes: 3,
  popEvery: 0.45,
  popPuff: 0.22,
  popFountain: 1.0,
  /** Where the popping tiny's feet hang below her fist (px; the head rides on it). */
  popHoldDy: -2,
  popJet: 12,
  popJetPower: 190,
  popJetLean: 0.25,
  popJetSpread: 0.1,
  /** Where the jet starts from the fist (px; x forward, the way she faces). */
  popJetDx: 5,
  popJetDy: -13,
  /** Tear (Maxine): the tiny tears in two this far into her `tear` anim (when its f8 shows), and the move ends at `tearEnd`. */
  tearAt: 1.0,
  tearEnd: 2.15,
  /** How much wider the tiny is stretched just before it tears. */
  tearStretch: 0.7,
  /** Tug (Monika): seconds for the bite (her `tug.bite` frames), then `tugs` pulls, each from `tugSlow` s down to
   * `tugFast` s (half pulled away, half back), the tiny stretched up to `tugStretch` times longer by the last; the
   * bottom half gushes in her fist for `tugHold` s, then goes in too (`tugAfter` s per frame of the way down). */
  tugBite: 0.24,
  tugs: 5,
  tugSlow: 0.5,
  tugFast: 0.26,
  tugStretch: 1.6,
  tugHold: 0.6,
  tugAfter: 0.09,
  /** Bubble (Fernanda): seconds chewing, per growing frame (f0-3), per wobbling frame of the full bubble (f4-7), the
   * burst (f8) shown before it goes, and how much gore it throws (1 = about a tear's worth). */
  bubbleChew: 0.55,
  bubbleGrow: 0.13,
  bubbleWobble: 0.22,
  bubbleBurst: 0.12,
  bubbleGore: 1.6,
  /** The bubble's size against her art (1 = the sheet's 48 px at her scale). */
  bubbleScale: 0.5,
};

/** The science lab: punch it and radioactive barrels fall out; drinking one is a mega mutation. */
export const LabTuning = {
  /** The lab stands somewhere past this x (not right at the start). */
  minX: 700,
  /** Distinct punches (hit bursts) before a barrel drops out. */
  hitsPerBarrel: 3,
  /** Barrels a lab gives up in total. */
  maxBarrels: 3,
  /** Mega mutation: seconds, size (growth level), speed multiplier. Invulnerable throughout. */
  megaTime: 12,
  megaLevel: 10,
  megaSpeed: 1.5,
  /** Giga (a second barrel while Mega): seconds, size as a multiple of her Mega size, her speed and anim speed
   *  (slow motion), seconds between two earth-shaking footfalls, and the most people squished WITH effects per step
   *  (the rest just vanish into the crater). */
  gigaTime: 10,
  gigaScale: 8,
  gigaSpeed: 0.35,
  gigaStep: 1.3,
  gigaGore: 14,
  /** Seconds of chugging. */
  chugTime: 1.6,
  /** Chugging: the barrel's tilt (degrees past level) and how far its lip sits from its bottom centre (px). */
  chugTilt: 110,
  chugLip: 14,
  /** A thrown barrel bursts: people within this radius melt (px). */
  splashRadius: 30,
};

/** Reaction shots: how long the framed face stays up (s), the gap between two, and what sets one off. */
export const ReactionTuning = {
  hold: 1.4,
  /** The eating streak's chewing close-up flips open / chomp every this many ms. */
  chewMs: 170,
  cooldown: 5,
  /** Eaten this many within `eatWindow` s: a happy face. */
  eatStreak: 4,
  eatWindow: 4,
  /** A hit of at least this much damage, or HP falling under `lowHp` of the max: an angry face. */
  hurt: 8,
  lowHp: 0.3,
  /** Combo tiers from this one (0-based) up get a face; the last tier gloats. */
  comboFrom: 1,
};

export const ComboTuning = {
  /** Seconds without a kill before the combo ends. */
  window: 3,
  /** Points per kill paid out when a combo of at least `minBonus` ends. */
  bonusPerKill: 10,
  minBonus: 10,
  /** Commentator calls, by combo size. */
  tiers: [
    { at: 50, text: 'KILLING SPREE!' },
    { at: 100, text: 'RAMPAGE!' },
    { at: 250, text: 'MASSACRE!' },
    { at: 500, text: 'CARNAGE!' },
    { at: 1000, text: 'ANNIHILATION!' },
    { at: 2000, text: 'ARMAGEDDON!' },
    { at: 5000, text: 'EXTINCTION EVENT!' },
  ],
};

// Mini-game settings live in ./minigames.ts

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
  /** Street clutter knocked over (pines are worth `prop * 3`). */
  prop: 20,
  hotdog: 300,
  icecream: 400,
  /** The chemical plant bursting. */
  chemplant: 5000,
  /** Someone dissolving in the goo flood. */
  dissolve: 60,
  /** The stadium's gate bursting. */
  stadium: 8000,
  /** An army defense line broken; a tank wrecked. */
  armyLine: 3000,
  tank: 800,
};

/** The big staged centerpieces (the chemical plant) and its goo flood (`systems/GooFlood`). */
export const CenterpieceTuning = {
  /** A `finale` level with the chemical plant is won this many seconds after it bursts (time to watch the flood). */
  floodWin: 3,
  /** Level 2's hospital: the isotope vault's glow (from the second stage), patients running out when it falls, the
   * flask's toss out of the ruin (px/s), and the win this many seconds after she drinks it. A lost flask (thrown) is
   * replaced from the ruin after `flaskAgain` s. */
  vaultGlow: { scale: 1, alpha: 0.6 },
  patients: 36,
  flaskToss: [-70, -220] as [number, number],
  isotopeWin: 1.6,
  flaskAgain: 2,
  /** The chemical plant's green glow: size (x the police lights' 176x128), centre (px right of the plant, px up), alpha,
   * pulse (s) and how much it swells; a little brighter per damage stage. */
  glow: { scale: 3, dx: 10, y: 105, alpha: 0.7, pulse: 2.4, flicker: 0.12 },
  /** Hits to break each stage (punches, stomps, landings, sprints, thrown cars, supers; walking into it doesn't count). */
  hitsPerStage: 5,
  /** A hit counts at most this often (s). */
  hitCooldown: 0.35,
  /** Leaking drips per second, per damage stage. */
  leaks: 3,
  /** The flood: how far it reaches each way (px), how fast its edges run (px/s), its depth (px). */
  floodReach: 384,
  floodSpeed: 110,
  floodDepth: 8,
  /** Seconds it stays at full reach, then seconds to drain away. */
  hold: 10,
  drain: 4,
  /** Seconds someone caught in it struggles before dissolving. */
  dissolve: 1.6,
  /** HP per second the giant soaks up standing in it. */
  gooHeal: 3,
  /** When it bursts, this many people come running out of the buildings and ruins around it (over this many seconds), into the goo. */
  floodPeople: 90,
  floodPeopleTime: 3,
};

/** Opposing forces, so far the police (`systems/PoliceSystem`). */
export const PoliceTuning = {
  /**
   * Wanted levels 1..4 (4 = ALL OUT, three red stars): reached at this share of the city wrecked (the level goal %, kills included) (only goes
   * up). Each level sends one wave: `waveTotal` cruisers in all (0 = unlimited), at most `waveAtOnce` in play at a time
   * (on their way, or with officers still fighting). A beaten wave leaves the street quiet until the next level.
   */
  wantedAt: [0.1, 0.33, 0.66, 0.75],
  waveTotal: [2, 8, 12, 0],
  waveAtOnce: [2, 3, 4, 4],
  /** Seconds before a wave's first cruiser, and between cruisers while there's room for one. */
  waveDelay: 1.5,
  dispatchEvery: 3,
  /** Officers per cruiser. */
  crew: 2,
  cruiserSpeed: 110,
  /** A cruiser pulls up this far from her (random in the range). */
  stopAt: [100, 140] as [number, number],
  /** Officers keep this far from her (px), closing in or backing off at `runSpeed`. */
  range: [55, 120] as [number, number],
  runSpeed: 38,
  /** Seconds between shots (random in the range), the chance a shot hits, and the HP it takes. */
  fireEvery: [1.2, 2.4] as [number, number],
  hitChance: 0.55,
  damage: 1,
  /** An officer loses their nerve after this many people are killed within `fearRadius` of the giant near them
   * (forgotten at `fearDecay` per second): from then on they're a plain panicking tiny. */
  panicKills: 8,
  fearRadius: 130,
  fearDecay: 0.8,
} as const;

/**
 * SWAT (`systems/PoliceSystem`, levels with a `swat` / `riot` force): on top of the police wave, each wanted level sends
 * riot vans (`vanTotal`, -1 = endless; at most `vanAtOnce` on the street). A van pulls up, its `crew` get out (black,
 * helmets, assault rifles) and its roof turret opens fire; `vanStay` (driver and gunner) stay aboard. Officers aren't
 * squished by her walking over them, only by real attacks; they flank her on both sides and fire in bursts.
 */
export const SwatTuning = {
  vanTotal: [0, 1, 2, -1],
  vanAtOnce: [0, 1, 1, 2],
  /** Seconds before a level's first van, and between vans. */
  vanDelay: 4,
  vanEvery: 6,
  vanSpeed: 90,
  /** Gets out of the van / stays aboard (driver and gunner: shaken out into her mouth when she eats the van). */
  crew: 4,
  vanStay: 2,
  /** A van pulls up this far from her (random in the range); parked, it drives after her once she's `regroup` px away. */
  stopAt: [150, 200] as [number, number],
  regroup: 280,
  /** Officers keep this far from her (px), on both sides of her, running at `runSpeed`. */
  range: [70, 140] as [number, number],
  runSpeed: 48,
  /** Bursts: seconds between them (random in the range), shots in one, seconds between those shots; per shot the
   * chance to hit and the HP it takes. */
  burstEvery: [0.9, 1.6] as [number, number],
  burst: 3,
  burstGap: 0.09,
  hitChance: 0.25,
  damage: 1,
  /** Braver than the police: this many kills near them before they panic. */
  panicKills: 20,
  /** The roof turret: fires at her within `turretRange` px; bursts like the rifles, heavier. */
  turretRange: 230,
  turretEvery: [1.6, 2.6] as [number, number],
  turretBurst: 5,
  turretGap: 0.08,
  turretHitChance: 0.35,
  turretDamage: 1,
  /** Stomps (F, or a ground slam) to flatten a van, by her power stars 1..5. Walking over it or squeezing it does nothing. */
  vanStomps: [3, 3, 2, 2, 1],
  /** A thrown van hits buildings this much harder (damage and radius) than a car. */
  throwDamageMul: 2.5,
  throwRadiusMul: 1.5,
  /** Eating a van: seconds per crew member shaken out into her mouth. */
  shakeEvery: 0.3,
} as const;

/** Level 1's drive-in cinema (`systems/DriveIn`, `LevelDef.drivein`). */
export const DriveInTuning = {
  /** Cutscene set-piece pan: the camera centres this far right of the sign's x (on the sign with the lot behind it). */
  signFocus: 90,
  /** She stops this many seconds as she tears through the screen; her line comes `lineAt` s in. */
  tearHold: 0.9,
  lineAt: 0.5,
  /** Debris (boards, canvas) from the hole: `debris` boards per burst down its height (`bursts` rows), `canvas` white scraps,
   * `sparks` from the torn wiring up top; then `after` more bursts `afterGap` s apart (smaller: `afterShare` of the boards),
   * and smoke puffs from the hole every `smokeEvery` s for `smokeFor` s. */
  debris: 34,
  bursts: 4,
  canvas: 40,
  sparks: 18,
  after: [0.12, 0.28, 0.5],
  afterShare: 0.45,
  smokeEvery: 0.08,
  smokeFor: 2.4,
  /** Seconds after the tear before the lot panics. */
  panicDelay: 0.4,
  /** Share of the cars that start driving at once; one more every `startEvery` s after. */
  panicShare: 0.4,
  startEvery: 1.6,
  speed: [55, 95],
  /** Parked cars: chance their people jump out at the panic, and how many. */
  ejectChance: 0.7,
  eject: [1, 3],
  /** Bumps a driving car takes before it's a wreck (head-on crashes wreck both at once). */
  crashHits: 3,
  /** Patrons on foot stay this far inside the lot (px). */
  penMargin: 10,
  /** The level's won when this many lot cars are left. */
  winLeft: 0,
} as const;

/** Level 4's finale: the fans pouring out of the burst stadium (`systems/Stampede`). */
export const StadiumTuning = {
  /** Fans in the stadium. When every one of them is out (squished or escaped), a `finale` level is won. */
  fans: 1000,
  /** ...but each one counts this many times (kills and the HUD's FANS LEFT): the papers say 10,000. */
  countAs: 10,
  /** Fans out of the gate per second, and at most this many on the street at once. */
  rate: 45,
  alive: 160,
  /** A fan this far (px) past the gate has got away. */
  escape: 520,
  /** Speed (px/s) range of a running fan. */
  speed: [40, 70] as [number, number],
  /** Once this share of the fans is out of the gate, Stadium Snack starts (the finale); when it ends, the level is won. */
  snackAt: 1 / 3,
};

/** Street clutter (`systems/PropSystem`) and the hot dog cart. */
export const PropTuning = {
  /** Keep this far (px) from doors, subway entrances and other props. */
  clearDoor: 12,
  clearSubway: 34,
  gap: 14,
  /** A toppling pine: fall time (s) and how far it reaches along the street (px). */
  timberTime: 0.45,
  timberLength: 34,
  /** A broken hydrant gushes for this long (ms). */
  gushMs: 3500,
  /** Broken props fade away after this many seconds. */
  life: 25,
  /** Eating a whole hot dog cart heals this many times what one person does (her `eatHeal`). */
  hotdogHeal: 2.5,
  /** The ice cream truck: eaten whole, this many times a person's heal; HP for just stepping on it; people queueing around it [min, max]. */
  icecreamHeal: 3.5,
  /** Share of `icecreamHeal` the first bite gives (the truck crumples into a cone in her fist; the second bite eats it). */
  icecreamBite: 0.5,
  icecreamStompHeal: 10,
  icecreamCrowd: [8, 12] as [number, number],
};

export const TrafficTuning = {
  /** Street traffic drives up to this many px higher or lower than the road line (a random lane per car). */
  lane: 3,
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

/** The follow camera. */
export const CameraTuning = {
  /** Px of empty street past both ends of the level, which a zoomed-out view may show. */
  apron: 400,
  /** How dark the lens look's vignette gets at full strength. */
  vignette: 0.15,
  /** Grown past this size, the camera pulls back to `wideZoom` (street and head both in view). */
  wideAt: 1.5,
  wideZoom: 0.5,
  /** The HUD's news ticker (screen px): zoomed out, the street is lifted above it. */
  tickerH: 9,
  /** How fast the zoom eases (per second). */
  zoomEase: 4,
};

/**
 * Kabira's BELLY FLOP! super: she hops, curls and lands belly first. On impact a nuclear-white flash, every window
 * on screen bursts, and a shockwave rolls out both ways, levelling each building as it passes.
 */
export const FlopTuning = {
  /** At the glare the camera closes in on her (zoom, Dutch angle in radians, lens 0..1) until she drops. */
  camZoom: 1.5,
  camTilt: -0.1,
  camLens: 0.6,
  /** Extra height of the hop (px at size 1, on top of the art's own), eased up and down. */
  lift: 60,
  /** Frozen at the top of the hop this long (s), with a glint, before she drops. */
  peakHold: 0.75,
  /** The flash: full white fading over this long (ms), plus a swelling glow at the impact. */
  flashMs: 900,
  /** Hit-stop frames on impact. */
  hitStop: 6,
  /** Shockwave speed (px/s), each way. */
  waveSpeed: 320,
  /** Chance a facade (non-glass) tile bursts with the windows. */
  facade: 0.35,
  /** The crater's scale. */
  crater: 2,
  /** Kill push on the people the wave vaporises. */
  splat: 320,
};

/** The campaign map. */
export const MapTuning = {
  /** Her chibi's scale (0.5: drawn 1:1 on the 2x canvas). */
  chibiScale: 0.5,
  /** Her chibi's idle breathing: squashed by `chibiSquash` of her height (and as much wider), each way in `chibiBreathMs`. */
  chibiSquash: 0.05,
  chibiBreathMs: 650,
  /** Where her feet stand, from the marker's origin (6 px above the node's centre): on top of the node. */
  chibiFeet: 1,
};

/**
 * Heavy giants (`CharacterDef.heavy`, Kabira): every footfall of her plain walk (on the walk frames where a foot
 * plants) pounds the street: a thump, a cracked print, people squished under the foot and knocked over around it,
 * cars hopping, props falling, the ground floors' windows rattling out and their facades chipping (never a collapse).
 */
/** Footsteps (`CharacterDef.steps`): thump volume per size (capped), pitch (lower as she grows), louder sprinting; from this size on a little camera jolt per step. */
export const StepTuning = {
  vol: 0.16,
  volMax: 0.5,
  rate: 1.15,
  sprintMul: 1.5,
  shakeAt: 1.4,
  shake: 0.04,
};

export const HeavyTuning = {
  /** Camera shake per step (trauma), times `sprintMul` while sprinting. */
  shake: 0.18,
  sprintMul: 1.7,
  /** Squished under the foot within this many px (times her size) of her centre. */
  footR: 14,
  /** Knocked over within this many px (times her size). */
  knockR: 46,
  /** Cars hop and props fall within this many px (times her size). */
  carR: 40,
  /** Every this many steps a crack, not just a print. */
  crackEvery: 3,
  /** Buildings within this many px of her body get rattled, up to this high above the street (px). */
  rattleR: 18,
  rattleH: 40,
  /** Per step, the chance each window in reach bursts and each facade tile chips (one hp, never the last). */
  glass: 0.18,
  chip: 0.08,
};

/** Music (`systems/audio/Music.ts`, songs in `src/content/music/`). */
export const MusicTuning = {
  /** Master music volume (sound effects play at 0.55). */
  volume: 0.32,
  /** Songs are rendered at this rate (Hz; lower renders faster, the browser resamples on playback). */
  sampleRate: 32000,
  /** Giga's slow motion plays the Mega track at this speed (deeper too); gliding there over `rateGlide` s. */
  gigaRate: 0.6,
  rateGlide: 1.2,
  /** Jingles' volume (before the master). */
  jingle: 1,
  /** The loop under a jingle that plays over it. */
  underJingle: 0.25,
  /** Crossfade between tracks (s). */
  fade: 0.6,
  /** A layer fading in or out as the action changes (s). */
  layerFade: 1.5,
  /** Held down: during cutscenes; a mini-game's own track. */
  duckCut: 0.45,
  duckMini: 0.85,
  /** A moment's duck under a building collapse or a super: down to, back over (s). */
  dip: 0.45,
  dipTime: 0.8,
  /** The rampage builds: layer 1 from this much of the city wrecked or this wanted level, layer 2 likewise. */
  layerAt: { wrecked: [0.12, 0.45], wanted: [1, 3] },
};
