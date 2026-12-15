import { Palette as P } from '../../config/palette';
import { seeded, type Pen } from '../Pen';

/**
 * El Train: the train car cut open from the side (stages 1 and 2), the same car seen end-on with
 * its floor torn out (the finale), and her open mouth. Tinies are shown at 2x in here (16x24).
 */
export const EL_SIDE = {
  w: 184,
  h: 60,
  /** Top of the floor (car pixels): the tinies stand on it. */
  floor: 48,
  /** Inside walls: the far (left) end wall's inner face and the open right end, where the finger comes in. */
  left: 5,
  right: 180,
} as const;

/** Side car fittings that break as the finger passes them (car px): windows, grab poles, bench seats. */
export type ElBreak = { kind: 'window' | 'pole' | 'seat'; x: number; y: number; w: number; h: number };
export const EL_BREAKS: ElBreak[] = [
  ...[10, 40, 70, 100, 130, 160].map((x) => ({ kind: 'window' as const, x, y: 10, w: 22, h: 14 })),
  ...[60, 120].map((x) => ({ kind: 'pole' as const, x, y: 8, w: 1, h: EL_SIDE.floor - 8 })),
  ...[12, 72, 132].map((x) => ({ kind: 'seat' as const, x, y: 35, w: 40, h: 6 })),
];

/**
 * The finale: inside the last car, looking down its length at the torn-open far end, with her face
 * below the train seen through it. Frame px (the view plus `pad` all round, for the shake).
 */
export const EL_POV = {
  w: 424,
  h: 256,
  pad: 20,
  /** The far end (view px): the car's end ring, and the hole torn out of it (transparent). */
  far: { x0: 110, y0: 28, x1: 274, y1: 196 },
  hole: { x0: 118, y0: 36, x1: 266, y1: 190 },
} as const;

export type ElGripLayer = 'near' | 'mid' | 'far' | 'strap';
/** Where riders hang on in the POV (view px: feet, or hands for straps), how big they're drawn and which layer. */
export const EL_POV_GRIPS: { x: number; y: number; scale: number; layer: ElGripLayer }[] = [
  ...[130, 162, 222, 254].map((x) => ({ x, y: 189, scale: 3, layer: 'far' as const })),
  ...[150, 234, 192].map((x) => ({ x, y: 38, scale: 3, layer: 'strap' as const })),
  ...[92, 136, 248, 292].map((x) => ({ x, y: 200, scale: 4, layer: 'mid' as const })),
  ...[30, 78, 306, 354].map((x) => ({ x, y: 210, scale: 6, layer: 'near' as const })),
];

export const EL_MAW_FRAMES = ['open', 'gulp'] as const;

const BODY = P.silver;
const STRIPE = P.navy;

/** The car cut open along its length: back wall with windows, poles, the floor, the bogies. */
export function drawElSide(pen: Pen) {
  const { w, floor, left, right } = EL_SIDE;
  // back wall (inside)
  pen.rect(2, 2, w - 4, floor - 2, P.steel);
  pen.rect(2, 2, w - 4, 5, BODY).hline(2, 7, w - 4, P.gray);
  pen.rect(2, 27, w - 4, 2, STRIPE);
  // windows out into the night
  for (let x = 10; x < right - 12; x += 30) {
    pen.rect(x, 10, 22, 14, P.gray).rect(x + 1, 11, 20, 12, P.night);
    pen.px(x + 5, 14, P.yellow).px(x + 15, 18, P.white);
    pen.hline(x + 1, 11, 20, P.glassDark);
  }
  // bench seats along the back wall
  for (const b of EL_BREAKS) {
    if (b.kind !== 'seat') continue;
    pen.rect(b.x, b.y, b.w, b.h, P.glassDark).rect(b.x, b.y, b.w, 2, P.glass);
    pen.vline(b.x + 2, b.y + b.h, floor - b.y - b.h, P.gray).vline(b.x + b.w - 3, b.y + b.h, floor - b.y - b.h, P.gray);
  }
  // grab poles and the ceiling rail
  pen.hline(3, 8, w - 6, P.white);
  for (const x of [60, 120]) pen.vline(x, 8, floor - 8, P.white);
  // end walls: the far one closed, the near one open where the finger gets in
  pen.rect(0, 0, left, floor + 4, BODY).vline(left - 1, 2, floor, P.gray);
  pen.rect(right, 0, w - right, 20, BODY);
  // roof and floor slab
  pen.rect(0, 0, w, 2, P.gray).hline(0, 0, w, P.ink);
  pen.rect(0, floor, w, 4, P.concreteDark).hline(0, floor, w, P.concrete).hline(0, floor + 3, w, P.ink);
  // underframe and bogies
  pen.rect(6, floor + 4, w - 12, 2, P.slate);
  for (const bx of [16, w - 46]) {
    pen.rect(bx, floor + 5, 30, 3, P.steel);
    for (const wx of [bx + 6, bx + 24]) pen.ellipse(wx, floor + 8, 3, 3, P.ink).ellipse(wx, floor + 8, 1, 1, P.gray);
  }
  pen.vline(0, 0, floor + 4, P.ink).vline(w - 1, 0, 20, P.ink);
}

