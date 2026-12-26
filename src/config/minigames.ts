/**
 * Every mini-game setting in one place. Times are seconds, distances world px
 * (the close-ups are zoomed, so 1 px here is `zoom` screen px).
 */

/** F is the only action button in every mini-game (see controls.ts `mini`). Where they are on each street: `config/levels.ts`. */

/** Subway Rush Hour: stomp the commuters as they run out of the stairs. */
export const SubwayTuning = {
  /** Close-up: zoom, camera centre this far above the street, dutch angle (radians), lens effect strength. */
  zoom: 2,
  focusLift: 32,
  tilt: -0.07,
  lens: 1,
  /** Phase lengths: title, "FINISH IT!" wind-up (+ windupTimeout before it fires by itself), payoff. */
  intro: 1.3,
  windup: 0.9,
  windupTimeout: 1.2,
  outro: 4.2,
  /** The winning slam: how high she leaps (px), seconds up, hanging up there, and coming down. */
  slamHeight: 90,
  slamRise: 0.32,
  slamHang: 0.22,
  slamDrop: 0.13,
  /** How long the "stomp them" hint stays up. */
  hintTime: 1.8,
  /**
   * The rhythm: number of commuters, first gap between them (shrinks ×accel to minGap), hit window
   * (shrinks to minWindow), share of the window that counts as PERFECT, misses allowed, how early the
   * prompt shows, how long a whiff locks the button.
   */
  track: { beats: 16, firstGap: 1.0, accel: 0.91, minGap: 0.44, window: 0.9, minWindow: 0.32, perfect: 0.45, lives: 2, lead: 0.3, whiffLock: 0.35 },
  /** During the close-up nobody else may stand within this many px of the entrance. */
  clearRadius: 130,
  /** Commuters run out from the stairs this far (px, ×size) before they're under a foot. */
  runOut: 12,
  /** Survivors run away at this speed (px/s); a miss lets `floodCount` out at floodSpeed..+floodSpread. */
  runAwaySpeed: 110,
  floodCount: 14,
  floodSpeed: 90,
  floodSpread: 70,
  /** Finale: kills = base + per PERFECT + per GOOD (fail: failKills); score bonus. */
  baseKills: 80,
  perfectKills: 20,
  goodKills: 10,
  failKills: 20,
  bonus: 3000,
  perfectBonus: 300,
  /** The cave-in runs this many steps out from the entrance, this far apart (px). */
  caveSteps: 9,
  caveSpacing: 22,
  /** Win: the camera pulls back after this long, then she poses this long. */
  pullBack: 0.9,
  poseTime: 1.8,
};

