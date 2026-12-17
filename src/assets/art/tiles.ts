import { Palette as P } from '../../config/palette';
import { seeded, type Pen } from '../Pen';

/** The suburb's houses: one painter, four colours of siding (each its own style). */
export const HOUSE_STYLES = ['houseBlue', 'housePeach', 'houseMint', 'housePink'] as const;
/** Civic (the government quarter) and factory styles: user-supplied tiles only, the code painters treat them like concrete. */
export const CIVIC_STYLES = ['civicSand', 'civicGranite', 'civicTownHall'] as const;
export const FACTORY_STYLES = ['factoryBrick', 'factoryTin', 'factoryConcrete'] as const;
export const BUILDING_STYLES = ['brick', 'concrete', 'office', 'lab', 'corp', ...HOUSE_STYLES, 'shop', 'apartment', 'garage', ...CIVIC_STYLES, ...FACTORY_STYLES] as const;
/** The original styles, in their sheet order; styles added later are appended after the stains. */
const FIRST_STYLES = ['brick', 'concrete', 'office'] as const;
const LATER_STYLES = ['lab', 'corp', ...HOUSE_STYLES, 'shop', 'apartment', 'garage', ...CIVIC_STYLES, ...FACTORY_STYLES] as const;
export type BuildingStyle = (typeof BUILDING_STYLES)[number];
export const isHouse = (s: BuildingStyle) => s.startsWith('house');

export const TILE_TYPES = ['wall', 'window', 'windowLit', 'door', 'roof'] as const;
/**
 * Tiles only some styles have (their frames follow the style's regular ones). Houses: the
 * pitched roof (shingles, sloped eaves at each end, a chimney). Shops: the awning and display windows.
 */
export const EXTRA_TILE_TYPES = ['shingle', 'eaveL', 'eaveR', 'chimney', 'awning', 'display'] as const;
export type TileType = (typeof TILE_TYPES)[number] | (typeof EXTRA_TILE_TYPES)[number];
const STYLE_EXTRAS: Partial<Record<BuildingStyle, readonly TileType[]>> = {
  ...Object.fromEntries(HOUSE_STYLES.map((s) => [s, ['shingle', 'eaveL', 'eaveR', 'chimney'] as const])),
  shop: ['awning', 'display'],
};
const ROOF_TYPES: readonly TileType[] = ['shingle', 'eaveL', 'eaveR', 'chimney'];

/** Number of visible damage states per tile (0 = intact, 2 = crumbling). */
export const TILE_DAMAGE_STATES = 3;

/** Frame name for a tile. */
export const tileFrame = (style: BuildingStyle, type: TileType, state: number) => `${style}_${type}_${state}`;

/** Interior (room) tiles shown behind the facade: upper and lower half of a storey. */
export const INTERIOR_UPPER_VARIANTS = 3;
export const INTERIOR_LOWER_VARIANTS = 4;
export const interiorFrame = (style: BuildingStyle, row: number, variant: number) =>
  `${style}_int${row === 0 ? 'Up' : 'Low'}_${variant}`;

/** Blood stains stuck to the facade (drawn white, tinted at runtime). */
export const STAIN_FRAMES = ['stain0', 'stain1', 'stain2', 'stain3'] as const;

// NOTE: append new frames at the END so existing frame indexes stay stable for real art.
const facadeFrames = (s: BuildingStyle) => [...TILE_TYPES, ...(STYLE_EXTRAS[s] ?? [])].flatMap((t) => [0, 1, 2].map((d) => tileFrame(s, t, d)));
const interiorFrames = (s: BuildingStyle) => [
  ...Array.from({ length: INTERIOR_UPPER_VARIANTS }, (_, k) => interiorFrame(s, 0, k)),
  ...Array.from({ length: INTERIOR_LOWER_VARIANTS }, (_, k) => interiorFrame(s, 1, k)),
];
export const TILE_FRAMES: string[] = [
  ...FIRST_STYLES.flatMap(facadeFrames),
  ...FIRST_STYLES.flatMap(interiorFrames),
  ...STAIN_FRAMES,
  ...LATER_STYLES.flatMap((s) => [...facadeFrames(s), ...interiorFrames(s)]),
];

