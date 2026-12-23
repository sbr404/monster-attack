import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';
import { drawText } from './font';

/**
 * Level 1's drive-in cinema (`systems/DriveIn`), 96x128 cells standing on the bottom edge:
 * `sign` the big roadside "PINES DRIVE-IN" sign (the street's first blocker), `screen` the back of the big screen
 * (bare planks, braces and stilts), `screenTorn` the same with the giant-sized hole she walks through.
 * Placeholder until `public/sprites/props/drivein.png` arrives.
 */
export const DRIVEIN_FRAMES = ['sign', 'screen', 'screenTorn'] as const;
export type DriveInFrame = (typeof DRIVEIN_FRAMES)[number];
export const DRIVEIN_W = 96;
export const DRIVEIN_H = 128;
/** The screen's planked wall: top and bottom (y in the cell); stilts below. */
const WALL_TOP = 6;
const WALL_BOTTOM = 98;

function sign(pen: Pen) {
  const H = DRIVEIN_H;
  // two steel poles down to the street
  pen.rect(30, 70, 5, H - 70, P.steel).vline(30, 70, H - 70, P.silver);
  pen.rect(61, 70, 5, H - 70, P.steel).vline(61, 70, H - 70, P.silver);
  pen.line(35, 90, 61, 112, P.slate, 2).line(35, 112, 61, 90, P.slate, 2);
  // the big board: navy, a border of bulbs
  pen.rect(4, 8, 88, 46, P.navy).rect(6, 10, 84, 42, P.night);
  for (let x = 6; x < 90; x += 4) pen.px(x, 9, P.yellow).px(x, 52, P.yellow);
  for (let y = 12; y < 52; y += 4) pen.px(5, y, P.yellow).px(90, y, P.yellow);
  // a pine on the left, the title
  pen.rect(13, 38, 2, 6, P.brickDark);
  for (let k = 0; k < 4; k++) pen.rect(14 - (k + 1) * 2, 18 + k * 5, (k + 1) * 4 + 2, 5, k % 2 ? P.monster : P.monsterDark);
  // the title, in doubled-up pixels
  const big = (x: number, y: number, s: string, c: number) => {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) drawText(pen, x + dx, y + dy, s, c);
  };
  big(30, 18, 'PINES', P.yellow);
  drawText(pen, 26, 34, 'DRIVE-IN', P.white);
  pen.hline(26, 41, 32, P.pink);
  // a red arrow pointing on down the street
  pen.rect(64, 26, 16, 6, P.blood).rect(78, 22, 2, 14, P.blood).rect(80, 24, 2, 10, P.blood).rect(82, 26, 2, 6, P.blood).rect(84, 28, 1, 2, P.blood);
  // the marquee under it
  pen.rect(10, 56, 76, 16, P.white).rect(12, 58, 72, 12, P.silver);
  drawText(pen, 14, 59, 'TONIGHT:', P.ink);
  drawText(pen, 14, 65, 'LOVE ON MARS', P.blood);
  pen.outline(P.ink);
}

/** The back of the screen; `hole` leaves her way through it. */
function screen(pen: Pen, hole: boolean) {
  const H = DRIVEIN_H;
  // stilts and braces under the wall
  for (const sx of [8, 46, 84]) pen.rect(sx, WALL_BOTTOM, 4, H - WALL_BOTTOM, P.brickDark).vline(sx, WALL_BOTTOM, H - WALL_BOTTOM, P.brick);
  pen.line(12, WALL_BOTTOM + 2, 46, H - 2, P.brickDark, 2).line(84, WALL_BOTTOM + 2, 50, H - 2, P.brickDark, 2);
  // the wall: grey planks, a frame of beams, cross braces
  pen.rect(2, WALL_TOP, 92, WALL_BOTTOM - WALL_TOP, P.gray);
  for (let y = WALL_TOP + 5; y < WALL_BOTTOM; y += 6) pen.hline(2, y, 92, P.steel);
  for (let k = 0; k < 14; k++) pen.px(6 + ((k * 37) % 86), WALL_TOP + 3 + ((k * 23) % 88), P.silver);
  pen.rect(2, WALL_TOP, 92, 3, P.brickDark).rect(2, WALL_BOTTOM - 3, 92, 3, P.brickDark);
  for (const bx of [2, 46, 91]) pen.rect(bx, WALL_TOP, 3, WALL_BOTTOM - WALL_TOP, P.brickDark);
  pen.line(5, WALL_TOP + 3, 46, WALL_BOTTOM - 3, P.brick, 2).line(91, WALL_TOP + 3, 49, WALL_BOTTOM - 3, P.brick, 2);
  // a little service ladder and a lamp on top
  for (let y = WALL_TOP + 10; y < WALL_BOTTOM; y += 5) pen.hline(70, y, 6, P.silver);
  pen.vline(70, WALL_TOP + 8, WALL_BOTTOM - WALL_TOP - 8, P.steel).vline(76, WALL_TOP + 8, WALL_BOTTOM - WALL_TOP - 8, P.steel);
  pen.rect(20, WALL_TOP - 4, 6, 4, P.steel).px(22, WALL_TOP - 3, P.yellow);
  if (hole) {
    // a giant-sized hole, ragged, down to the street: the film's light shines through
    const top = 22;
    for (let y = top; y < H; y++) {
      const t = (y - top) / (H - top);
      const half = Math.round(12 + 14 * Math.min(1, t * 2.2) + ((y * 7) % 5) - 2);
      pen.clear(48 - half, y, half * 2, 1);
    }
    // splinters at the edges
    for (const [x, y, dx] of [[30, 40, -6], [64, 44, 6], [26, 70, -7], [70, 66, 7], [34, 28, -4], [60, 30, 4]] as const) pen.line(x, y, x + dx, y + 3, P.sand);
  }
  pen.outline(P.ink);
}

export function drawDriveIn(pen: Pen, frame: string) {
  if (frame === 'sign') sign(pen);
  else screen(pen, frame === 'screenTorn');
}