/** Sky High Bar: smash the patrons bolting across the rooftop with her fist. */
export const SkyBarTuning = {
  /** Only buildings this many floors or fewer get a bar. */
  maxFloors: 6,
  /** Stay this far (px) from subway entrances. */
  avoid: 90,
  /** Close-up: zoom, camera centre this far above the roof, dutch angle, lens. */
  zoom: 2,
  focusLift: 22,
  tilt: 0.06,
  lens: 1,
  /** Phase lengths: title, LAST CALL wind-up (F accepted after lastCallWait, fires by itself after +lastCallTimeout), payoff. */
  intro: 1.4,
  windup: 1.2,
  lastCallWait: 0.4,
  lastCallTimeout: 1.4,
  outro: 4.2,
  /** How long the "A/D aim, F smash" hint stays up. */
  hintTime: 2.2,
  /** Squish this many runners to win; this many escapes and it's over. */
  goal: 8,
  /** Patrons dive out of the door sideways: leap length (px), seconds in the air, apex height (px). Untouchable mid-leap. */
  leapDist: 15,
  /** leapTime: 0.42, */
  leapTime: 0.6,
  leapHeight: 14,
  maxEscapes: 3,
  /** Runners: seconds between them (shrinks ×accel to minGap), run speed (grows by speedStep to maxSpeed), ± random spread. */
  firstGap: 1.6,
  accel: 0.88,
  minGap: 0.5,
  speed: 28,
  speedStep: 3.5,
  maxSpeed: 72,
  speedSpread: 0.15,
  /** The fist: hover height above the roof, drop-in height, top speed (px/s), acceleration, how long it stays down. */
  hover: 30,
  dropIn: 60,
  fistSpeed: 160,
  fistAccel: 1100,
  downTime: 0.12,
  /** Smash area: the fist's width plus this much on each side (px). Extras/furniture get hit a bit wider still. */
  hitPad: 7,
  extraPad: 3,
  propPad: 8,
  /** Seconds the fist needs to come back up after a hit / after punching empty roof. */
  riseHit: 0.22,
  riseMiss: 0.6,
  /** Character fist art: forearm centre relative to the fist's top centre (px). */
  armOffset: [6, 3] as [number, number],
  /** LAST CALL: the fist rises this far and swells by this much. */
  lastCallRise: 26,
  lastCallSwell: 0.25,
  /** Finale: extra kills on top of the building collapse; score bonus. */
  baseKills: 40,
  bonus: 2500,
  /** After the finale the camera pulls back after (win / fail), then she poses this long. */
  pullBackWin: 1.9,
  pullBackFail: 1.1,
  poseTime: 1.8,
  /**
   * The set: a fake roof `stageCols` tiles wide (spans most of the close-up), a `gap` (px) on
   * each side to fall into, and two towers `towerCols` wide and `towerExtra` floors taller.
   */
  stageCols: 18,
  gap: 6,
  towerCols: 6,
  towerExtra: 8,
  /** Lamp posts carrying the party lights across the roof. */
  lightPosts: 6,
  /** Face portrait: its bottom edge sits this far below the roof line (behind the set), eyes just under the hovering fist. */
  faceDrop: 12,
  /** Furniture and people on the set roof are drawn at this scale (smaller = the giant looks bigger). */
  setScale: 0.7,
  /** Seconds the set takes to fade away while the camera pulls back. */
  strike: 0.7,
};

/** Lunch Break: the cutaway office tower (tongue whack-a-mole), see `minigames/LunchBreak.ts`. */
export const LunchTuning = {
  /** Seconds to wait after winning before she reaches in for the fistful. */
  winWait: 1,
  /** After a bite her chewing close-up (El Train mouth strip) chomps this many times, a flip every `chewMs` ms. */
  chews: 3,
  chewMs: 150,
  /** Only office buildings with at least this many floors (and still standing that high) qualify. */
  minFloors: 6,
  /** Stay this far (px) from subway entrances. */
  avoid: 70,
  /** Close-up: zoom, dutch angle, lens. The view is framed on the room grid. */
  zoom: 2,
  tilt: 0,
  lens: 1,
  /** The room grid: columns × floors (rooms are 24x16 px), starting this many floors up. */
  cols: 5,
  rows: 4,
  firstFloor: 1,
  /** Phase lengths: title, then the outro on the street after the last tiny. */
  intro: 1.2,
  hintTime: 2.4,
  /** Eat this many points' worth (a fat guy counts as fatPoints) within timeLimit seconds to win; misses don't end it. */
  goal: 8,
  timeLimit: 20,
  fatPoints: 2,
  fatChance: 0.2,
  /** Pop-ups speed up only when a tiny gets away: seconds between them (×accel per miss, down to minGap), seconds a tiny stays up (×showAccel per miss, down to minShow), how many may be up at once (grows to maxUp). */
  firstGap: 1.1,
  accel: 0.93,
  minGap: 0.42,
  firstShow: 1.7,
  showAccel: 0.95,
  minShow: 0.75,
  maxUp: 3,
  /** Every this many misses another tiny may be up at once. */
  upEvery: 4,
  /** Seconds to pop up / duck back down; how far up they jump (px). */
  popTime: 0.1,
  duckTime: 0.12,
  popRise: 5,
  /** The tongue: seconds to shoot out, seconds to pull back (with / without a tiny), lock after a miss. */
  shootTime: 0.07,
  retractHit: 0.16,
  retractMiss: 0.22,
  missLock: 0.35,
  /** Entering: the glass blows in this many s after the cut, spreading from the grid's middle (s per px). */
  smashAt: 0.25,
  smashWave: 0.006,
  /** Finale: bites of munching (s apart) before the gulp. */
  munchBites: 8,
  munchGap: 0.21,
  /** The face portrait in the lower left corner: inset from the view edge (px). */
  faceInset: 2,
  /** Finale (on the street): how many tinies she pulls out by the handful, extra kills for the tower, score bonus. */
  handful: 14,
  baseKills: 60,
  bonus: 3000,
  poseTime: 1.6,
  /** Seconds the set takes to fade while the camera pulls back. */
  strike: 0.35,
};