const INTERIOR_COLORS: Record<BuildingStyle, { wall: number; stripe: number; floor: number }> = {
  brick: { wall: P.purple, stripe: P.dusk, floor: P.skinDark },
  concrete: { wall: P.concreteDark, stripe: P.steel, floor: P.brickDark },
  office: { wall: P.slate, stripe: P.night, floor: P.steel },
  lab: { wall: P.silver, stripe: P.white, floor: P.gray },
  corp: { wall: P.slate, stripe: P.navy, floor: P.steel },
  houseBlue: { wall: P.sand, stripe: P.white, floor: P.skinDark },
  housePeach: { wall: P.skinLight, stripe: P.sand, floor: P.skinDark },
  houseMint: { wall: P.white, stripe: P.sand, floor: P.skinMid },
  housePink: { wall: P.sand, stripe: P.skinLight, floor: P.skinDark },
  shop: { wall: P.white, stripe: P.silver, floor: P.concrete },
  apartment: { wall: P.skinLight, stripe: P.sand, floor: P.skinMid },
  garage: { wall: P.concreteDark, stripe: P.steel, floor: P.gray },
  civicSand: { wall: P.sand, stripe: P.white, floor: P.skinDark },
  civicGranite: { wall: P.white, stripe: P.silver, floor: P.brickDark },
  civicTownHall: { wall: P.peach, stripe: P.sand, floor: P.skinDark },
  factoryBrick: { wall: P.night, stripe: P.slate, floor: P.slate },
  factoryTin: { wall: P.slate, stripe: P.steel, floor: P.night },
  factoryConcrete: { wall: P.concreteDark, stripe: P.concrete, floor: P.night },
};

/** Science lab rooms: tanks of green goo, beakers, consoles, hazard signs. */
function drawLabInterior(pen: Pen, upper: boolean, v: number) {
  const c = INTERIOR_COLORS.lab;
  pen.rect(0, 0, 8, 8, c.wall);
  pen.vline(0, 0, 8, c.stripe);
  if (upper) {
    pen.hline(0, 0, 8, P.ink).hline(0, 1, 8, P.gray); // ceiling + pipe
    if (v === 0) pen.rect(2, 3, 4, 4, P.yellow).px(3, 4, P.ink).px(4, 4, P.ink).px(3, 5, P.ink).px(4, 6, P.ink).px(2, 6, P.ink).px(5, 6, P.ink); // hazard sign
    if (v === 1) pen.hline(1, 5, 6, P.steel).px(1, 4, P.monsterLight).px(3, 3, P.monster).px(3, 4, P.monsterLight).px(5, 4, P.glassLight).px(6, 4, P.pink); // vial shelf
    if (v === 2) pen.vline(5, 1, 6, P.gray).rect(4, 3, 3, 2, P.monsterLight).px(5, 3, P.white); // dripping pipe, green glow
  } else {
    pen.rect(0, 6, 8, 2, c.floor).hline(0, 6, 8, P.ink);
    if (v === 0) pen.rect(2, 0, 4, 6, P.glassLight).rect(3, 1, 2, 5, P.monsterLight).px(3, 2, P.white).hline(2, 0, 4, P.steel); // goo tank
    if (v === 1) pen.hline(1, 3, 6, P.steel).vline(1, 4, 2, P.steel).vline(6, 4, 2, P.steel).px(2, 2, P.monsterLight).px(4, 1, P.glassLight).px(4, 2, P.pink).px(5, 2, P.monsterLight); // bench + beakers
    if (v === 2) pen.rect(1, 1, 5, 5, P.steel).rect(2, 2, 3, 2, P.monsterDark).px(2, 2, P.monsterLight).px(4, 3, P.monsterLight).px(5, 5, P.bloodLight); // console
    if (v === 3) pen.rect(2, 2, 4, 4, P.yellow).hline(2, 3, 4, P.ink).px(4, 4, P.monster).px(3, 1, P.monsterLight); // a radioactive barrel
  }
}

