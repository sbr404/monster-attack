import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * Level 3's centerpiece: the chemical plant, one 128x112 cell per stage (standing on the bottom edge, centred):
 * `chemplant_0` whole, `_1` dented and leaking, `_2` cracked (the stack gone), `_3` burst open (the flood is out).
 * Placeholder until `public/sprites/props/chemplant.png` arrives.
 */
export const CHEMPLANT_W = 128;
export const CHEMPLANT_H = 112;
export const CHEMPLANT_FRAMES = ['chemplant_0', 'chemplant_1', 'chemplant_2', 'chemplant_3'];

const G = 111; // street line

export function drawChemplant(pen: Pen, frame: string) {
  const stage = Number(frame.split('_')[1]);
  // the fenced yard and the low hall on the left
  pen.rect(4, G - 26, 34, 26, P.concrete).hline(4, G - 26, 34, P.white).vline(37, G - 25, 25, P.concreteDark);
  for (let x = 8; x < 36; x += 8) pen.rect(x, G - 20, 4, 6, stage >= 2 ? P.ink : P.glass);
  pen.rect(8, G - 32, 26, 6, P.concreteDark).hline(8, G - 32, 26, P.gray); // roof
  // the smokestack (gone from stage 2: a stump)
  if (stage < 2) {
    pen.rect(16, G - 100, 9, 68, P.white);
    for (let y = G - 96; y < G - 36; y += 16) pen.rect(16, y, 9, 6, P.blood);
    pen.vline(24, G - 100, 68, P.silver).rect(15, G - 102, 11, 3, P.gray);
  } else pen.rect(16, G - 44, 9, 12, P.white).rect(16, G - 40, 9, 5, P.blood).line(16, G - 44, 25, G - 47, P.gray);
  // the big tank in the middle, with the hazard sign
  const cx = 70;
  if (stage < 3) {
    pen.rect(cx - 22, G - 70, 44, 70, P.silver).ellipse(cx, G - 70, 22, 7, P.white);
    pen.vline(cx - 22, G - 70, 70, P.gray).vline(cx + 21, G - 70, 70, P.steel);
    for (let y = G - 58; y < G; y += 14) pen.hline(cx - 22, y, 44, P.gray);
    pen.rect(cx - 8, G - 50, 16, 14, P.yellow).rect(cx - 5, G - 47, 10, 8, P.ink).rect(cx - 2, G - 45, 4, 4, P.monsterLight);
    pen.rect(cx - 20, G - 30, 40, 4, P.monster).hline(cx - 20, G - 30, 40, P.monsterLight); // a green band (the goo inside)
  } else {
    // split open: jagged shell halves, the inside dripping green
    pen.rect(cx - 22, G - 34, 12, 34, P.silver).rect(cx + 10, G - 40, 12, 40, P.silver);
    pen.line(cx - 22, G - 34, cx - 10, G - 50, P.silver, 3).line(cx + 21, G - 40, cx + 12, G - 56, P.silver, 3);
    pen.rect(cx - 10, G - 18, 20, 18, P.monster).hline(cx - 10, G - 18, 20, P.monsterLight);
  }
  // the small tanks and pipes on the right
  pen.rect(98, G - 40, 20, 40, P.white).ellipse(108, G - 40, 10, 4, P.silver).vline(117, G - 40, 40, P.gray);
  pen.rect(cx + 22, G - 24, 6, 3, P.steel).rect(92, G - 24, 6, 3, P.steel); // pipe between the tanks
  pen.rect(38, G - 16, 10, 3, P.steel); // pipe to the hall
  // damage: dents and green drips (stage 1+), cracks and spray (stage 2+)
  if (stage >= 1) {
    pen.rect(cx - 14, G - 62, 6, 4, P.gray).rect(cx + 8, G - 22, 5, 3, P.gray).rect(102, G - 30, 5, 4, P.silver);
    for (const [x, y, l] of [[cx - 12, G - 58, 9], [cx + 10, G - 19, 6], [104, G - 26, 8], [94, G - 21, 5]] as const) pen.vline(x, y, l, P.monsterLight);
  }
  if (stage >= 2) {
    if (stage === 2) pen.line(cx - 4, G - 70, cx + 6, G - 34, P.ink).line(cx + 6, G - 34, cx - 2, G - 12, P.ink);
    pen.line(100, G - 40, 106, G - 20, P.ink);
    if (stage === 2) pen.px(cx + 14, G - 72, P.monsterLight).px(cx + 16, G - 75, P.monsterLight).px(cx + 19, G - 77, P.monsterLight); // spray
  }
  if (stage >= 3) for (let x = 4; x < 124; x += 9) pen.rect(x, G - 2, 6, 2, P.monster); // goo everywhere
  pen.outline(P.ink);
}
