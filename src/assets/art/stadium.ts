import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * Level 4's finale: the football stadium, one 224x120 cell per stage (standing on the bottom edge, centred):
 * `stadium_0` whole, `_1` cracked (a floodlight out), `_2` the left mast and part of the roof gone, `_3` the gate
 * burst open (the fans pour out; this ruin stays). Placeholder until `public/sprites/props/stadium.png` arrives.
 */
export const STADIUM_W = 224;
export const STADIUM_H = 120;
export const STADIUM_FRAMES = ['stadium_0', 'stadium_1', 'stadium_2', 'stadium_3'];

const G = 119; // street line

export function drawStadium(pen: Pen, frame: string) {
  const stage = Number(frame.split('_')[1]);
  // floodlight masts (the left one gone from stage 2, the right one leaning at 3)
  const mast = (x: number, lean: number, lit: boolean) => {
    pen.line(x, G - 56, x + lean, G - 108, P.steel, 2);
    pen.rect(x + lean - 7, G - 116, 15, 9, P.gray).rect(x + lean - 6, G - 115, 13, 6, lit ? P.white : P.slate);
    if (lit) pen.hline(x + lean - 5, G - 114, 11, P.yellow);
  };
  if (stage < 2) mast(18, 0, stage === 0);
  else pen.line(18, G - 56, 24, G - 64, P.steel, 2);
  mast(205, stage >= 3 ? 10 : 0, stage < 3);

  // the roof canopy over the stands
  const roof0 = stage >= 2 ? 70 : 10;
  pen.rect(roof0, G - 78, 214 - roof0, 5, P.silver).hline(roof0, G - 78, 214 - roof0, P.white);
  for (let x = roof0 + 6; x < 212; x += 16) pen.vline(x, G - 73, 6, P.steel);
  if (stage >= 2) pen.line(roof0, G - 78, roof0 - 8, G - 70, P.silver, 2); // torn edge

  // the outer wall: concrete, arches along the bottom, a row of windows, the team band
  pen.rect(12, G - 68, 200, 68, P.concrete).hline(12, G - 68, 200, P.white).vline(211, G - 67, 67, P.concreteDark);
  pen.rect(12, G - 60, 200, 8, P.blood).hline(12, G - 60, 200, P.bloodLight).hline(12, G - 53, 200, P.bloodDark);
  for (let x = 20; x < 205; x += 12) pen.rect(x, G - 57, 6, 2, P.white); // the name in big letters
  for (let x = 18; x < 206; x += 10) pen.rect(x, G - 46, 5, 6, stage >= 1 && x % 30 === 18 ? P.ink : P.glass);
  for (let x = 16; x < 208; x += 16) {
    if (x > 88 && x < 128) continue;
    pen.rect(x, G - 30, 10, 30, P.concreteDark).rect(x + 1, G - 29, 8, 29, P.ink).ellipse(x + 5, G - 30, 4, 3, P.ink);
  }
  // the main gate
  if (stage < 3) {
    pen.rect(92, G - 38, 40, 38, P.concreteDark).rect(95, G - 35, 34, 35, P.gray);
    for (let y = G - 33; y < G; y += 4) pen.hline(95, y, 34, P.steel);
    pen.rect(98, G - 44, 28, 5, P.yellow).hline(100, G - 42, 24, P.ink);
  } else {
    // burst open: a black hole of a gate, the shutter peeled away, rubble
    pen.rect(88, G - 46, 48, 46, P.ink).line(88, G - 46, 80, G - 30, P.concrete, 3).line(136, G - 46, 144, G - 28, P.concrete, 3);
    for (let x = 84; x < 142; x += 7) pen.rect(x, G - 3, 5, 3, P.concreteDark);
    pen.rect(40, G - 68, 18, 10, P.ink).rect(160, G - 68, 22, 8, P.ink); // chunks out of the wall top
  }
  // cracks
  if (stage >= 1) pen.line(60, G - 68, 66, G - 40, P.ink).line(170, G - 68, 164, G - 50, P.ink);
  if (stage >= 2) pen.line(140, G - 66, 150, G - 20, P.ink).line(30, G - 50, 40, G - 10, P.ink).line(112, G - 68, 106, G - 46, P.ink);
  pen.outline(P.ink);
}