/** Parking decks: bare concrete, pillars, the odd car, ramp stripes, exit signs. */
function drawGarageInterior(pen: Pen, upper: boolean, v: number) {
  const c = INTERIOR_COLORS.garage;
  pen.rect(0, 0, 8, 8, c.wall);
  if (upper) {
    pen.hline(0, 0, 8, P.ink).hline(0, 1, 8, P.slate); // slab above
    if (v === 0) pen.rect(2, 1, 3, 7, c.stripe).vline(2, 1, 7, P.gray); // pillar
    if (v === 1) pen.rect(1, 3, 5, 2, P.monster).px(2, 4, P.white).px(3, 4, P.white); // EXIT sign
    if (v === 2) pen.vline(6, 1, 3, P.ink).px(5, 4, P.yellow).px(6, 4, P.white).px(7, 4, P.yellow); // strip light
  } else {
    pen.rect(0, 6, 8, 2, c.floor).hline(0, 6, 8, P.ink);
    if (v === 0) pen.rect(0, 2, 8, 3, P.bloodLight).rect(1, 0, 5, 2, P.glassDark).rect(1, 5, 2, 1, P.ink).rect(5, 5, 2, 1, P.ink); // a parked car
    if (v === 1) pen.rect(0, 2, 8, 3, P.glassLight).rect(2, 0, 5, 2, P.glassDark).rect(1, 5, 2, 1, P.ink).rect(5, 5, 2, 1, P.ink); // another
    if (v === 2) pen.line(0, 5, 7, 1, P.yellow).line(0, 6, 7, 2, P.slate); // the ramp
    if (v === 3) pen.rect(3, 0, 2, 6, c.stripe).hline(0, 7, 8, P.yellow); // pillar + bay line
  }
}

function drawInterior(pen: Pen, style: BuildingStyle, upper: boolean, v: number) {
  if (style === 'lab') return drawLabInterior(pen, upper, v);
  if (style === 'garage') return drawGarageInterior(pen, upper, v);
  const c = INTERIOR_COLORS[style];
  pen.rect(0, 0, 8, 8, c.wall);
  for (let x = 1; x < 8; x += 3) pen.vline(x, 0, 8, c.stripe);
  if (upper) {
    pen.hline(0, 0, 8, P.ink); // ceiling
    if (v === 0) pen.rect(2, 2, 4, 3, P.sand).rect(3, 3, 2, 1, P.glass); // framed picture
    if (v === 1) pen.vline(4, 1, 3, P.ink).rect(3, 4, 3, 1, P.yellow).px(4, 5, P.white); // hanging lamp
    if (v === 2) pen.hline(1, 5, 6, P.skinDark).px(2, 4, P.bloodLight).px(4, 4, P.glass).px(5, 3, P.monsterLight); // shelf
  } else {
    pen.rect(0, 6, 8, 2, c.floor).hline(0, 6, 8, P.ink);
    if (v === 0) pen.rect(1, 3, 6, 3, P.bloodLight).hline(1, 3, 6, P.peach).px(1, 2, P.bloodLight).px(6, 2, P.bloodLight); // couch
    if (v === 1) pen.hline(1, 3, 6, P.skinMid).vline(2, 4, 2, P.skinDark).vline(5, 4, 2, P.skinDark).px(4, 2, P.white); // table + mug
    if (v === 2) pen.rect(3, 4, 2, 2, P.orange).ellipse(4, 2, 2, 1.6, P.monster).px(3, 1, P.monsterLight); // plant
    if (v === 3) pen.rect(1, 1, 5, 4, P.ink).rect(2, 2, 3, 2, P.glassLight).vline(3, 5, 1, P.ink); // tv
  }
}

function drawStain(pen: Pen, frame: string) {
  const W = P.white;
  switch (frame) {
    case 'stain0': pen.rect(3, 3, 2, 2, W).px(2, 3, W).px(5, 4, W).px(4, 2, W).px(1, 2, W).px(6, 5, W); break;
    case 'stain1': pen.rect(2, 2, 3, 2, W).vline(3, 4, 3, W).vline(2, 4, 1, W).px(5, 1, W).px(1, 4, W); break;
    case 'stain2': pen.rect(2, 2, 4, 3, W).px(1, 3, W).px(6, 2, W).px(3, 1, W).vline(4, 5, 2, W).px(0, 1, W).px(7, 5, W); break;
    default: pen.px(3, 3, W).px(4, 4, W).px(2, 5, W); break;
  }
}

