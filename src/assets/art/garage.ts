import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * Parking garage odds and ends (20x20 cells): the A / D beat pads (dark, and lit on their
 * beat), the ring that closes in on a pad as its beat comes (ring0 widest), and the big
 * blue P sign on the corner of the building.
 */
export const GARAGE_FRAMES = ['padA', 'padALit', 'padD', 'padDLit', 'ring0', 'ring1', 'ring2', 'ring3', 'sign'] as const;
export type GarageFrame = (typeof GARAGE_FRAMES)[number];
export const GARAGE_RINGS = 4;

const LETTERS: Record<'A' | 'D' | 'P', string[]> = {
  A: ['.##.', '#..#', '#..#', '####', '#..#', '#..#'],
  D: ['###.', '#..#', '#..#', '#..#', '#..#', '###.'],
  P: ['###.', '#..#', '#..#', '###.', '#...', '#...'],
};

export function drawGarage(pen: Pen, frame: string) {
  if (frame === 'sign') {
    // a pole off the wall, a blue square with a white P
    pen.hline(0, 16, 6, P.steel).vline(5, 12, 8, P.steel);
    pen.rect(2, 1, 12, 12, P.navy).rect(3, 2, 10, 10, P.glass).hline(3, 2, 10, P.glassLight);
    pen.pattern(6, 4, LETTERS.P, { '#': P.white });
    pen.outline(P.ink);
    return;
  }
  if (frame.startsWith('ring')) {
    // a square bracket closing in on the pad (20, 18, 16, 14 px)
    const k = Number(frame.slice(4));
    const s = 20 - k * 2;
    const o = k;
    const c = k === GARAGE_RINGS - 1 ? P.white : P.yellow;
    pen.hline(o, o, s, c).hline(o, o + s - 1, s, c).vline(o, o, s, c).vline(o + s - 1, o, s, c);
    return;
  }
  // a pad: a chunky key cap with its letter
  const lit = frame.endsWith('Lit');
  const letter = frame[3] as 'A' | 'D';
  const face = lit ? P.yellow : P.slate;
  const edge = lit ? P.orange : P.night;
  pen.rect(4, 4, 12, 12, edge).rect(4, 4, 12, 10, face).hline(5, 4, 10, lit ? P.white : P.steel);
  pen.pattern(8, 6, LETTERS[letter], { '#': lit ? P.ink : P.silver });
  pen.outline(P.ink);
}
