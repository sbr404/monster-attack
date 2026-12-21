import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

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