const STYLE_COLORS: Record<BuildingStyle, { base: number; dark: number; light: number; trim: number }> = {
  brick: { base: P.brick, dark: P.brickDark, light: P.brickLight, trim: P.sand },
  concrete: { base: P.concrete, dark: P.concreteDark, light: P.silver, trim: P.white },
  office: { base: P.steel, dark: P.slate, light: P.gray, trim: P.silver },
  lab: { base: P.white, dark: P.silver, light: P.white, trim: P.monster },
  corp: { base: P.white, dark: P.silver, light: P.white, trim: P.glassLight },
  houseBlue: { base: P.glassLight, dark: P.glass, light: P.white, trim: P.white },
  housePeach: { base: P.peach, dark: P.brickLight, light: P.sand, trim: P.white },
  houseMint: { base: P.monsterLight, dark: P.monster, light: P.white, trim: P.white },
  housePink: { base: P.pink, dark: P.dusk, light: P.white, trim: P.white },
  shop: { base: P.white, dark: P.silver, light: P.white, trim: P.bloodLight },
  apartment: { base: P.sand, dark: P.concrete, light: P.white, trim: P.brickLight },
  garage: { base: P.concrete, dark: P.concreteDark, light: P.silver, trim: P.yellow },
  civicSand: { base: P.sand, dark: P.concrete, light: P.white, trim: P.white },
  civicGranite: { base: P.silver, dark: P.gray, light: P.white, trim: P.white },
  civicTownHall: { base: P.brick, dark: P.brickDark, light: P.brickLight, trim: P.white },
  factoryBrick: { base: P.brick, dark: P.brickDark, light: P.brickLight, trim: P.steel },
  factoryTin: { base: P.steel, dark: P.slate, light: P.gray, trim: P.silver },
  factoryConcrete: { base: P.concrete, dark: P.concreteDark, light: P.silver, trim: P.yellow },
};

/** House roofs: shingle colour (base, shadow lines, ridge highlight). */
const ROOF_COLORS: Partial<Record<BuildingStyle, [number, number, number]>> = {
  houseBlue: [P.slate, P.night, P.steel],
  housePeach: [P.brick, P.brickDark, P.brickLight],
  houseMint: [P.steel, P.slate, P.gray],
  housePink: [P.brickDark, P.ink, P.brick],
};

/** Debris tint per style: the colour of chunks that fly off. */
export const STYLE_DEBRIS: Record<BuildingStyle, number[]> = {
  brick: [P.brick, P.brickDark, P.brickLight],
  concrete: [P.concrete, P.concreteDark, P.silver],
  office: [P.steel, P.slate, P.gray],
  lab: [P.white, P.silver, P.gray],
  corp: [P.white, P.silver, P.glassLight],
  houseBlue: [P.glassLight, P.glass, P.slate],
  housePeach: [P.peach, P.brickLight, P.brick],
  houseMint: [P.monsterLight, P.monster, P.steel],
  housePink: [P.pink, P.dusk, P.brickDark],
  shop: [P.white, P.silver, P.bloodLight],
  apartment: [P.sand, P.concrete, P.white],
  garage: [P.concrete, P.concreteDark, P.gray],
  civicSand: [P.sand, P.concrete, P.white],
  civicGranite: [P.silver, P.gray, P.white],
  civicTownHall: [P.brick, P.brickDark, P.white],
  factoryBrick: [P.brick, P.brickDark, P.brickLight],
  factoryTin: [P.steel, P.slate, P.gray],
  factoryConcrete: [P.concrete, P.concreteDark, P.silver],
};

