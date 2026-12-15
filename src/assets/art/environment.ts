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

export const UI_FRAMES = ['hpFrame', 'hpFill', 'hpFillLow'] as const;
