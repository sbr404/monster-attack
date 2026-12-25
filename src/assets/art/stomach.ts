import { Palette as P } from '../../config/palette';
import { seeded, type Pen } from '../Pen';

/**
 * Stadium Snack's stomach set (`public/sprites/stomach/stomach.png`, 96x96, drawn 2x).
 * Geometry in the PNG's pixels, from `docs/sprite-guides/stomach-boundaries.svg`.
 */
export const STOMACH = {
  size: 96,
  /** The inner wall (the SVG's black path, flattened; closed off at the gullet and the tail). x, y pairs. */
  wall: [
    30.6, 58.3, 28.1, 59.2, 26.0, 62.0, 25.5, 64.1, 25.5, 66.3, 26.5, 68.9, 29.1, 72.0, 30.7, 73.5, 32.5, 75.0, 34.4, 76.3,
    36.7, 77.6, 39.3, 78.7, 42.2, 79.6, 45.5, 80.2, 49.3, 80.6, 53.5, 80.6, 56.9, 80.3, 60.0, 79.6, 63.1, 78.7, 65.9, 77.4,
    68.6, 75.9, 71.1, 74.2, 73.4, 72.4, 75.5, 70.4, 77.4, 68.3, 79.1, 66.1, 80.6, 63.8, 81.8, 61.6, 83.1, 58.9, 84.2, 56.0,
    85.2, 53.1, 86.0, 50.0, 86.6, 46.9, 87.1, 43.8, 87.4, 40.7, 87.6, 37.6, 87.6, 34.6, 87.4, 31.6, 86.8, 28.1, 85.6, 25.0,
    84.1, 22.3, 82.1, 20.1, 79.9, 18.3, 77.5, 17.0, 74.9, 16.3, 72.2, 16.1, 68.3, 16.7, 65.1, 17.9, 62.5, 19.5, 60.7, 21.0,
    59.5, 22.1, 56.8, 23.3, 53.8, 23.0, 51.8, 22.7, 50.0, 24.1, 50.0, 27.0, 51.3, 28.8, 52.7, 29.6, 54.0, 30.6, 54.9, 32.8,
    55.3, 35.1, 55.6, 37.7, 55.6, 40.5, 55.2, 43.4, 54.4, 46.4, 53.0, 49.4, 50.4, 53.3, 48.0, 56.1, 45.9, 58.0, 44.0, 59.1,
    41.7, 60.2, 38.8, 60.6, 34.7, 59.1, 32.2, 58.3,
  ],
  /** Where the tinies come in (the SVG's red line: start and direction). */
  entry: { x: 51.4, y: 24.8, dx: 6.5, dy: 3.1 },
  /** The lowest the acid goes (the SVG's green line). */
  acidMin: 75.5,
} as const;

/** Is (x, y) inside the wall? (PNG pixels) */
export function inStomach(x: number, y: number): boolean {
  const w = STOMACH.wall;
  let inside = false;
  for (let i = 0, j = w.length - 2; i < w.length; j = i, i += 2) {
    const yi = w[i + 1];
    const yj = w[j + 1];
    if (yi > y !== yj > y && x < ((w[j] - w[i]) * (y - yi)) / (yj - yi) + w[i]) inside = !inside;
  }
  return inside;
}

/** Placeholder: the inside pink with a dark rim (the real art is the PNG). */
export function drawStomach(pen: Pen) {
  for (let y = 0; y < STOMACH.size; y++) {
    for (let x = 0; x < STOMACH.size; x++) {
      if (inStomach(x + 0.5, y + 0.5)) pen.px(x, y, P.pink);
      else if (inStomach(x + 2.5, y + 0.5) || inStomach(x - 1.5, y + 0.5) || inStomach(x + 0.5, y + 2.5) || inStomach(x + 0.5, y - 1.5)) pen.px(x, y, P.bloodLight);
    }
  }
  pen.outline(P.bloodDark);
}

/**
 * Stadium Snack's left half: the inside of the stadium seen across the pitch (`public/sprites/stomach/stands.png`,
 * 192x216, drawn 1:1). Frame `back`: the night sky and floodlight masts, behind her face; `front`: the far rim and the
 * stands, in front of it (transparent above `rim`). The crowd fills `area` (view px).
 */
export const STANDS = {
  w: 192,
  h: 216,
  rim: 92,
  area: { x0: 8, y0: 102, x1: 184, y1: 194 },
} as const;
export const STANDS_FRAMES = ['back', 'front'] as const;

export function drawStands(pen: Pen, frame: string) {
  const { w, rim } = STANDS;
  const r = seeded(7);
  if (frame === 'back') {
    pen.rect(0, 0, w, rim + 6, P.night);
    for (let y = rim - 30; y < rim + 6; y++) for (let x = (y & 1) * 1; x < w; x += y > rim - 14 ? 2 : 4) pen.px(x, y, P.navy);
    for (let i = 0; i < 40; i++) pen.px(Math.floor(r() * w), Math.floor(r() * (rim - 30)), r() < 0.3 ? P.white : P.slate);
    // floodlight masts on the far rim
    for (const mx of [10, 181]) {
      pen.vline(mx, 22, rim - 22, P.steel).vline(mx + 1, 22, rim - 22, P.slate);
      for (let y = 30; y < rim; y += 8) pen.line(mx - 1, y, mx + 2, y + 4, P.slate);
      pen.rect(mx - 6, 14, 14, 8, P.ink).rect(mx - 5, 15, 12, 6, P.yellow);
      for (let x = mx - 5; x < mx + 7; x += 3) pen.vline(x, 15, 6, P.orange);
    }
    return;
  }
  // the far rim: a concrete lip with ad boards
  pen.rect(0, rim, w, 4, P.concrete).hline(0, rim, w, P.silver).hline(0, rim + 4, w, P.concreteDark).hline(0, rim + 5, w, P.ink);
  const ads = [P.blood, P.navy, P.yellow, P.monsterDark];
  for (let x = 0, k = 0; x < w; x += 32, k++) pen.rect(x + 2, rim + 1, 28, 2, ads[k % ads.length]);
  // the tiers: rows of red seats over concrete steps, stairs every 48 px
  for (let y = rim + 6, row = 0; y < STANDS.h; y += 6, row++) {
    pen.rect(0, y, w, 6, P.concreteDark);
    pen.hline(0, y + 1, w, P.bloodDark).hline(0, y + 2, w, P.blood);
    for (let x = row & 1 ? 2 : 0; x < w; x += 4) pen.px(x, y + 2, P.bloodDark);
    pen.hline(0, y + 5, w, P.ink);
  }
  for (let x = 22; x < w; x += 48) {
    pen.rect(x, rim + 6, 5, STANDS.h - rim - 6, P.concrete);
    for (let y = rim + 8; y < STANDS.h; y += 3) pen.hline(x, y, 5, P.gray);
  }
}

/**
 * Stadium Snack's grab hand (`public/sprites/hands/grab.png`): 126x102 cells drawn 2x, shrunk at load to texture
 * `grabHand`; frames open / fist, light skin then dark. `grip`: the palm (share of the cell), where it grabs.
 */
export const GRAB_HAND = {
  url: 'sprites/hands/grab.png',
  key: 'grabHand',
  cell: { w: 126, h: 102 },
  shrink: 2,
  /** Open / fist per skin set (`toneOf`): light, dark, Fernanda, Ruòqiáng. */
  frames: ['open_light', 'fist_light', 'open_dark', 'fist_dark', 'open_fernanda', 'fist_fernanda', 'open_ruoqiang', 'fist_ruoqiang'],
  grip: { x: 0.5, y: 0.6 },
} as const;
