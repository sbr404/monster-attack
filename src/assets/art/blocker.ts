import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * The street's end (`systems/LevelEnd`): a roadblock she can't pass until the level's goal is met, one 96x48 cell per
 * kind, standing on the bottom edge: `cars` (a pile of wrecks, level 1), `police` (sawhorses and two empty cruisers),
 * `army` (jersey barriers, tank traps, sandbags and wire). Placeholder until `public/sprites/props/blocker.png` arrives.
 */
export const BLOCKER_FRAMES = ['cars', 'police', 'army', 'drivein'] as const;
export type BlockerKind = (typeof BLOCKER_FRAMES)[number];
export const BLOCKER_W = 96;
export const BLOCKER_H = 48;

/** A side-on car, w px long, its wheels on y (bottom). */
function car(pen: Pen, x: number, y: number, w: number, body: number, dark: number, flip = false) {
  const h = 9;
  pen.rect(x, y - h - 2, w, h - 2, body);
  // the cabin
  const cx = x + (flip ? 4 : Math.round(w * 0.3));
  pen.rect(cx, y - h - 7, Math.round(w * 0.45), 6, body);
  pen.rect(cx + 2, y - h - 6, Math.round(w * 0.45) - 4, 4, P.glassDark).px(cx + 3, y - h - 6, P.glassLight);
  pen.hline(x, y - 5, w, dark);
  for (const wx of [x + 6, x + w - 7]) pen.ellipse(wx, y - 2, 3, 3, P.ink).px(wx, y - 2, P.gray);
}

/** A bent, flattened wreck (upside down: wheels up). */
function wreck(pen: Pen, x: number, y: number, w: number, body: number, dark: number) {
  pen.rect(x, y - 8, w, 6, body).hline(x, y - 3, w, dark);
  pen.rect(x + 6, y - 2, Math.round(w * 0.5), 2, P.glassDark);
  for (const wx of [x + 6, x + w - 7]) pen.ellipse(wx, y - 9, 3, 2, P.ink).px(wx, y - 9, P.gray);
}

export function drawBlocker(pen: Pen, frame: string) {
  const B = BLOCKER_H;
  if (frame === 'cars' || frame === 'drivein') {
    // the bottom row, a wreck on its roof on top, one more tipped against the side
    car(pen, 2, B, 40, P.brick, P.brickDark);
    car(pen, 44, B, 44, P.navy, P.night, true);
    wreck(pen, 14, B - 17, 46, P.yellow, P.orange);
    pen.line(70, B - 18, 92, B - 34, P.monster, 5).line(72, B - 16, 92, B - 31, P.monsterDark, 1);
    pen.rect(30, B - 34, 26, 8, P.silver).hline(30, B - 27, 26, P.gray); // a crushed van door
    pen.px(10, B - 20, P.glassLight).px(52, B - 30, P.glassLight).px(84, B - 14, P.glassLight); // broken glass
    pen.outline(P.ink);
    return;
  }
  if (frame === 'police') {
    // two cruisers nose to nose, lights dark
    car(pen, 6, B - 1, 42, P.white, P.ink);
    car(pen, 48, B - 1, 42, P.white, P.ink, true);
    pen.rect(14, B - 14, 26, 3, P.ink).rect(54, B - 14, 26, 3, P.ink);
    pen.rect(24, B - 19, 6, 2, P.gray).rect(66, B - 19, 6, 2, P.gray);
    // sawhorses in front: striped boards on legs
    for (const sx of [4, 34, 64]) {
      pen.line(sx + 2, B, sx + 6, B - 10, P.slate).line(sx + 24, B, sx + 20, B - 10, P.slate);
      pen.rect(sx, B - 13, 28, 4, P.white);
      for (let k = 0; k < 28; k += 6) pen.rect(sx + k, B - 13, 3, 4, P.orange);
    }
    pen.outline(P.ink);
    return;
  }
  // army: jersey barriers, tank traps (steel crosses), sandbags and wire on top
  for (const jx of [0, 32, 64]) {
    pen.rect(jx + 2, B - 16, 28, 16, P.concrete).rect(jx + 6, B - 20, 20, 4, P.concrete);
    pen.hline(jx + 2, B - 4, 28, P.concreteDark).px(jx + 8, B - 10, P.concreteDark).px(jx + 20, B - 13, P.white);
    pen.rect(jx + 10, B - 11, 12, 3, P.yellow).rect(jx + 13, B - 11, 3, 3, P.ink).rect(jx + 19, B - 11, 3, 3, P.ink);
  }
  for (const tx of [14, 48, 80]) {
    pen.line(tx - 7, B - 20, tx + 7, B - 34, P.steel, 2).line(tx - 7, B - 34, tx + 7, B - 20, P.steel, 2).vline(tx, B - 36, 18, P.slate);
  }
  for (let k = 0; k < 6; k++) pen.ellipse(8 + k * 16, B - 22, 5, 2.5, P.sand).px(7 + k * 16, B - 23, P.white);
  // barbed wire coils along the top
  for (let x = 2; x < 92; x += 4) pen.line(x, B - 37, x + 2, B - 43, P.silver).line(x + 2, B - 43, x + 4, B - 37, P.gray);
  pen.outline(P.ink);
}