/** Parking garage: alternate A / D on the beat, pound the decks flat one by one. */
export const GarageTuning = {
  /** Her face sits behind the top deck, chin this far (px) below its edge (follows the deck down). */
  faceDrop: 2,
  /** The garage gets this many floors (clamped) and at least this many columns; stays this far (px) from subway entrances. */
  floors: [4, 6] as [number, number],
  minCols: 9,
  avoid: 60,
  /** It can still be played while at least this many floors stand. */
  minFloors: 3,
  /** The close-up is a set (like Sky High Bar's): a garage this many tiles wide in front of the real one. */
  stageCols: 22,
  /** Close-up: zoom, camera centre this far above the deck, dutch angle, lens. */
  zoom: 2,
  focusLift: 16,
  tilt: 0.04,
  lens: 0.8,
  /** Phase lengths (s): title + fists dropping in, the A+D slam prompt (fires by itself after slamTimeout), payoff. */
  intro: 1.4,
  slamTimeout: 2.2,
  outro: 4.2,
  hintTime: 2.4,
  /** Seconds on the clock; run out and the garage stays. */
  time: 20,
  /** Damage a deck takes before it pancakes; per press: right key on the beat (perfect / good), anything else. */
  floorHp: 6,
  perfectHit: 2,
  goodHit: 1,
  sloppyHit: 0.5,
  /** A sloppy press locks both fists this long (s), so mashing is slower than the beat. */
  sloppyLock: 0.28,
  /** Beat gap (s) on the top deck, ×accel per deck down to minGap; hit window ± this fraction of the gap; first `perfect` of it is PERFECT. */
  firstGap: 0.6,
  /** HUD pads: a pad flashes this long (s) either side of its tick; the ring stays this long past the tick before moving on. */
  tickFlash: 0.08,
  ringLinger: 0.04,
  accel: 0.9,
  minGap: 0.34,
  window: 0.45,
  minWindow: 0.15,
  perfect: 0.5,
  /** Seconds after a deck pancakes before the next one gets its cars and people (the beat never stops). */
  restock: 0.25,
  /** Fists: hover height above the deck, distance from the centre (fraction of the half-width), down time, rise time (s). */
  hover: 34,
  spread: 0.5,
  downTime: 0.07,
  riseTime: 0.16,
  /** Every slam: camera rock (radians), shake, the impact star's size; PERFECT multiplies them. */
  wobble: 0.035,
  shake: 0.3,
  smackScale: 1.4,
  perfectBoost: 1.6,
  /** The forearm behind a custom fist (same as Sky High Bar's). */
  armOffset: [6, 3] as [number, number],
  /** A slam squishes tinies / crunches cars this far (px) from the fist's centre. */
  reach: 16,
  /** Parked cars per deck (as many as fit), tinies running about per deck (more trickle out of the stairwell). */
  cars: [3, 4] as [number, number],
  tinies: [4, 6] as [number, number],
  trickle: 0.9,
  maxTinies: 8,
  tinySpeed: [14, 30] as [number, number],
  /** Finale: wrecks launched out of the implosion (via traffic), their speed range, extra kills, score bonus. */
  wrecks: 10,
  wreckVx: [70, 220] as [number, number],
  wreckVy: [-320, -180] as [number, number],
  baseKills: 40,
  bonus: 2500,
  poseTime: 1.6,
};

