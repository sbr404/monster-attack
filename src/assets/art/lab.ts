import { Palette as P } from '../../config/palette';
import { drawText } from './font';
import type { Pen } from '../Pen';

/**
 * Science lab props, 32x16 cells: the rooftop sign and the radioactive barrel
 * (two glow frames, plus one dented after a fall). The barrel sits centred, base on the bottom row.
 */
export const LAB_FRAMES = ['sign', 'barrel0', 'barrel1', 'barrelDent', 'isotope0', 'isotope1', 'isotopeDent'] as const;

/** Little radiation trefoil, 5x5, top-left at (x, y). */
function trefoil(pen: Pen, x: number, y: number, c: number) {
  pen.px(x + 2, y + 2, c);
  pen.px(x, y, c).px(x + 1, y, c).px(x, y + 1, c); // upper left blade
  pen.px(x + 3, y, c).px(x + 4, y, c).px(x + 4, y + 1, c); // upper right blade
  pen.px(x + 1, y + 4, c).px(x + 2, y + 4, c).px(x + 3, y + 4, c); // lower blade
}

/** Level 2's prize: a lead isotope flask from the hospital (steel, a yellow hazard band, the core glowing through the lid). */
function isotope(pen: Pen, glow: boolean, dent: boolean) {
  const x = 11;
  const y = 2;
  pen.rect(x, y + 1, 10, 13, P.steel);
  pen.vline(x, y + 1, 13, P.slate).vline(x + 9, y + 1, 13, P.slate).vline(x + 2, y + 1, 13, P.silver);
  pen.rect(x, y + 5, 10, 6, P.yellow).hline(x, y + 5, 10, P.orange).hline(x, y + 10, 10, P.orange);
  trefoil(pen, x + 3, y + 6, P.ink);
  // the lid, the core's light leaking round it
  pen.rect(x + 1, y - 1, 8, 2, P.gray).hline(x + 2, y - 2, 6, glow ? P.white : P.yellow);
  pen.px(x + 3, y - 3, glow ? P.yellow : P.monsterLight).px(x + 6, y - 3, P.monsterLight);
  if (dent) pen.px(x + 9, y + 3, P.ink).px(x + 8, y + 4, P.ink).px(x, y + 12, P.ink);
  pen.outline(P.ink);
}

function barrel(pen: Pen, glow: boolean, dent: boolean) {
  const x = 11;
  const y = 2;
  // drum body: yellow, shaded, two rims
  pen.rect(x, y + 1, 10, 13, P.yellow);
  pen.vline(x, y + 1, 13, P.orange).vline(x + 8, y + 1, 13, P.orange).vline(x + 9, y + 1, 13, P.orange);
  pen.vline(x + 2, y + 1, 13, P.white);
  pen.hline(x, y + 4, 10, P.orange).hline(x, y + 11, 10, P.orange);
  trefoil(pen, x + 3, y + 6, P.ink);
  // lid, and radioactive slush brimming over it
  pen.hline(x, y, 10, P.gray);
  pen.hline(x + 1, y - 1, 7, glow ? P.monsterLight : P.monster).px(x + 4, y - 2, P.monsterLight);
  pen.vline(x + 1, y + 1, glow ? 4 : 3, P.monsterLight).vline(x + 6, y + 1, glow ? 2 : 3, P.monster);
  if (glow) pen.px(x + 5, y - 2, P.white);
  if (dent) pen.px(x + 9, y + 7, P.ink).px(x + 8, y + 8, P.orange).px(x + 9, y + 8, P.ink).clear(x + 9, y + 13, 1, 1);
  pen.outline(P.ink);
}

export function drawLab(pen: Pen, frame: string) {
  switch (frame) {
    case 'sign':
      // a board on two legs: trefoil + LAB in green
      pen.vline(4, 11, 5, P.steel).vline(27, 11, 5, P.steel);
      pen.rect(1, 1, 30, 10, P.white).hline(1, 1, 30, P.monster).hline(1, 10, 30, P.silver);
      trefoil(pen, 4, 3, P.monster);
      drawText(pen, 13, 3, 'LAB', P.monsterDark);
      pen.outline(P.ink);
      break;
    case 'barrel0':
    case 'barrel1':
      barrel(pen, frame === 'barrel1', false);
      break;
    case 'barrelDent':
      barrel(pen, false, true);
      break;
    case 'isotope0':
    case 'isotope1':
    case 'isotopeDent':
      isotope(pen, frame === 'isotope1', frame === 'isotopeDent');
      break;
  }
}
