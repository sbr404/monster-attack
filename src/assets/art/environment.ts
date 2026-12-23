import { Palette as P } from '../../config/palette';
import { seeded, type Pen } from '../Pen';
import { BUILDING_STYLES, STYLE_DEBRIS, type BuildingStyle } from './tiles';

/** Dithered sunset sky, 384x216, fixed to the camera. */
export function drawSky(pen: Pen) {
  const bands = [P.navy, P.purple, P.dusk, P.peach];
  const h = 200;
  for (let y = 0; y < pen.h; y++) {
    const t = Math.min(0.999, y / h) * (bands.length - 1);
    const i = Math.floor(t);
    const f = t - i;
    for (let x = 0; x < pen.w; x++) {
      // 2x2 ordered dither between neighbouring bands
      const threshold = [0.2, 0.6, 0.8, 0.4][(x & 1) + (y & 1) * 2];
      pen.px(x, y, f > threshold && i + 1 < bands.length ? bands[i + 1] : bands[i]);
    }
  }
  // big low sun
  pen.ellipse(300, 150, 26, 26, P.yellow);
  pen.ellipse(300, 150, 22, 22, P.sand);
  for (let y = 128; y < 180; y += 6) pen.hline(270, y, 60, P.peach);
  // stars
  const r = seeded(42);
  for (let i = 0; i < 40; i++) pen.px(Math.floor(r() * pen.w), Math.floor(r() * 70), i % 5 === 0 ? P.white : P.silver);
}

/** Tileable strip of soft clouds, 256x40 (transparent between them), drifting high over the skyline. */
export function drawClouds(pen: Pen) {
  const r = seeded(23);
  for (let i = 0; i < 7; i++) {
    const cx = Math.floor(r() * pen.w);
    const cy = 10 + Math.floor(r() * 20);
    const w = 18 + Math.floor(r() * 26);
    // a flat-bottomed puff: a few overlapping blobs, a lit top, wrapped so the strip tiles
    for (let b = 0; b < 4; b++) {
      const bx = cx + Math.floor((b / 3 - 0.5) * w);
      const rx = 6 + Math.floor(r() * 8);
      const ry = 3 + Math.floor(r() * 4);
      for (let y = -ry; y <= 2; y++)
        for (let x = -rx; x <= rx; x++)
          if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) pen.px((bx + x + pen.w) % pen.w, cy + y, y < -ry / 2 ? P.peach : P.dusk);
    }
  }
}

/** Tileable distant skyline silhouette strip, 192x110. */
export function drawSkyline(pen: Pen, near: boolean) {
  const r = seeded(near ? 7 : 3);
  const body = near ? P.night : P.purple;
  const win = near ? P.dusk : P.dusk;
  let x = 0;
  while (x < pen.w) {
    const w = 10 + Math.floor(r() * (near ? 22 : 16));
    const top = (near ? 30 : 10) + Math.floor(r() * 50);
    const ww = Math.min(w, pen.w - x);
    pen.rect(x, top, ww, pen.h - top, body);
    if (r() < 0.4) pen.vline(x + Math.floor(ww / 2), top - 6, 6, body); // antenna
    for (let wy = top + 3; wy < pen.h - 4; wy += 4) {
      for (let wx = x + 2; wx < x + ww - 2; wx += 3) if (r() < (near ? 0.25 : 0.12)) pen.px(wx, wy, near ? P.yellow : win);
    }
    x += w + (r() < 0.3 ? 2 : 0);
  }
}

/**
 * Tileable suburb backdrop, 192x110: far = soft rolling hills; near = a darker ridge
 * covered in pines (with the odd lit window of a far-off house).
 */