/** Apartment Squish: inside a tiny flat, a giant finger hunts the people hiding in the furniture. */
export const ApartmentTuning = {
  /** The flat is on the apartment building nearest each `LevelDef.apartments` x (restyled; floors clamped). */
  floors: [4, 7] as [number, number],
  minCols: 7,
  avoid: 60,
  /** Close-up: the room fills the view at this zoom; lens. */
  zoom: 1,
  lens: 0.25,
  /** Phase lengths (s): title + hand arriving, the payoff, the street pose after a win. */
  intro: 1.3,
  outro: 2.6,
  hintTime: 3.5,
  poseTime: 2.2,
  /** Seconds on the clock; squish `goal` tinies before it runs out. */
  time: 10,
  goal: 4,
  /** People in the flat: how many, and how many of them are out in the open at the start (they run to hide). */
  tinies: [5, 6] as [number, number],
  loose: 2,
  /** Furniture pieces (`cacti` of them hide a cactus); each takes `hp` pokes (big pieces twice). */
  pieces: [6, 7] as [number, number],
  bigHp: 2,
  cacti: 2,
  /** Aim speed (px/s); a poke: out, held, back (s); squish radius (px) around the fingertip. */
  aimSpeed: 170,
  pokeOut: 0.08,
  pokeHold: 0.07,
  pokeBack: 0.14,
  hitR: 10,
  /** A piece with someone inside wiggles every this-many seconds (random in range), for this long. */
  wiggleEvery: [1.1, 2.4] as [number, number],
  wiggleTime: 0.4,
  /** Flushed-out tinies run (px/s) to the nearest other intact piece; with none left they run for the door. */
  runSpeed: [95, 130] as [number, number],
  /** The cactus: stun (s, the finger can't poke) and HP damage. */
  stun: 1.1,
  ouch: 8,
  /** Gore fountain when a piece is wrecked with someone inside: spurt time (ms), her laugh (face shake, s). */
  fountain: 1400,
  laugh: 0.9,
  /** The hand: how far it leans toward the aim at rest, its size on a poke, the finger's extra push (px). */
  lean: 0.35,
  pokeScale: 1.2,
  fingerPush: 4,
  /** Win bonus score; people inside when it's wrecked count as killed. */
  bonus: 600,
  /** Tinies in the flat are drawn this many times bigger than on the street. */
  scale: 2,
};

