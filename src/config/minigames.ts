/**
 * Every mini-game setting in one place. Times are seconds, distances world px
 * (the close-ups are zoomed, so 1 px here is `zoom` screen px).
 */

/** F is the only action button in every mini-game (see controls.ts `mini`). */

/** Subway Rush Hour: stomp the commuters as they run out of the stairs. */
export const SubwayTuning = {
  /** Where the entrances are on the street (world x). */
  entrances: [560, 1660, 2820],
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
  /** Bars go on the buildings nearest these x positions (low enough for her to reach). */
  targets: [1100, 2250, 3250],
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