export function drawHills(pen: Pen, near: boolean) {
  const r = seeded(near ? 17 : 11);
  const body = near ? P.night : P.purple;
  const tau = Math.PI * 2;
  // a ridge line that wraps around the strip (whole sine periods only)
  const ridge = (x: number) =>
    near ? 62 + Math.sin((x / pen.w) * tau) * 6 + Math.sin((x / pen.w) * tau * 3 + 1) * 3 : 40 + Math.sin((x / pen.w) * tau * 2) * 10 + Math.sin((x / pen.w) * tau * 5) * 3;
  for (let x = 0; x < pen.w; x++) pen.vline(x, Math.round(ridge(x)), pen.h, body);
  if (!near) return;
  // pines along the ridge (drawn wrapped, so the strip tiles)
  for (let i = 0; i < 26; i++) {
    const cx = Math.floor(r() * pen.w);
    const h = 10 + Math.floor(r() * 12);
    const base = Math.round(ridge(cx)) + 3;
    for (let y = 0; y < h; y++) {
      const half = Math.floor(((y + 1) / h) * (h / 3)) + ((y % 4 === 3) ? 1 : 0);
      for (let dx = -half; dx <= half; dx++) pen.px((cx + dx + pen.w) % pen.w, base - h + y, body);
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(r() * pen.w);
    pen.px(x, Math.round(ridge(x)) + 12 + Math.floor(r() * 20), P.yellow);
  }
}

/** Tileable street strip, 32x20: sidewalk, curb, asphalt with lane dashes. */
export function drawStreet(pen: Pen) {
  pen.rect(0, 0, 32, 4, P.concrete);
  pen.hline(0, 0, 32, P.silver);
  for (let x = 0; x < 32; x += 8) pen.vline(x, 1, 3, P.concreteDark);
  pen.hline(0, 4, 32, P.ink);
  pen.rect(0, 5, 32, 15, P.slate);
  pen.hline(0, 5, 32, P.steel);
  pen.hline(2, 12, 12, P.yellow);
  const r = seeded(9);
  for (let i = 0; i < 14; i++) pen.px(Math.floor(r() * 32), 6 + Math.floor(r() * 14), i % 2 ? P.night : P.steel);
}

/** Ground other than the street (`LevelDef.ground`), 32x20 tiles like it: */
export const GROUND_KINDS = ['grass', 'gravel'] as const;
export type GroundKind = (typeof GROUND_KINDS)[number];

/** A lawn / verge: blades along the top, turf, darker soil under it. */
export function drawGrass(pen: Pen) {
  const r = seeded(31);
  pen.rect(0, 0, 32, 20, P.monster);
  pen.rect(0, 11, 32, 9, P.monsterDark);
  for (let x = 0; x < 32; x++) {
    // a ragged top edge of blades
    const h = 1 + Math.floor(r() * 3);
    pen.vline(x, 0, h, r() < 0.5 ? P.monsterLight : P.monster);
  }
  pen.hline(0, 3, 32, P.monster);
  for (let i = 0; i < 26; i++) pen.px(Math.floor(r() * 32), 3 + Math.floor(r() * 8), i % 3 ? P.monsterLight : P.monsterDark);
  for (let i = 0; i < 12; i++) pen.px(Math.floor(r() * 32), 11 + Math.floor(r() * 9), i % 2 ? P.brickDark : P.night);
  // the odd flower
  pen.px(7, 5, P.yellow).px(22, 7, P.white).px(27, 4, P.pink);
}

/** A gravel lot / dirt track: packed soil with pebbles. */
export function drawGravel(pen: Pen) {
  const r = seeded(57);
  pen.rect(0, 0, 32, 20, P.sand);
  pen.hline(0, 0, 32, P.peach);
  pen.rect(0, 12, 32, 8, P.skinDark);
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(r() * 32);
    const y = 1 + Math.floor(r() * 19);
    pen.px(x, y, pick3(r(), P.gray, P.concreteDark, P.silver));
    if (r() < 0.3) pen.px((x + 1) % 32, y, P.concreteDark);
  }
  // tyre ruts
  pen.hline(3, 7, 10, P.skinDark).hline(18, 15, 11, P.brickDark);
}

const pick3 = (v: number, a: number, b: number, c: number) => (v < 0.4 ? a : v < 0.75 ? b : c);

/**
 * Damage left on the street (48x20 cells, drawn over the street tile from its top: rows 0-3 the sidewalk, 4 the
 * curb, 5-19 the road). Centred on x 24.
 */
