import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * Keyboard keycaps for the tutorial popups (32x14 cells): a square cap and a wide one (SPACE,
 * SHIFT, ALT), up and pressed, and a tick. The letter is drawn on top by the HUD (`fontInk`).
 */
export const KEY_FRAMES = ['cap', 'capDown', 'wide', 'wideDown', 'tick'] as const;
export type KeyFrame = (typeof KEY_FRAMES)[number];
/** Cap widths (px); the top face's height, and how far a pressed cap sinks. */
export const KEY_CAP_W = 11;
export const KEY_WIDE_W = 27;
export const KEY_FACE_H = 9;

export function drawKey(pen: Pen, frame: string) {
  if (frame === 'tick') {
    pen.line(2, 7, 5, 10, P.monsterLight, 2).line(5, 10, 11, 3, P.monsterLight, 2).outline(P.ink);
    return;
  }
  const w = frame.startsWith('wide') ? KEY_WIDE_W : KEY_CAP_W;
  const down = frame.endsWith('Down') ? 1 : 0;
  const side = 3 - down;
  // outline + side (the cap's depth) + top face with a highlight
  pen.rect(0, down, w, KEY_FACE_H + side + 1, P.ink);
  pen.rect(1, down + 1, w - 2, KEY_FACE_H + side - 1, P.gray);
  pen.rect(1, down + 1, w - 2, KEY_FACE_H - 1, down ? P.silver : P.white);
  pen.hline(2, down + 1, w - 4, down ? P.white : P.sand);
  pen.hline(1, down + KEY_FACE_H, w - 2, P.steel);
}