function wallTexture(pen: Pen, style: BuildingStyle) {
  const c = STYLE_COLORS[style];
  pen.rect(0, 0, 8, 8, c.base);
  if (style === 'brick') {
    for (let y = 1; y < 8; y += 2) pen.hline(0, y, 8, c.dark);
    for (let y = 0; y < 8; y += 2) {
      const off = (y / 2) % 2 === 0 ? 1 : 5;
      pen.px(off, y, c.dark);
      pen.px((off + 4) % 8, y, c.light);
    }
  } else if (style === 'concrete') {
    pen.hline(0, 7, 8, c.dark).vline(7, 0, 8, c.dark).px(2, 3, c.light).px(5, 5, c.dark);
  } else if (style === 'corp') {
    // white-and-silver cladding with a pale blue seam
    pen.hline(0, 7, 8, c.dark).vline(7, 0, 8, c.dark).vline(0, 0, 8, P.glassLight).px(3, 2, P.silver);
  } else if (isHouse(style)) {
    // clapboard siding: boards with a shadow under each, a highlight on top
    for (const y of [0, 3, 6]) pen.hline(0, y, 8, c.light);
    for (const y of [2, 5]) pen.hline(0, y, 8, c.dark);
  } else if (style === 'shop') {
    // painted storefront: white with a pilaster on the left
    pen.vline(0, 0, 8, c.dark).px(1, 0, c.dark).hline(0, 7, 8, c.dark);
  } else if (style === 'apartment') {
    // rendered walls with a band at every floor
    pen.hline(0, 7, 8, c.dark).hline(0, 6, 8, c.trim).px(2, 2, c.light).px(6, 4, c.dark);
  } else if (style === 'garage') {
    // the deck's concrete edge: a heavy band with stains running down
    pen.hline(0, 0, 8, c.light).hline(0, 7, 8, c.dark).px(2, 3, c.dark).vline(5, 2, 3, c.dark).px(6, 5, c.dark);
  } else if (style === 'lab') {
    // clean white cladding panels with a green safety stripe
    pen.hline(0, 7, 8, c.dark).vline(7, 0, 7, c.dark).hline(0, 3, 8, P.monster).px(2, 1, P.silver);
  } else {
    pen.vline(0, 0, 8, c.light).vline(7, 0, 8, c.dark).hline(0, 7, 8, c.dark);
  }
}

function windowPane(pen: Pen, style: BuildingStyle, lit: boolean) {
  const c = STYLE_COLORS[style];
  if (style === 'lab') {
    // round-cornered porthole windows; the lit ones glow radioactive green
    pen.rect(1, 1, 6, 5, P.gray).rect(2, 1, 4, 5, lit ? P.monsterLight : P.glassDark).rect(1, 2, 6, 3, lit ? P.monsterLight : P.glassDark);
    pen.px(2, 2, lit ? P.white : P.glassLight).px(3, 2, lit ? P.monsterLight : P.glass);
    if (lit) pen.px(5, 4, P.monster).px(4, 4, P.monster);
    pen.hline(1, 6, 6, c.dark);
    return;
  }
  if (style === 'corp') {
    // a curtain wall of pale blue glass in silver frames; lit floors glow white
    pen.rect(1, 0, 6, 7, lit ? P.glassLight : P.glass).hline(1, 0, 6, P.silver).vline(4, 0, 7, P.silver);
    pen.px(2, 1, P.white).px(2, 2, lit ? P.white : P.glassLight).px(5, 3, lit ? P.white : P.glassLight).px(3, 5, lit ? P.glass : P.glassDark);
    return;
  }
  if (style === 'garage') {
    // an open bay: the dark deck behind; 'lit' bays have a car parked in them
    pen.rect(0, 0, 8, 8, P.night).hline(0, 0, 8, P.ink).hline(0, 7, 8, P.slate);
    if (lit) pen.rect(0, 3, 8, 3, P.brick).rect(1, 1, 5, 2, P.glassDark).px(2, 1, P.glass).px(0, 3, P.bloodLight).rect(1, 6, 2, 1, P.ink).rect(5, 6, 2, 1, P.ink).px(7, 4, P.yellow);
    else pen.px(3, 6, P.yellow).px(4, 6, P.yellow);
    return;
  }
  if (style === 'office') {
    pen.rect(1, 0, 6, 7, lit ? P.yellow : P.glassDark);
    pen.rect(1, 0, 6, 1, c.light);
    pen.px(2, 1, lit ? P.white : P.glass).px(3, 2, lit ? P.white : P.glassLight);
    return;
  }
  pen.rect(1, 1, 6, 5, c.trim);
  pen.rect(2, 2, 4, 3, lit ? P.yellow : P.glassDark);
  pen.px(2, 2, lit ? P.white : P.glassLight).px(3, 2, lit ? P.yellow : P.glass);
  pen.hline(1, 6, 6, c.dark); // sill shadow
  if (isHouse(style)) pen.vline(0, 1, 5, c.dark).vline(7, 1, 5, c.dark); // shutters
  if (style === 'apartment') {
    // a little balcony: railing across the bottom
    pen.hline(0, 5, 8, P.steel).hline(0, 7, 8, P.steel);
    for (let x = 0; x < 8; x += 2) pen.px(x, 6, P.steel);
  }
}

