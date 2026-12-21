import { Palette as P } from '../../config/palette';
import { seeded, type Pen } from '../Pen';

/**
 * Comic scream bursts (El Train squishes): the user's `effects/scream.png` (a red spiky bubble, its tail pointing down);
 * this painter is only the fallback. The word goes on top of the body at `BURST_BODY`.
 */
export const BURST_FRAMES = ['burst0'] as const;
export const BURST_W = 56;
export const BURST_H = 59;
/** The middle of the bubble's body (above the tail), as a fraction of the frame. */
export const BURST_BODY = { x: 27 / 56, y: 20 / 59 };
/** Drawn this many game pixels per art pixel (3 canvas pixels: still crisp). */
export const BURST_SCALE = 1.5;
/** How wide (game px) the word may be: a little wider than the bubble's body (it runs over the edges). */
export const BURST_FIT = 76;

export function drawBurst(pen: Pen, frame: string, index: number) {
  const r = seeded(11 + index * 7);
  const cx = BURST_W / 2;
  const cy = BURST_H / 2;
  const spikes = 11 + index * 2;
  const pts: [number, number][] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + r() * 0.15;
    // long and short points, the long ones uneven; one spike shoots off (the burst's "tail")
    const out = i % 2 === 0;
    let k = out ? 0.78 + r() * 0.22 : 0.48 + r() * 0.12;
    if (out && i === 2 * ((3 + index * 4) % spikes)) k = 1.05;
    pts.push([cx + Math.cos(a) * (cx - 2) * k, cy + Math.sin(a) * (cy - 2) * k]);
  }
  const inside = (x: number, y: number) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  for (let y = 0; y < BURST_H; y++) {
    for (let x = 0; x < BURST_W; x++) {
      if (!inside(x + 0.5, y + 0.5)) continue;
      // a lighter core, darker towards the points
      const d = Math.hypot((x - cx) / cx, (y - cy) / cy);
      pen.px(x, y, d < 0.42 ? P.pink : d < 0.62 ? P.bloodLight : P.blood);
    }
  }
  void frame;
  pen.outline(P.ink);
}
