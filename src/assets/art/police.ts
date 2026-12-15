import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/** The police cruiser (`police` sheet, 32x16, faces RIGHT, wheels on y=15): black and white, a light bar on the roof. */
export const POLICE_FRAMES = ['drive0', 'drive1', 'flat', 'crumpled'] as const;

export function drawPoliceCar(pen: Pen, frame: string) {
  if (frame === 'flat') {
    pen.rect(2, 13, 28, 2, P.white).hline(2, 15, 28, P.night).rect(2, 13, 6, 2, P.night).rect(24, 13, 6, 2, P.night);
    pen.px(12, 12, P.bloodLight).px(16, 12, P.glass).px(14, 12, P.silver);
    pen.rect(1, 14, 3, 2, P.ink).rect(27, 14, 3, 2, P.ink);
    pen.outline(P.ink);
    pen.px(9, 13, P.blood).px(21, 14, P.bloodLight).px(0, 15, P.blood).px(31, 15, P.blood);
    return;
  }
  if (frame === 'crumpled') {
    pen.ellipse(16, 10, 6, 4.5, P.white);
    pen.rect(10, 9, 4, 5, P.night).rect(18, 6, 4, 4, P.night);
    pen.px(15, 6, P.bloodLight).px(16, 6, P.glass).px(13, 12, P.ink).px(19, 13, P.silver);
    pen.outline(P.ink);
    pen.px(14, 14, P.blood).px(18, 14, P.bloodLight).px(10, 11, P.blood);
    return;
  }
  // black hood and trunk, white doors and roof
  pen.rect(3, 9, 26, 4, P.white);
  pen.rect(3, 9, 6, 4, P.night).rect(23, 9, 6, 4, P.night);
  pen.rect(8, 5, 15, 4, P.white);
  pen.rect(9, 6, 6, 2, P.glassDark).rect(16, 6, 6, 2, P.glassDark);
  pen.px(11, 6, P.skinMid).px(18, 6, P.skinLight); // the officers
  pen.px(15, 10, P.yellow).px(15, 11, P.yellow); // star on the door
  pen.hline(3, 12, 26, P.steel);
  // light bar: red and blue, swapping
  const a = frame === 'drive0';
  pen.rect(12, 3, 3, 2, a ? P.bloodLight : P.brickDark).rect(16, 3, 3, 2, a ? P.navy : P.glass).px(15, 4, P.silver);
  pen.px(28, 10, P.yellow).px(3, 10, P.bloodLight);
  pen.ellipse(8, 13, 1.6, 1.6, P.ink).px(9, 13, P.silver);
  pen.ellipse(23, 13, 1.6, 1.6, P.ink).px(24, 13, P.silver);
  pen.outline(P.ink);
}

/** The HUD's wanted stars (`wanted` sheet, 9x9). */
export const WANTED_FRAMES = ['star', 'starOff'] as const;

export function drawWanted(pen: Pen, frame: string) {
  const c = frame === 'star' ? P.yellow : P.steel;
  const hi = frame === 'star' ? P.white : P.gray;
  pen.vline(4, 1, 2, c).hline(1, 3, 7, c).hline(2, 4, 5, c).hline(3, 5, 3, c);
  pen.px(2, 6, c).px(3, 6, c).px(5, 6, c).px(6, 6, c).px(1, 7, c).px(2, 7, c).px(6, 7, c).px(7, 7, c);
  pen.px(4, 2, hi);
  pen.outline(P.ink);
}

/** The light bar's glow (`siren` sheet, 56x32, drawn white: tinted red / blue and laid over the scene, half see-through, at runtime), dithered thinner outwards. */
export const SIREN_FRAMES = ['glow'] as const;

export function drawSirenGlow(pen: Pen) {
  const cx = 27.5;
  const cy = 15.5;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 56; x++) {
      const d = Math.hypot((x - cx) / 27, (y - cy) / 15);
      const on = d < 0.35 || (d < 0.65 && (x + y) % 2 === 0) || (d < 1 && x % 2 === 0 && y % 2 === 0);
      if (on) pen.px(x, y, P.white);
    }
  }
}