/** The roof's slope at each end: cut away the outside, ink along the edge. */
function cutSlope(pen: Pen, type: TileType) {
  if (type !== 'eaveL' && type !== 'eaveR') return;
  const cut = (x: number, y: number) => pen.ctx.clearRect(pen.ox + x, pen.oy + y, 1, 1);
  for (let y = 0; y < 8; y++) {
    if (type === 'eaveL') {
      for (let x = 0; x < 7 - y; x++) cut(x, y);
      pen.px(7 - y, y, P.ink);
    } else {
      for (let x = y + 1; x < 8; x++) cut(x, y);
      pen.px(y, y, P.ink);
    }
  }
}

/** House roofs and shop fronts (the extra tile types): drawn instead of the wall texture. */
function drawExtra(pen: Pen, style: BuildingStyle, type: TileType) {
  const c = STYLE_COLORS[style];
  if (ROOF_TYPES.includes(type)) {
    const [base, dark, light] = ROOF_COLORS[style] ?? [P.slate, P.night, P.steel];
    pen.rect(0, 0, 8, 8, base);
    // overlapping rows of shingles
    for (const y of [2, 5]) pen.hline(0, y, 8, dark);
    for (const [y, o] of [[0, 1], [3, 3], [6, 1]] as const) for (let x = o; x < 8; x += 4) pen.px(x, y + 1, dark);
    pen.hline(0, 0, 8, light);
    if (type === 'chimney') {
      pen.rect(2, 0, 4, 8, P.brick).hline(2, 2, 4, P.brickDark).hline(2, 5, 4, P.brickDark).px(3, 3, P.brickLight);
      pen.hline(1, 0, 6, P.concreteDark).vline(1, 0, 8, P.ink).vline(6, 0, 8, P.ink);
    }
    cutSlope(pen, type);
    return;
  }
  if (type === 'awning') {
    // striped canvas, scalloped edge, shadow underneath
    for (let x = 0; x < 8; x++) pen.vline(x, 1, 5, Math.floor(x / 2) % 2 ? P.white : c.trim);
    pen.hline(0, 0, 8, P.ink);
    for (let x = 0; x < 8; x++) pen.px(x, 6, x % 4 < 2 ? c.trim : P.white);
    pen.hline(0, 7, 8, P.slate);
    return;
  }
  // display window: a big pane with goods on show
  pen.rect(0, 0, 8, 8, c.base).rect(0, 0, 8, 1, c.dark);
  pen.rect(1, 1, 6, 7, P.glassDark).px(2, 2, P.glassLight).px(3, 3, P.glassLight);
  pen.rect(1, 6, 6, 1, P.sand).px(2, 5, P.orange).px(4, 5, P.bloodLight).px(5, 4, P.yellow).px(6, 5, P.monsterLight);
}

function cracks(pen: Pen, seed: number, heavy: boolean) {
  const r = seeded(seed);
  const n = heavy ? 3 : 2;
  for (let k = 0; k < n; k++) {
    let x = Math.floor(r() * 8);
    let y = Math.floor(r() * 3);
    const len = heavy ? 6 : 4;
    for (let i = 0; i < len; i++) {
      pen.px(x, y, P.ink);
      y += 1;
      x += r() < 0.5 ? -1 : 1;
    }
  }
}