/** `patch`: a full-width worn stretch of street (left / right edges tile), laid on a 48 px grid under the marks. */
export const STREET_DAMAGE_FRAMES = ['crack0', 'crack1', 'print', 'crater', 'craterBig', 'patch'] as const;
export type StreetDamage = (typeof STREET_DAMAGE_FRAMES)[number];

export function drawStreetDamage(pen: Pen, frame: string) {
  const r = seeded(frame.length * 17 + frame.charCodeAt(frame.length - 1));
  const crack = (x: number, y: number, n: number, c: number) => {
    let cx = x;
    let cy = y;
    for (let i = 0; i < n; i++) {
      pen.px(cx, cy, c);
      cx += r() < 0.5 ? -1 : 1;
      if (r() < 0.6) cy = Math.max(0, Math.min(19, cy + (r() < 0.5 ? -1 : 1)));
    }
  };
  const hole = (rx: number, ry: number, cy: number) => {
    pen.ellipse(24, cy, rx + 2, ry + 1, P.concreteDark);
    pen.ellipse(24, cy, rx, ry, P.ink);
    pen.ellipse(24, cy + 1, rx - 2, Math.max(1, ry - 2), P.night);
    for (let i = 0; i < 6; i++) pen.px(24 - rx + ((r() * rx * 2) | 0), cy - ry - 1 + ((r() * 2) | 0), P.concrete);
  };
  if (frame === 'crack0' || frame === 'crack1') {
    const n = frame === 'crack0' ? 3 : 5;
    for (let i = 0; i < n; i++) crack(24, 1 + ((r() * 4) | 0), 8 + ((r() * 10) | 0), i % 2 ? P.ink : P.night);
  } else if (frame === 'print') {
    // a foot-shaped dent in the sidewalk, cracks running off it
    pen.rect(18, 0, 12, 4, P.concreteDark).hline(18, 0, 12, P.ink).rect(19, 1, 10, 2, P.slate);
    for (let i = 0; i < 4; i++) crack(18 + ((r() * 12) | 0), 3, 6 + ((r() * 6) | 0), P.ink);
  } else if (frame === 'crater') {
    hole(8, 4, 6);
    for (let i = 0; i < 6; i++) crack(24 + (i % 2 ? 9 : -9), 4 + ((r() * 8) | 0), 7, P.ink);
  } else if (frame === 'patch') {
    pen.rect(0, 0, 48, 12, P.concreteDark);
    for (let i = 0; i < 14; i++) pen.px((r() * 48) | 0, (r() * 12) | 0, P.slate);
    for (let i = 0; i < 8; i++) crack((r() * 48) | 0, (r() * 10) | 0, 10, P.ink);
  } else {
    hole(15, 7, 9);
    for (let i = 0; i < 10; i++) crack(24 + (i % 2 ? 16 : -16), 2 + ((r() * 14) | 0), 9, P.ink);
  }
}

export const DEBRIS_FRAMES = BUILDING_STYLES.flatMap((s) => [`${s}0`, `${s}1`]);

/** 16x16 chunk of wall for Matter debris. */
export function drawDebris(pen: Pen, frame: string) {
  const style = frame.slice(0, -1) as BuildingStyle;
  const v = Number(frame.slice(-1));
  const [base, dark, light] = STYLE_DEBRIS[style];
  const r = seeded(v * 13 + style.length);
  // irregular slab
  for (let y = 2; y < 14; y++) {
    const l = 1 + Math.floor(r() * 3);
    const rr = 14 - Math.floor(r() * 3);
    pen.hline(l, y, rr - l, base);
  }
  for (let y = 4; y < 14; y += 3) pen.hline(2, y, 11, dark);
  pen.hline(2, 3, 8, light);
  if (v === 0) pen.rect(5, 6, 4, 3, P.glassDark).px(5, 6, P.glassLight);
  pen.outline(P.ink);
}

export const UI_FRAMES = ['hpFrame', 'hpFill', 'hpFillLow', 'spFill'] as const;
