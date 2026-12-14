import { Palette as P } from '../../config/palette';
import { drawText } from './font';
import { seeded, type Pen } from '../Pen';

/** Street props. Frames face the viewer; bottom row = street line. */
export const SUBWAY_FRAMES = ['intact', 'wrecked'] as const;

/** Subway entrance, 48x32: railings round a stairwell, two globe lamps and a sign. */
export function drawSubway(pen: Pen, frame: string) {
  const r = seeded(frame === 'intact' ? 5 : 9);
  if (frame === 'intact') {
    // the stairs going down, seen through the railing
    for (let i = 0; i < 7; i++) pen.rect(12 + i * 4, 22 + i, 4, 10 - i, i % 2 ? P.slate : P.steel);
    pen.rect(12, 29, 28, 3, P.ink);
    // railing: posts and two rails
    for (let x = 6; x <= 42; x += 6) pen.vline(x, 21, 11, P.monsterDark);
    pen.hline(5, 21, 39, P.monster).hline(5, 25, 39, P.monsterDark);
    // lamp posts with globes
    for (const x of [3, 44]) {
      pen.vline(x, 6, 26, P.monsterDark).px(x, 6, P.monster);
      pen.ellipse(x, 4, 2, 2, P.yellow).px(x - 1, 3, P.white);
    }
    // sign
    pen.rect(7, 9, 34, 9, P.monster).hline(7, 9, 34, P.monsterLight).hline(7, 17, 34, P.monsterDark);
    drawText(pen, 13, 11, 'SUBWAY', P.white);
    pen.vline(9, 18, 3, P.monsterDark).vline(38, 18, 3, P.monsterDark);
    pen.outline(P.ink);
    return;
  }
  // wrecked: a smoking crater where the entrance was
  pen.ellipse(24, 30, 20, 4, P.ink);
  pen.ellipse(24, 30, 14, 2, P.night);
  for (let i = 0; i < 26; i++) {
    const x = 4 + Math.floor(r() * 40);
    const y = 24 + Math.floor(r() * 7);
    pen.rect(x, y, 2 + Math.floor(r() * 3), 2, r() < 0.5 ? P.concrete : P.concreteDark);
  }
  // bent lamp post, the sign face-down in the rubble
  pen.line(5, 31, 9, 20, P.monsterDark).line(9, 20, 15, 17, P.monsterDark).ellipse(16, 17, 2, 2, P.steel);
  pen.rect(26, 24, 16, 4, P.monster).hline(26, 24, 16, P.monsterLight);
  pen.vline(42, 22, 10, P.monsterDark);
  pen.outline(P.ink);
  for (let i = 0; i < 10; i++) pen.px(4 + Math.floor(r() * 40), 26 + Math.floor(r() * 6), r() < 0.5 ? P.blood : P.bloodLight);
}