export const ElTrainTuning = {
  /** Seconds blood stays on her face in the finale (splats and bloody lips), then it fades. */
  faceStainLife: 0.5,
  /** The station on the street: track deck height above the street, train length (px). */
  deckY: 100,
  trainW: 150,
  /** Close-up: the set fills the view at this zoom; lens. */
  zoom: 1,
  lens: 0.2,
  /** Seconds: her reach for the train before the cut, the car rolling in / out, the payoff after a win. */
  reach: 0.6,
  roll: 0.9,
  outro: 3.2,
  /** The win's street payoff (cars implode, buildings fall, the wreck dropped on a crowd) runs this long. */
  outroWin: 6.8,
  hintTime: 4,
  /** Seconds on the clock for the whole ride (both cars and the finale). */
  time: 60,
  /** Tinies in each side car, and in the finale car. */
  riders: [55, 65] as [number, number],
  finale: [20, 24] as [number, number],
  /** Where they stand: share behind the finger's path (back wall), in it, in front of it (front wall); share on others' shoulders. */
  lanes: [0.35, 0.4, 0.25] as [number, number, number],
  stacked: 0.2,
  /** A car is done once the finger is all the way in and this share of its riders is squished (the rest pop). */
  clearShare: 0.8,
  /** The finger (A in, D out): speeds (px/s); it slows by 1 + resist × load (each rider shoved ahead = 1, each one rubbed along = rubLoad). */
  speed: 75,
  outSpeed: 110,
  resist: 0.04,
  rubLoad: 0.5,
  /** The car tilts with the finger: rad per px/s of finger speed (in = counterclockwise), spring stiffness, damping. */
  tiltPerSpeed: 0.0015,
  tiltStiff: 40,
  tiltDamp: 7,
  /** Riders slide down the tilted floor this fast (px/s per rad); a rider dropping off someone's shoulders falls at this gravity. */
  slide: 120,
  gravity: 520,
  /** Riders shoved by the tip: spacing (px, they overlap), the tightest they squeeze to, chance per second one slips aside (to a wall). */
  space: 3,
  squeezed: 2,
  slip: 1.6,
  /** Riders the finger slides past are dragged along with it (share of its move, in / out). */
  drag: 0.6,
  dragOut: 0.25,
  /** A rider the finger has moved this far (px, shoved or dragged, in or out) pops. */
  popAfter: 14,
  /** Rider HP; damage per px rubbed (relative to the finger), per second squeezed (× how squashed), falling off along the pile by `falloff` per rider. */
  hp: 10,
  rub: 0.16,
  /** Holding A with riders pinned at the far wall grinds them as if rubbing this many px per second. */
  grind: 40,
  crush: 9,
  falloff: 0.55,
  /** Fittings breaking as the finger passes: glass shards per window, metal bits per pole / seat; the blast when a car is done (per fitting). */
  shards: 18,
  scrap: 14,
  blast: 10,
  /** Between cars she crunches the car up: slices of its art, squeezes, seconds between them, how narrow it ends up. Then (after the second car) a cut across black: fade in, hold, fade out (s). */
  slices: 8,
  crunches: 3,
  /** The lick's tongue hangs this much lower (px) on the finger. */
  lickDrop: 6,
  crunchGap: 0.22,
  crunchTo: 0.45,
  blackIn: 0.45,
  blackHold: 0.35,
  blackOut: 0.5,
  /** Her commentary: at least this many seconds between lines, chance per pop of a line. Pops less than `streakGap` s apart build a streak; shouts at these streak counts. */
  lineGap: 2.6,
  /** Her commentary bubble's tail: the framed face's upper right on the HUD (view px). */
  portraitMouth: { x: 74, y: 155 },
  /** The finger gets a little / very bloody once it has been this far into a car (share of its length). */
  bloodAt: [1 / 3, 2 / 3] as const,
  /** Seconds between two comic scream bursts (squishes in between just get a word). */
  screamGap: 0.35,
  /** The whole set (cars, finale, backdrop) sits this many px above the street, out of its noise. */
  lift: 100,
  /** The tower standing just past the track's right end (the train drives off behind it): cols, floors. */
  tower: { cols: 12, floors: 11, gap: 18 },
  /** A squished rider's gore fountain leans this way (-1 left .. 1 right; up is always up). */
  fountainDir: 0.9,
  lineChance: 0.06,
  streakGap: 0.5,
  streakTiers: [4, 8, 14] as number[],
  streakWords: ['PULP!', 'MASH!', 'JAM!'] as string[],
  /** A burst: gore fountain length (ms). */
  fountain: 900,
  /** Blood pool on the floor: flow rate (per step), the most a column holds (px), per landed drop, per burst. */
  flow: 0.22,
  poolMax: 7,
  drop: 0.35,
  burstPool: 6,
  /** Finale (inside the last car): grip each rider starts with (by layer: the near ones hold on hardest), grip lost per second at full shake, a jolt (px/s per WASD press), the view's spring. */
  grip: { near: 2, mid: 1.4, far: 1 } as Record<'near' | 'mid' | 'far', number>,
  gripLoss: 1,
  jolt: 120,
  shakeStiff: 60,
  shakeDamp: 6,
  /** A rider who lets go takes this long (s, near ones a bit longer) to tumble into her mouth; the chomp frame shows this long. */
  fallTime: 0.65,
  chompTime: 0.22,
  /** How tall (px) a rider is by the time they reach her mouth. */
  biteSize: 14,
  /** Blood stains left round her mouth per chomp. */
  lipStains: 14,
  /** Each rider swallowed heals this much. */
  gulpHeal: 4,
  /** Win, on the street: seconds between the cars imploding, gore fountains per car, how far either side buildings come down, how many gawkers gather below, how wide the dropped wreck squishes. */
  implodeGap: 0.55,
  implodeFountains: 3,
  collapseReach: 160,
  gawkers: 14,
  dropReach: 50,
  /** Win: riders squeezed out of the rest of the train (kills), bonus score. */
  trainKills: 30,
  bonus: 2000,
  /** The bloody finger drips: drips per second at the two blood stages, and how far back from the tip (hand px, unscaled). */
  drip: [18, 48] as [number, number],
  dripLength: 40,
  /** Pulling the finger back sets the riders running back and forth (car px/s) for this long (s); chance per second to turn. */
  runSpeed: 24,
  runFor: 1.6,
  runTurn: 1.5,
  /** Scraps of clothes that stick to the finger: per pop, and at most. */
  scraps: 2,
  maxScraps: 30,
  /** Share of the bits on the finger that are gore (skull, eye, bone) instead of cloth. */
  goreScraps: 0.2,
  /** The finale: a face portrait (no mouth sheet) is lifted so its mouth is at most this far below the face's top (2x px; a mouth sheet's is about 94). */
  povMouthY: 94,
  /** Easter egg: E with a bloody finger and she licks it clean (seconds for the lick, there and back). */
  lickTime: 1.8,
};

