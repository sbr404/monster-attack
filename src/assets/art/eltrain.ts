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

/** `side.png` (free-form): the car's shell, one bench and one stretch of front railing (ceiling rail, handles, pole). */
export const EL_SIDE_FRAMES = ['main', 'bench', 'rail'] as const;
export const EL_SIDE_RECTS = { main: [0, 0, 184, 60], bench: [12, 87, 40, 21], rail: [0, 128, 59, 40] } as const;
/** Where the pieces go (car px, top-left): benches against the back wall (behind the riders), the railing in front of everyone. */
export const EL_BENCHES = [15, 74, 133].map((x) => ({ x, y: 27 }));
export const EL_RAILS = [6, 65, 124].map((x) => ({ x, y: 8 }));
/** The pole in a rail piece starts at this x (piece px): a snapped pole crops the piece there. */
export const EL_RAIL_POLE = 55;

/** `crushed.png`: the side car squeezed between cars, two 184x60 frames (it swaps to the second on the last squeezes). */
export const EL_CRUSHED_FRAMES = ['crushed0', 'crushed1'] as const;

/** Placeholder crushed car: a blood-soaked crumple, narrower in the second frame. */
export function drawElCrushed(pen: Pen, frame: string) {
  const r = seeded(frame.length * 3 + (frame === 'crushed1' ? 5 : 0));
  const inset = frame === 'crushed1' ? 22 : 6;
  const top = frame === 'crushed1' ? 18 : 8;
  for (let y = top; y < 54 - (top - 8) / 2; y++)
    for (let x = inset; x < EL_SIDE.w - inset; x++) {
      if (r() < 0.08) continue;
      pen.px(x, y, r() < 0.5 ? P.blood : r() < 0.5 ? P.bloodDark : P.steel);
    }
}

