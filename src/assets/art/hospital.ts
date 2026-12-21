import { Palette as P } from '../../config/palette';
import { drawText } from './font';
import type { Pen } from '../Pen';

/**
 * Level 2's set piece: Fort Plaine General, one 160x120 cell per stage (standing on the bottom edge, centred):
 * `hospital_0` whole, `_1` cracked (windows out), `_2` the radiology wing caved in (the isotope vault glowing inside),
 * `_3` a ruin. Placeholder until `public/sprites/props/hospital.png` arrives.
 */
export const HOSPITAL_W = 160;
export const HOSPITAL_H = 120;
export const HOSPITAL_FRAMES = ['hospital_0', 'hospital_1', 'hospital_2', 'hospital_3'];
/** The radiology wing's vault (cell px): where the glow sits and the flask comes out. */
export const HOSPITAL_VAULT = { x: 122, y: 82 };

const G = 119; // street line

export function drawHospital(pen: Pen, frame: string) {
  const stage = Number(frame.split('_')[1]);
  if (stage === 3) {
    // rubble heaps, a bent sign, the vault's lead door
    pen.ellipse(52, G - 6, 44, 10, P.concrete).ellipse(112, G - 8, 38, 12, P.white).ellipse(80, G - 3, 30, 5, P.concreteDark);
    for (let k = 0; k < 14; k++) pen.rect(16 + ((k * 37) % 128), G - 14 + ((k * 7) % 9), 4, 3, k % 3 ? P.gray : P.glass);
    pen.rect(30, G - 32, 22, 8, P.white).px(40, G - 29, P.blood).px(41, G - 29, P.blood).px(40, G - 28, P.blood).px(41, G - 30, P.blood);
    pen.rect(112, G - 22, 14, 14, P.steel).rect(116, G - 18, 6, 6, P.yellow);
    pen.outline(P.ink);
    return;
  }
  // the main block: six storeys of wards
  pen.rect(8, G - 96, 96, 96, P.white).hline(8, G - 96, 96, P.silver).vline(103, G - 95, 95, P.silver);
  for (let fy = 0; fy < 6; fy++) {
    for (let fx = 0; fx < 7; fx++) {
      const wx = 14 + fx * 13;
      const wy = G - 88 + fy * 13;
      const out = stage >= 1 && (fx * 3 + fy * 5) % 7 === 0;
      pen.rect(wx, wy, 8, 7, out ? P.ink : P.glass).px(wx + 1, wy + 1, out ? P.night : P.glassLight);
    }
  }
  // the red cross on the roof sign, the name over the door
  pen.rect(42, G - 112, 28, 16, P.white).rect(54, G - 110, 4, 12, P.blood).rect(50, G - 106, 12, 4, P.blood);
  pen.rect(22, G - 14, 68, 6, P.navy);
  drawText(pen, 25, G - 13, 'HOSPITAL', P.white);
  // the entrance and the ambulance bay
  pen.rect(46, G - 8, 20, 8, P.glassDark).vline(56, G - 8, 8, P.silver);
  // the radiology wing: lower, the hazard band, the vault behind it
  const wx = 104;
  if (stage < 2) {
    pen.rect(wx, G - 56, 50, 56, P.sand).hline(wx, G - 56, 50, P.white).vline(wx + 49, G - 55, 55, P.concrete);
    pen.rect(wx, G - 30, 50, 4, P.yellow);
    for (let k = 0; k < 50; k += 6) pen.rect(wx + k, G - 30, 3, 4, P.ink);
    for (let k = 0; k < 3; k++) pen.rect(wx + 6 + k * 15, G - 48, 9, 8, stage ? (k === 1 ? P.ink : P.glass) : P.glass);
    pen.rect(wx + 18, G - 20, 14, 20, P.steel).rect(wx + 22, G - 15, 6, 6, P.yellow).px(wx + 24, G - 13, P.ink).px(wx + 25, G - 13, P.ink);
  } else {
    // caved in: broken walls, the vault open, the flasks glowing
    pen.rect(wx, G - 26, 14, 26, P.sand).rect(wx + 38, G - 34, 12, 34, P.sand);
    pen.line(wx, G - 26, wx + 10, G - 40, P.sand, 3).line(wx + 49, G - 34, wx + 40, G - 46, P.sand, 3);
    pen.rect(wx + 12, G - 24, 28, 24, P.night);
    pen.rect(wx + 14, G - 22, 24, 22, P.monsterDark);
    for (let k = 0; k < 3; k++) pen.rect(wx + 16 + k * 7, G - 12, 5, 10, P.steel).hline(wx + 16 + k * 7, G - 13, 5, P.monsterLight).rect(wx + 16 + k * 7, G - 9, 5, 2, P.yellow);
    pen.ellipse(wx + 26, G - 2, 16, 2, P.concrete);
  }
  if (stage >= 1) {
    // cracks down the wards, a chunk off the roof
    pen.line(30, G - 96, 36, G - 70, P.concreteDark).line(36, G - 70, 32, G - 52, P.concreteDark);
    pen.line(88, G - 96, 82, G - 76, P.concreteDark);
    pen.rect(96, G - 98, 8, 4, P.night);
  }
  pen.outline(P.ink);
}
