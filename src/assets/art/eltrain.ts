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

export const EL_END = {
  w: 136,
  h: 128,
  /** The torn-open bottom (car pixels): tinies who let go drop out between these. */
  hole: { x0: 40, x1: 96, y: 112 },
} as const;

/** Where tinies cling in the end view (car pixels, their feet / hands) and how stubborn that spot is. */
export const EL_GRIPS: { x: number; y: number; kind: 'strap' | 'pole' | 'seat' }[] = [
  { x: 30, y: 52, kind: 'strap' },
  { x: 106, y: 52, kind: 'strap' },
  { x: 54, y: 52, kind: 'strap' },
  { x: 82, y: 52, kind: 'strap' },
  { x: 48, y: 80, kind: 'pole' },
  { x: 88, y: 80, kind: 'pole' },
  { x: 48, y: 104, kind: 'pole' },
  { x: 88, y: 104, kind: 'pole' },
  { x: 20, y: 92, kind: 'seat' },
  { x: 116, y: 92, kind: 'seat' },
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

/** End-on: shell, windows, straps, poles, benches; the floor torn open in the middle. */
export function drawElEnd(pen: Pen) {
  const { w, hole } = EL_END;
  const r = seeded(11);
  // shell
  pen.rect(6, 4, w - 12, 112, BODY).rect(4, 8, w - 8, 104, BODY);
  pen.rect(12, 10, w - 24, 100, P.slate);
  pen.rect(4, 64, w - 8, 3, STRIPE);
  // side windows
  pen.rect(14, 22, 16, 26, P.night).rect(w - 30, 22, 16, 26, P.night).px(20, 30, P.yellow).px(w - 22, 38, P.white);
  // ceiling rail and straps
  pen.hline(12, 16, w - 24, P.white);
  for (const g of EL_GRIPS) if (g.kind === 'strap') pen.vline(g.x, 17, g.y - 22, P.gray).ellipse(g.x, g.y - 4, 2, 2, P.yellow);
  // poles
  for (const x of [48, 88]) pen.vline(x, 17, 96, P.white).vline(x + 1, 17, 96, P.silver);
  // benches against the walls
  pen.rect(12, 90, 18, 6, P.glassDark).rect(12, 90, 18, 2, P.glass).rect(w - 30, 90, 18, 6, P.glassDark).rect(w - 30, 90, 18, 2, P.glass);
  // floor, torn open in the middle
  pen.rect(4, 110, w - 8, 6, P.concreteDark).hline(4, 110, w - 8, P.concrete);
  for (let x = hole.x0; x < hole.x1; x++) {
    const d = Math.min(x - hole.x0, hole.x1 - x);
    const top = 108 - Math.min(4, d) + Math.round(r() * 3);
    pen.clear(x, top, 1, 128 - top);
    pen.px(x, top - 1, r() < 0.5 ? P.gray : P.concrete);
  }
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