/** Side car fittings that break as the finger passes them (car px): windows, grab poles, bench seats. */
/** Each is also where its broken sprite goes (its box in `breaks.png`, top-left at x, y); `at` is its bench / rail piece. */
export type ElBreak = { kind: 'window' | 'pole' | 'seat'; x: number; y: number; w: number; h: number; at?: number };
export const EL_BREAKS: ElBreak[] = [
  ...[6, 41, 76, 111, 146].map((x) => ({ kind: 'window' as const, x, y: 9, w: 32, h: 19 })),
  ...EL_RAILS.slice(0, 2).map((r, at) => ({ kind: 'pole' as const, x: r.x + EL_RAIL_POLE - 3, y: 14, w: 11, h: 35, at })),
  ...EL_BENCHES.map((b, at) => ({ kind: 'seat' as const, x: b.x, y: 25, w: 41, h: 23, at })),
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

/** The riders: `public/sprites/eltrain/riders.png`, a strip of 128x128 people (feet on the bottom edge), shrunk at load by each of these factors into `elRiders<n>`. */
export const EL_RIDER_CELL = 128;
export const EL_RIDER_COUNT = 8;
/** The finale's back rows: 95% (mid) and 90% (far) of the near riders' size. */
export const EL_RIDER_MID = 1.05;
export const EL_RIDER_FAR = 1.11;
export const EL_RIDER_SIZES = [1, EL_RIDER_MID, EL_RIDER_FAR, 2, 3, 4] as const;

export type ElGripLayer = 'near' | 'mid' | 'far';
/** Where riders hang on in the POV (view px, their feet), which layer, and the rider art's shrink factor there (`elRiders<n>`). */
export const EL_POV_GRIPS: { x: number; y: number; n: number; layer: ElGripLayer }[] = [
  ...[128, 150, 236, 258].map((x) => ({ x, y: 190, n: EL_RIDER_FAR, layer: 'far' as const })),
  ...[96, 132, 252, 288].map((x) => ({ x, y: 202, n: EL_RIDER_MID, layer: 'mid' as const })),
  ...[22, 66, 110, 274, 318, 362].map((x) => ({ x, y: 214, n: 1 as const, layer: 'near' as const })),
  // a second row of each, a little further back
  ...[118, 139, 247, 268].map((x) => ({ x, y: 186, n: EL_RIDER_FAR, layer: 'far' as const })),
  ...[110, 150, 234, 274].map((x) => ({ x, y: 196, n: EL_RIDER_MID, layer: 'mid' as const })),
  ...[44, 88, 296, 340].map((x) => ({ x, y: 208, n: 1 as const, layer: 'near' as const })),
].sort((a, b) => a.y - b.y); // back to front: the draw order

export const EL_MAW_FRAMES = ['open', 'gulp'] as const;

/** The side car's broken fittings: their boxes in `breaks.png` (the fallback draws 40x40 cells). */
export const EL_BREAK_CELL = 40;
export const EL_BREAK_FRAMES = ['window', 'pole', 'seat'] as const;
export const EL_BREAK_RECTS = { window: [0, 0, 32, 19], pole: [32, 0, 11, 35], seat: [44, 12, 41, 23] } as const;

/** The street model (`station.png`, free-form): a car, a crushed car, the track deck and a pillar, whole and broken. */
export const EL_STATION_CELL = { w: 57, h: 100 };
export const EL_STATION_FRAMES = ['car', 'wreck', 'pillar', 'deck', 'deckBroken', 'pillarBroken', 'deckEnd'] as const;
export const EL_STATION_RECTS = {
  car: [0, 0, 50, 24],
  wreck: [52, 1, 31, 21],
  deck: [0, 31, 52, 7],
  deckBroken: [0, 47, 57, 17],
  pillar: [84, 0, 25, 100],
  pillarBroken: [110, 45, 25, 55],
  /** The track's right end (a signal post on top; mirrored for the left end). Its deck is `DECK_END_Y` px down. */
  deckEnd: [0, 71, 55, 17],
} as const;
export const DECK_END_Y = 8;
export const EL_STREET_CAR = { w: 50, h: 24 };

const BODY = P.silver;
const STRIPE = P.navy;

/** The car cut open along its length: back wall with windows, the floor, the bogies; a bench; a stretch of railing. */
export function drawElSide(pen: Pen, frame: string) {
  const { w, floor, left, right } = EL_SIDE;
  if (frame === 'bench') {
    pen.rect(0, 0, 40, 14, P.glassDark).rect(0, 0, 40, 2, P.glass);
    pen.vline(2, 14, 7, P.gray).vline(37, 14, 7, P.gray);
    return;
  }
  if (frame === 'rail') {
    pen.hline(0, 1, 59, P.white);
    for (const x of [17, 31, 45]) pen.vline(x, 2, 3, P.orange);
    pen.rect(EL_RAIL_POLE + 1, 1, 2, 39, P.orange);
    return;
  }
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
/** Bits stuck to the finger (`scraps.png`, 8x8 cells): torn cloth (white / grey, tinted to the riders' colours), then gore in its own colours. */
export const EL_CLOTH_FRAMES = ['scrap0', 'scrap1', 'scrap2', 'scrap3', 'scrap4', 'scrap5'] as const;
export const EL_GORE_FRAMES = ['skull', 'eye', 'bone'] as const;
export const EL_SCRAP_FRAMES = [...EL_CLOTH_FRAMES, ...EL_GORE_FRAMES] as const;

/** Placeholder bit: a small torn white patch (gore: a red blob). */
export function drawElScrap(pen: Pen, frame: string) {
  const r = seeded(frame.charCodeAt(frame.length - 1) * 13);
  if (!frame.startsWith('scrap')) {
    pen.rect(2, 2, 4, 4, P.white).px(3, 3, P.ink).px(5, 4, P.blood);
    return;
  }
  for (let y = 2; y < 6; y++) for (let x = 1; x < 7; x++) if (r() < 0.75) pen.px(x, y, P.white);
}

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

/** Broken fittings, drawn over the side car where the finger passed. */
export function drawElBreak(pen: Pen, frame: string) {
  const r = seeded(frame.length * 7);
  if (frame === 'window') {
    // the frame stays, the glass is gone but for jagged bits round the edge
    pen.rect(1, 0, 22, 14, P.gray).rect(2, 1, 20, 12, P.night);
    for (let x = 2; x < 22; x++) {
      const t = Math.round(r() * 3);
      const b = Math.round(r() * 2);
      if (t) pen.vline(x, 1, t, x % 3 ? P.glassLight : P.glass);
      if (b) pen.vline(x, 13 - b, b, P.glass);
    }
  } else if (frame === 'pole') {
    // snapped in two, bent stubs
    const h = EL_SIDE.floor - 8;
    pen.vline(1, 0, 7, P.white).px(2, 7, P.white).px(2, 8, P.silver);
    pen.vline(0, 7, h - 7, P.steel).vline(1, 7, h - 7, P.steel).vline(2, 9, h - 9, P.steel);
    pen.vline(1, h - 6, 6, P.white).px(0, h - 7, P.white).px(0, h - 8, P.silver);
    pen.rect(0, 19, 3, 2, P.navy);
  } else {
    // a bench split down the middle, its halves sagging
    pen.rect(1, 0, 40 - 2, 6, P.steel);
    pen.rect(1, 1, 12, 5, P.glassDark).rect(1, 1, 12, 2, P.glass);
    pen.rect(27, 2, 12, 4, P.glassDark).rect(27, 2, 12, 1, P.glass);
    for (let x = 13; x < 17; x++) pen.px(x, 2 + ((r() * 4) | 0), P.glassDark);
    for (let x = 24; x < 27; x++) pen.px(x, 3 + ((r() * 3) | 0), P.glassDark);
    pen.vline(3, 6, 7, P.gray).vline(36, 6, 7, P.gray);
  }
}

/** The elevated train on the street: a car, a crushed car, a pillar, a track deck piece. */
export function drawElStation(pen: Pen, frame: string) {
  const { w, h } = EL_STREET_CAR;
  if (frame === 'car') {
    pen.rect(1, 1, w - 2, h - 1, BODY);
    pen.hline(1, 1, w - 2, P.white).rect(1, h - 10, w - 2, 2, STRIPE);
    for (let x = 4; x < w - 8; x += 11) pen.rect(x, 4, 8, 6, P.night).px(x + 2, 6, P.yellow);
    pen.rect(w - 9, 4, 5, h - 6, P.gray).rect(w - 8, 5, 3, 5, P.night);
    pen.rect(2, h - 3, w - 4, 2, P.slate);
    pen.outline(P.ink);
  } else if (frame === 'wreck') {
    // crumpled into a ball: folds of body, stripe and window, dripping
    const r = seeded(5);
    pen.ellipse(15, 11, 14, 9, BODY);
    for (let i = 0; i < 9; i++) {
      const x = 4 + ((r() * 22) | 0);
      const y = 4 + ((r() * 12) | 0);
      pen.line(x, y, x + 4 + ((r() * 4) | 0), y + ((r() * 5) | 0) - 2, [P.gray, STRIPE, P.night, P.white][i % 4]);
    }
    pen.rect(6, 17, 3, 3, P.blood).rect(19, 18, 4, 2, P.bloodDark).px(12, 19, P.blood);
    pen.outline(P.ink);
  } else if (frame === 'pillar' || frame === 'pillarBroken') {
    const [, , pw, ph] = EL_STATION_RECTS[frame];
    for (const x of [2, 14]) {
      pen.rect(x, 0, 9, ph - 3, P.slate).vline(x + 1, 0, ph - 3, P.steel).vline(x + 8, 0, ph - 3, P.ink);
      for (let y = 8; y < ph; y += 16) pen.hline(x, y, 9, P.navy);
    }
    pen.rect(0, ph - 3, pw, 3, P.gray);
    if (frame === 'pillarBroken') pen.clear(0, 0, pw, 4);
  } else if (frame === 'deckEnd') {
    pen.rect(0, 8, 52, 7, P.steel).hline(0, 8, 52, P.gray).rect(50, 9, 3, 6, P.steel).vline(44, 1, 7, P.ink).rect(43, 1, 3, 2, P.ink).outline(P.ink);
  } else if (frame === 'deckBroken') {
    pen.line(0, 2, 20, 4, P.steel, 4).line(20, 4, 40, 13, P.steel, 4).line(40, 13, 56, 12, P.steel, 3).outline(P.ink);
  } else {
    pen.rect(0, 0, 52, 6, P.steel).hline(0, 0, 52, P.gray).hline(0, 5, 52, P.ink);
    for (let x = 3; x < 52; x += 8) pen.px(x, 3, P.gray);
  }
}
