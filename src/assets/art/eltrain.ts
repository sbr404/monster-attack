import { Palette as P } from '../../config/palette';
import { seeded, type Pen } from '../Pen';

/**
 * El Train: the train car cut open from the side (stages 1 and 2), the same car seen end-on with
 * its floor torn out (the finale), and her open mouth. Tinies are shown at 2x in here (16x24).
 */
export const EL_SIDE = {
  w: 296,
  h: 88,
  /** Top of the floor (car pixels): the tinies stand on it. */
  floor: 70,
  /** Inside walls: the far (left) end wall's inner face and the open right end, where the finger comes in. */
  left: 8,
  right: 290,
} as const;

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

/** The car cut open along its length: back wall with windows, benches, poles, the floor, the bogies. */
export function drawElSide(pen: Pen) {
  const { w, h, floor, left, right } = EL_SIDE;
  // back wall (inside)
  pen.rect(2, 2, w - 4, floor - 2, P.steel);
  pen.rect(2, 2, w - 4, 8, BODY).hline(2, 10, w - 4, P.gray);
  pen.rect(2, 40, w - 4, 3, STRIPE);
  // windows out into the night
  for (let x = 16; x < right - 30; x += 46) {
    pen.rect(x, 15, 34, 21, P.gray).rect(x + 2, 17, 30, 17, P.night);
    pen.px(x + 8, 21, P.yellow).px(x + 23, 27, P.white).px(x + 15, 31, P.yellow);
    pen.hline(x + 2, 17, 30, P.glassDark);
  }
  // benches along the back wall
  for (let x = 14; x < right - 40; x += 92) {
    pen.rect(x, 52, 60, 7, P.glassDark).rect(x, 52, 60, 2, P.glass).rect(x + 2, 59, 56, floor - 59, P.slate);
  }
  // grab poles and the ceiling rail
  pen.hline(4, 12, w - 8, P.white);
  for (let x = 84; x < right - 20; x += 92) pen.vline(x, 12, floor - 12, P.white).vline(x + 1, 12, floor - 12, P.silver);
  // end walls: the far one closed (a door), the near one open where the finger gets in
  pen.rect(0, 0, left, floor + 6, BODY).vline(left - 1, 2, floor, P.gray).rect(2, 20, 4, 40, P.gray);
  pen.rect(right, 0, w - right, 40, BODY).vline(right, 2, 38, P.gray);
  // roof and floor slab
  pen.rect(0, 0, w, 3, P.gray).hline(0, 0, w, P.ink);
  pen.rect(0, floor, w, 6, P.concreteDark).hline(0, floor, w, P.concrete).hline(0, floor + 5, w, P.ink);
  // underframe and bogies
  pen.rect(10, floor + 6, w - 20, 3, P.slate);
  for (const bx of [30, w - 70]) {
    pen.rect(bx, floor + 8, 40, 5, P.steel);
    for (const wx of [bx + 8, bx + 32]) pen.ellipse(wx, floor + 13, 5, 5, P.ink).ellipse(wx, floor + 13, 2, 2, P.gray);
  }
  pen.vline(0, 0, floor + 6, P.ink).vline(w - 1, 0, 40, P.ink);
  void h;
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
