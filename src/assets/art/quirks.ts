import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/** Fernanda's pop quirk: a squeezed tiny's head, puffed up a little more (and more purple) on every squeeze. */
export const BIGHEAD_FRAMES = ['head0', 'head1', 'head2'] as const;
export const BIGHEAD_SIZE = 15;

export function drawBigHead(pen: Pen, frame: string) {
  const k = BIGHEAD_FRAMES.indexOf(frame as (typeof BIGHEAD_FRAMES)[number]);
  const r = [2.6, 4.2, 6.2][k];
  const skin = [P.dusk, P.purple, P.purple][k];
  const c = (BIGHEAD_SIZE - 1) / 2;
  for (let y = 0; y < BIGHEAD_SIZE; y++)
    for (let x = 0; x < BIGHEAD_SIZE; x++) {
      const dx = x - c;
      const dy = y - c;
      if (dx * dx + dy * dy <= r * r) pen.px(x, y, skin);
    }
  // shine up top, and bulging eyes
  pen.px(Math.round(c - r * 0.4), Math.round(c - r * 0.55), P.pink);
  if (k > 0) pen.px(Math.round(c - r * 0.25), Math.round(c - r * 0.6), P.pink);
  const ey = Math.round(c - (k > 1 ? 1 : 0));
  const ex = k === 0 ? 1 : k === 1 ? 2 : 2;
  pen.px(c - ex, ey, P.white).px(c + ex, ey, P.white);
  if (k === 2) pen.px(c - ex, ey + 1, P.ink).px(c + ex, ey + 1, P.ink).px(c - 3, ey - 2, P.pink).px(c + 3, ey + 2, P.pink);
  pen.outline(P.ink);
}