/**
 * Stadium Snack (prototype, step 1: the stomach alone; started at `LevelDef.snack` in the test level).
 * Lengths in the stomach PNG's pixels (drawn 2x), times in seconds.
 */
export const StomachTuning = {
  /** The stands' front frame (rim and seats, the fans on them) sits this many px higher than the back (sky). */
  standsLift: 10,
  /** The stands' floodlights: yellow glows (the police lights' `sirenGlow`, this scale) on the lamp heads (px in the
   * `stands` frame), flickering by up to `flicker` of `alpha`. */
  lights: { at: [[10, 16], [178, 16]] as [number, number][], scale: 0.9, alpha: 1, flicker: 0.15 },
  /** Dark smoke rising from behind the broken rim, behind her face: where (px in the frame), a puff every `every` s. */
  smoke: [
    { x: 40, y: 90, every: 0.05, wind: -2, rise: 16 },
    { x: 152, y: 88, every: 0.06, wind: 2, rise: 14 },
  ],
  /** A round (s): digest `goal` fans before it's out; `escapeMax` getting away loses it (a live one high and dry above the
   * acid for `escapeAfter` s climbs back up the gullet). */
  time: 60,
  goal: 400,
  escapeAfter: 5,
  escapeMax: 25,
  /** Swallowed handfuls drop in `dropRate` a second. */
  dropRate: 18,
  /** Most tinies in the stomach at once (alive, dead and queued). */
  max: 200,
  /** Their entry speed (px/s) along the gullet line, scattered by `entryScatter` (share) and `entryAngle` (rad), from
   * anywhere across the gullet's mouth (`entryWidth`, px); they come in clumps of up to `clump`. */
  entrySpeed: 40,
  entryScatter: 0.5,
  entryAngle: 0.7,
  entryWidth: 4,
  clump: 3,
  /** Tumbling on the way down: turns a second (90° steps), until they hit the acid or the pile. */
  tumble: 6,
  /** Body radius (px) and gravity (px/s²); bodies may overlap by `overlap` of their size (a denser heap). */
  radius: 1.5,
  overlap: 0.25,
  gravity: 120,
  /** Acid: one press of F adds this much area (px²); it starts `acidStart` above `STOMACH.acidMin` and can drain away completely, never rising above `acidTop` (y). */
  acidPerMash: 189,
  /** The reflux meter: each acid press adds `refluxPerMash` (full at 1), it ebbs `refluxDecay` a second; full, no acid
   * for `refluxLock` s, then it's empty again. */
  refluxPerMash: 0.1,
  refluxDecay: 0.12,
  refluxLock: 3,
  acidTop: 30,
  acidStart: 400,
  /** Drain (px²/s): a little always, plus this much per morsel in the stomach (live or digested tinies, skulls, bones and bits). */
  drainBase: 72,
  drainPer: 9.6,
  /** Seconds in the acid until a tiny is digested (dead); dissolving only counts while touching the acid. */
  dissolve: 4,
  /** Dead ones lie on the pile this long, then pop into a skull, bones and bits that sink to the bottom and pile up
   * (radius `boneRadius`, sinking at `boneSink` of gravity), fading after `boneLife` s; at most `boneMax` at once. */
  boneTime: 3,
  boneRadius: 1,
  boneSink: 0.8,
  boneLife: 14,
  boneMax: 140,
  /** Gore down the gullet: a blood jet with every `goreEvery` tinies (drops, speed px/s), and gibs (sinking bits) now and then. */
  goreEvery: 1,
  goreDrops: 26,
  gorePower: 130,
  gibChance: 0.35,
  /** The set is shot this far above the street (px), clear of the street's particles. */
  setLift: 600,
  /** As level 4's finale: seconds after her closing line before the cut back to the street. */
  finaleCut: 0.6,
  /** As the finale, her line at the end (`[id.snackWon]` / `[id.snackLost]`, framed face) stays up this long first. */
  finaleLine: 2.6,
  /** Buoyancy: live ones float (lift per px under the surface, capped), dead ones sink at `sink` of gravity; `drag` in the acid (per s). */
  lift: 60,
  liftMax: 2.2,
  sink: 0.35,
  drag: 3.5,
  /** Live ones wriggle (px/s², random each step): the heap slumps instead of standing. */
  wriggle: 140,
  /** Each body in the acid raises it by this share of its own area (displacement). */
  displace: 0.7,
  /** Solver passes a frame and the speed cap (px/s). */
  passes: 3,
  maxSpeed: 90,
  /** The stomach's sway from her movement: amplitude (2x view px) and period (s), the bob is twice as fast. */
  swayX: 3,
  swayY: 2,
  swayPeriod: 1.6,
  /** How hard the sway's acceleration pushes the acid and the bodies (1 = physical). */
  inertia: 0.7,
  /** The acid surface: tilt spring (stiffness, damping), ripples (wave speed, damping) and a splash's dip (px). */
  tiltK: 30,
  tiltDamp: 2.2,
  waveK: 900,
  waveDamp: 2.5,
  splash: 1.2,

  // ---- the stadium (left half, `SnackStands`)
  /** Fans in the stands; `clustered` of them in `blobs` dense patches (radius px), the rest loose. */
  fans: 600,
  blobs: 7,
  blobR: [10, 20] as [number, number],
  clustered: 0.7,
  /** Fans walk to their spot at `fanSpeed` (px/s) and run from the hand within `fleeR` at up to `fanFlee`; patches drift
   * (`blobDrift`) and slide away from the hand (`blobFlee`); loose fans join a patch at `rejoin` a second. */
  fanSpeed: 14,
  fanFlee: 34,
  fleeR: 30,
  blobDrift: 8,
  blobFlee: 14,
  rejoin: 0.12,
  /** Her hand: speed (px/s), how high it hovers over its shadow, the grab radius (px, half as tall) and most per grab. */
  handSpeed: 120,
  hover: 22,
  grabR: 16,
  /** The open hand is drawn this many px higher than the fist (it hovers over the crowd). */
  openLift: 5,
  grabMax: 40,
  /** The grab's beats (s): down, up to her mouth, back; then a short cooldown. */
  dipTime: 0.12,
  carryTime: 0.35,
  backTime: 0.3,
  grabCool: 0.2,
  /** Bitten handfuls reach the stomach this long after the bite (s); the chewing face flips every `chewMs`, `chews` times. */
  swallowDelay: 1.6,
  chewMs: 110,
  chews: 3,
};