export function drawTile(pen: Pen, frame: string, index: number) {
  if (frame.startsWith('stain')) return drawStain(pen, frame);
  const [style, type, stateStr] = frame.split('_') as [BuildingStyle, TileType, string];
  if (type.startsWith('int')) return drawInterior(pen, style, type === ('intUp' as TileType), Number(stateStr));
  const state = Number(stateStr);
  const c = STYLE_COLORS[style];

  if ((EXTRA_TILE_TYPES as readonly string[]).includes(type)) drawExtra(pen, style, type);
  else wallTexture(pen, style);
  if (type === 'window' || type === 'windowLit') windowPane(pen, style, type === 'windowLit');
  if (type === 'door' && style === 'corp') {
    // a glass revolving-door front
    pen.rect(1, 1, 6, 7, P.glassLight).vline(4, 1, 7, P.silver).hline(1, 1, 6, P.silver).px(2, 3, P.white).px(5, 4, P.white);
  } else if (type === 'door' && style === 'garage') {
    // the way in: a dark mouth with a striped boom barrier
    pen.rect(0, 1, 8, 7, P.night).hline(0, 1, 8, P.ink);
    for (let x = 0; x < 8; x++) pen.px(x, 4, Math.floor(x / 2) % 2 ? P.white : P.bloodLight);
    pen.rect(0, 4, 1, 4, P.yellow);
  } else if (type === 'door' && style === 'lab') {
    // sliding airlock doors under a hazard stripe
    pen.rect(1, 1, 6, 7, P.steel).vline(4, 2, 6, P.ink).rect(2, 2, 2, 6, P.gray).rect(5, 2, 1, 6, P.gray);
    for (let x = 1; x < 7; x++) pen.px(x, 1, x % 2 ? P.yellow : P.ink);
  } else if (type === 'door') {
    pen.rect(1, 1, 6, 7, c.trim).rect(2, 2, 4, 6, P.night).px(5, 5, P.yellow);
  }
  if (type === 'roof' && style === 'corp') {
    pen.rect(0, 0, 8, 2, P.silver).hline(0, 0, 8, P.white).hline(0, 2, 8, P.glassLight).hline(0, 3, 8, P.ink);
  } else if (type === 'roof' && style === 'garage') {
    // the top deck's parapet, a yellow kerb line on it
    pen.rect(0, 0, 8, 3, c.light).hline(0, 1, 8, P.yellow).hline(0, 3, 8, P.ink).px(3, 5, c.dark);
  } else if (type === 'roof' && style === 'lab') {
    // hazard-striped parapet
    pen.rect(0, 0, 8, 2, P.yellow).hline(0, 2, 8, P.ink);
    for (let x = 0; x < 8; x += 4) pen.px(x, 0, P.ink).px(x + 1, 0, P.ink).px(x + 1, 1, P.ink).px(x + 2, 1, P.ink);
  } else if (type === 'roof') {
    pen.rect(0, 0, 8, 2, c.light).hline(0, 2, 8, P.ink).hline(0, 0, 8, c.trim);
  }

  if (state >= 1) {
    cracks(pen, index * 31 + 7, state >= 2);
    if (type === 'window' || type === 'windowLit') pen.px(3, 3, P.white).px(4, 4, P.white);
  }
  if (state >= 2) {
    // broken glass / exposed interior
    if (type === 'window' || type === 'windowLit' || type === 'display') pen.rect(2, 3, 4, 2, P.night).px(2, 2, P.glassLight);
    // bite chunks out of the corners
    const r = seeded(index * 97 + 3);
    const cut = (x: number, y: number) => pen.ctx.clearRect(pen.ox + x, pen.oy + y, 1, 1);
    for (let i = 0; i < 9; i++) {
      const cx = r() < 0.5 ? Math.floor(r() * 2) : 7 - Math.floor(r() * 2);
      const cy = Math.floor(r() * 8);
      cut(cx, cy);
    }
    cut(0, 0); cut(1, 0); cut(7, 7); cut(6, 7); cut(7, 6);
    pen.px(1, 1, P.ink).px(6, 6, P.ink);
  }
  // damage marks stay inside the roof's slope
  if (state >= 1) cutSlope(pen, type);
}