/** Inside the car, in perspective: ceiling, floor, side walls with windows and poles, the torn far end. */
export function drawElPov(pen: Pen) {
  const { w, h, pad, far, hole } = EL_POV;
  const r = seeded(23);
  const n = { x0: -pad, y0: -pad, x1: w - pad, y1: h - pad };
  const f = far;
  // jagged edge of the hole, per column / row
  const jagTop: number[] = [];
  const jagBot: number[] = [];
  for (let x = 0; x <= hole.x1 - hole.x0; x++) {
    jagTop.push(Math.round(r() * 4));
    jagBot.push(Math.round(r() * 3));
  }
  const jagL: number[] = [];
  const jagR: number[] = [];
  for (let y = 0; y <= hole.y1 - hole.y0; y++) {
    jagL.push(Math.round(r() * 4));
    jagR.push(Math.round(r() * 4));
  }
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const x = px - pad;
      const y = py - pad;
      if (x >= f.x0 && x < f.x1 && y >= f.y0 && y < f.y1) {
        // the far end: a ring of torn metal round the hole
        const hx = x - hole.x0;
        const hy = y - hole.y0;
        const inHole =
          hx >= jagL[Math.max(0, Math.min(jagL.length - 1, hy))] &&
          x < hole.x1 - jagR[Math.max(0, Math.min(jagR.length - 1, hy))] &&
          hy >= jagTop[Math.max(0, Math.min(jagTop.length - 1, hx))] &&
          y < hole.y1 - jagBot[Math.max(0, Math.min(jagBot.length - 1, hx))];
        if (!inHole) pen.px(px, py, (x + y) % 5 === 0 ? P.gray : P.steel);
        continue;
      }
      // which surface: the one whose edge reaches this pixel first going down the car
      const sl = (x - n.x0) / (f.x0 - n.x0);
      const st = (y - n.y0) / (f.y0 - n.y0);
      const sr = (n.x1 - x) / (n.x1 - f.x1);
      const sb = (n.y1 - y) / (n.y1 - f.y1);
      const s = Math.min(sl, st, sr, sb);
      const lerp = (a: number, b: number) => a + (b - a) * s;
      const top = lerp(n.y0, f.y0);
      const bot = lerp(n.y1, f.y1);
      const lx = lerp(n.x0, f.x0);
      const rx = lerp(n.x1, f.x1);
      const sorted = [sl, st, sr, sb].sort((a, b) => a - b);
      const seam = sorted[1] - sorted[0] < 0.012;
      let c: number;
      if (s === st) {
        const u = (x - lx) / (rx - lx);
        c = Math.abs(u - 0.5) < 0.06 ? (Math.floor(s * 12) % 2 ? P.white : P.glassLight) : s < 0.5 ? P.silver : P.gray;
      } else if (s === sb) {
        c = Math.floor(s * 10) % 3 === 0 && Math.abs(((s * 10) % 1) - 0.5) < 0.12 ? P.concrete : s < 0.5 ? P.slate : P.concreteDark;
      } else {
        // side walls: windows, a stripe, seats along the bottom
        const v = (y - top) / (bot - top);
        const win = (s > 0.12 && s < 0.42) || (s > 0.55 && s < 0.8);
        if (win && v > 0.22 && v < 0.55) c = v < 0.25 || v > 0.52 ? P.glassDark : P.night;
        else if (v > 0.58 && v < 0.62) c = P.navy;
        else if (v > 0.72 && v < 0.82) c = v < 0.74 ? P.glass : P.glassDark;
        else c = s < 0.35 ? P.silver : P.steel;
      }
      pen.px(px, py, seam ? P.ink : c);
    }
  }
  // grab poles, floor to ceiling, near and halfway down
  for (const [x, wdt] of [
    [62, 4],
    [322, 4],
    [104, 2],
    [280, 2],
  ] as const) {
    const s = wdt === 4 ? 0.15 : 0.6;
    const top = Math.round(n.y0 + (f.y0 - n.y0) * s) + pad;
    const bot = Math.round(n.y1 + (f.y1 - n.y1) * s) + pad;
    pen.rect(x + pad, top, wdt, bot - top, P.white).vline(x + pad + wdt - 1, top, bot - top, P.silver).vline(x + pad - 1, top, bot - top, P.ink).vline(x + pad + wdt, top, bot - top, P.ink);
  }
  // the ceiling rail by the far end
  pen.hline(hole.x0 + pad, f.y0 + pad - 6, hole.x1 - hole.x0, P.white);
  pen.outline(P.ink);
}

/** Her mouth wide open (drawn over the 3x portrait), and closing on a gulp. */
export function drawElMaw(pen: Pen, frame: string) {
  const open = frame === 'open';
  const ry = open ? 15 : 6;
  pen.ellipse(32, 20, 26, ry + 3, P.bloodLight);
  pen.ellipse(32, 20, 23, ry, P.ink);
  if (open) {
    pen.ellipse(32, 30, 13, 5, P.pink).ellipse(32, 29, 9, 2, P.bloodLight);
    for (let x = 14; x <= 50; x += 6) pen.rect(x, 8, 4, 4, P.white);
  } else {
    pen.hline(12, 20, 40, P.bloodDark);
  }
  pen.outline(P.ink);
}
