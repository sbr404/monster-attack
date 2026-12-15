import { Palette as P } from '../../config/palette';
import { seeded, type Pen } from '../Pen';

/**
 * Apartment Squish (56x48 cells, each piece standing on the bottom edge, centred): the tinies'
 * furniture (whole and wrecked), the hidden cactus, and the aim reticle. Furniture is drawn for
 * tinies shown at 2x, so a sofa is about one person long.
 */
export const FURNITURE = {
  sofa: { w: 52, h: 22, colors: [P.purple, P.dusk, P.skinDark] },
  armchair: { w: 24, h: 24, colors: [P.brick, P.brickLight, P.skinDark] },
  wardrobe: { w: 26, h: 46, colors: [P.skinDark, P.skinMid, P.brickDark] },
  fridge: { w: 22, h: 42, colors: [P.white, P.silver, P.gray] },
  bed: { w: 54, h: 20, colors: [P.glass, P.white, P.skinDark] },
  tv: { w: 30, h: 30, colors: [P.slate, P.steel, P.skinDark] },
  basket: { w: 18, h: 14, colors: [P.sand, P.skinMid, P.white] },
  plant: { w: 16, h: 28, colors: [P.monster, P.monsterLight, P.brickLight] },
} as const;
export type FurnitureKind = keyof typeof FURNITURE;
export const FURNITURE_KINDS = Object.keys(FURNITURE) as FurnitureKind[];

/**
 * The room set (one 400x232 frame: the 384x216 view plus an 8px margin all round, for the shake):
 * wallpaper, floor and rug, the hole torn in the back wall left transparent (blood only stains the
 * opaque part). In view coordinates: the floor starts at `floorTop`, the hole is the ragged oval `hole`.
 */
export const ROOM = { w: 400, h: 232, pad: 8, floorTop: 150, hole: { cx: 192, cy: 72, rx: 166, ry: 62 } } as const;

export function drawRoomFrame(pen: Pen) {
  const { w, h, pad, floorTop, hole } = ROOM;
  drawRoom(pen, w, h, floorTop + pad, { cx: hole.cx + pad, cy: hole.cy + pad, rx: hole.rx, ry: hole.ry });
}

export const APARTMENT_FRAMES = [
  ...FURNITURE_KINDS.flatMap((k) => [k, `${k}Wreck`]),
  'cactus',
  'reticle',
  'reticleHot',
  'reticleOuch',
] as const;

const W = 56;
const H = 48;
const CX = W / 2;
const BASE = H - 1;

export function drawApartment(pen: Pen, frame: string) {
  if (frame.startsWith('reticle')) return drawReticle(pen, frame);
  if (frame === 'cactus') return drawCactus(pen);
  const wreck = frame.endsWith('Wreck');
  const kind = (wreck ? frame.slice(0, -5) : frame) as FurnitureKind;
  const { w, h } = FURNITURE[kind];
  const x = Math.round(CX - w / 2);
  const y = BASE - h + 1;
  PIECES[kind](pen, x, y, w, h, wreck);
  pen.outline(P.ink);
}

type Painter = (pen: Pen, x: number, y: number, w: number, h: number, wreck: boolean) => void;

/** Knock a few ragged bites out of a wrecked piece and scatter splinters at its feet. */
function smash(pen: Pen, x: number, y: number, w: number, h: number, seed: number, chips: number[]) {
  const r = seeded(seed);
  for (let i = 0; i < 4; i++) {
    const bx = x + r() * w;
    const by = y + r() * h * 0.7;
    pen.clear(Math.round(bx - 3), Math.round(by - 2), 3 + Math.round(r() * 4), 2 + Math.round(r() * 3));
  }
  for (let i = 0; i < 6; i++) pen.rect(Math.round(x - 4 + r() * (w + 8)), BASE - Math.round(r() * 2), 1 + Math.round(r() * 2), 1, chips[i % chips.length]);
}

const PIECES: Record<FurnitureKind, Painter> = {
  sofa(pen, x, y, w, h, wreck) {
    const [main, light, leg] = FURNITURE.sofa.colors;
    if (wreck) {
      // back torn off, the seat split and sagging
      pen.rect(x, y + 10, w, h - 13, main).rect(x + 2, y + 9, 20, 4, light).rect(x + 28, y + 11, 20, 4, light);
      pen.line(x + 22, y + 9, x + 28, y + 16, P.sand, 2);
      pen.rect(x + 2, BASE - 2, 3, 3, leg).rect(x + w - 6, BASE - 1, 3, 2, leg);
      smash(pen, x, y + 9, w, h - 9, 11, [main, P.sand, leg]);
      return;
    }
    pen.rect(x, y + 2, w, 12, main).rect(x + 2, y, w - 4, 4, main).hline(x + 3, y + 1, w - 6, light);
    pen.rect(x, y + 10, 6, 9, light).rect(x + w - 6, y + 10, 6, 9, light);
    pen.rect(x + 6, y + 12, w - 12, 5, light).vline(x + CX - x, y + 12, 5, main);
    pen.rect(x + 2, y + 17, w - 4, 2, main);
    pen.rect(x + 3, BASE - 2, 3, 3, leg).rect(x + w - 6, BASE - 2, 3, 3, leg);
  },
  armchair(pen, x, y, w, h, wreck) {
    const [main, light, leg] = FURNITURE.armchair.colors;
    if (wreck) {
      pen.rect(x + 2, y + 12, w - 4, h - 15, main).rect(x + 4, y + 11, w - 10, 3, light);
      pen.rect(x + 3, BASE - 2, 3, 3, leg);
      smash(pen, x, y + 10, w, h - 10, 12, [main, light, leg]);
      return;
    }
    pen.rect(x + 3, y, w - 6, 14, main).hline(x + 4, y + 1, w - 8, light);
    pen.rect(x, y + 9, 5, 11, light).rect(x + w - 5, y + 9, 5, 11, light);
    pen.rect(x + 5, y + 13, w - 10, 5, light).rect(x + 2, y + 18, w - 4, 3, main);
    pen.rect(x + 3, BASE - 2, 3, 3, leg).rect(x + w - 6, BASE - 2, 3, 3, leg);
  },
  wardrobe(pen, x, y, w, h, wreck) {
    const [main, light, dark] = FURNITURE.wardrobe.colors;
    if (wreck) {
      // doors gone, toppled clothes rail, a hole punched through the top
      pen.rect(x, y + 6, w, h - 6, dark).rect(x + 2, y + 8, w - 4, h - 12, P.night);
      pen.hline(x + 3, y + 12, w - 6, P.gray);
      for (let i = 0; i < 4; i++) pen.rect(x + 4 + i * 5, y + 13, 4, 10 + (i % 2) * 4, [P.glass, P.pink, P.yellow, P.white][i]);
      pen.rect(x - 6, BASE - 3, 8, 3, main).rect(x + w - 1, BASE - 2, 9, 2, light);
      smash(pen, x, y + 6, w, 14, 13, [main, light]);
      return;
    }
    pen.rect(x, y, w, h - 2, main).hline(x, y, w, light).rect(x + 1, y + 2, w - 2, h - 6, main);
    pen.vline(x + w / 2, y + 3, h - 8, dark).vline(x + 1, y + 3, h - 8, light);
    pen.rect(x + w / 2 - 3, y + h / 2 - 2, 1, 4, P.yellow).rect(x + w / 2 + 2, y + h / 2 - 2, 1, 4, P.yellow);
    pen.rect(x + 2, BASE - 1, 3, 2, dark).rect(x + w - 5, BASE - 1, 3, 2, dark);
  },
  fridge(pen, x, y, w, h, wreck) {
    const [main, light, dark] = FURNITURE.fridge.colors;
    if (wreck) {
      // door hanging off, the shelves spilling
      pen.rect(x, y + 4, w, h - 4, light).rect(x + 2, y + 6, w - 4, h - 10, P.glassLight);
      for (let s = 0; s < 3; s++) pen.hline(x + 2, y + 14 + s * 9, w - 4, dark);
      pen.rect(x + 4, y + 10, 4, 4, P.monsterLight).rect(x + 11, y + 19, 5, 3, P.orange).rect(x + 5, y + 28, 6, 3, P.white);
      pen.line(x + w, y + 6, x + w + 9, y + h - 4, main, 3);
      smash(pen, x, y + 4, w, 10, 14, [P.orange, P.monsterLight, P.white]);
      return;
    }
    pen.rect(x, y, w, h, main).hline(x + 1, y + 1, w - 2, P.white).hline(x, y + 14, w, dark);
    pen.rect(x + w - 5, y + 4, 2, 7, dark).rect(x + w - 5, y + 18, 2, 10, dark).vline(x + w - 1, y + 2, h - 3, light);
    pen.rect(x + 3, y + 20, 5, 4, P.yellow).rect(x + 5, y + 4, 4, 4, P.pink);
  },
  bed(pen, x, y, w, h, wreck) {
    const [main, light, wood] = FURNITURE.bed.colors;
    if (wreck) {
      pen.rect(x, y + 8, w, h - 10, wood).rect(x + 2, y + 6, w - 10, 6, light).rect(x + 10, y + 9, w - 18, 5, main);
      pen.line(x + w - 8, y + 6, x + w + 2, BASE - 1, wood, 2);
      smash(pen, x, y + 6, w, h - 6, 15, [P.white, main, wood]);
      return;
    }
    pen.rect(x, y, 4, h, wood).rect(x + w - 3, y + 6, 3, h - 6, wood);
    pen.rect(x + 3, y + 8, w - 6, 8, light).rect(x + 4, y + 5, 10, 5, P.white);
    pen.rect(x + 16, y + 7, w - 20, 9, main).hline(x + 16, y + 7, w - 20, P.glassLight);
    pen.rect(x + 3, y + 15, w - 6, 3, wood);
  },
  tv(pen, x, y, w, h, wreck) {
    const [main, light, wood] = FURNITURE.tv.colors;
    pen.rect(x, y + 16, w, h - 16, wood).hline(x, y + 16, w, P.skinMid).rect(x + 3, y + 20, w - 6, 5, P.brickDark);
    if (wreck) {
      // screen smashed: shards and sparks
      pen.rect(x + 3, y + 4, w - 6, 12, main).rect(x + 5, y + 6, w - 10, 8, P.night);
      pen.line(x + 7, y + 6, x + 14, y + 13, P.glassLight).line(x + 14, y + 13, x + 20, y + 7, P.glassLight);
      pen.px(x + 12, y + 2, P.yellow).px(x + 17, y + 1, P.yellow);
      smash(pen, x, y + 2, w, 12, 16, [P.glassLight, P.glass]);
      return;
    }
    pen.rect(x + 2, y, w - 4, 15, main).rect(x + 4, y + 2, w - 8, 11, P.glassDark).hline(x + 5, y + 3, w - 12, light);
    pen.rect(x + 6, y + 5, 6, 4, P.glass).px(x + w - 7, y + 10, P.bloodLight);
  },
  basket(pen, x, y, w, h, wreck) {
    const [main, dark, cloth] = FURNITURE.basket.colors;
    if (wreck) {
      pen.rect(x, y + 6, w, h - 6, main).rect(x - 5, BASE - 2, 6, 2, P.pink).rect(x + w, BASE - 1, 6, 2, P.glass).rect(x + 4, y + 4, 6, 3, cloth);
      smash(pen, x, y + 6, w, h - 6, 17, [main, cloth]);
      return;
    }
    pen.rect(x + 1, y, w - 2, 4, cloth).rect(x + 4, y - 1, 5, 2, P.pink);
    pen.rect(x, y + 3, w, h - 3, main);
    for (let i = 0; i < w; i += 3) pen.vline(x + i, y + 4, h - 4, dark);
  },
  plant(pen, x, y, w, h, wreck) {
    const [leaf, light, pot] = FURNITURE.plant.colors;
    if (wreck) {
      pen.rect(x + 3, BASE - 4, 10, 4, pot).rect(x - 3, BASE - 1, 6, 1, P.skinDark).rect(x + 12, BASE - 2, 6, 2, P.skinDark);
      pen.line(x + 4, BASE - 4, x - 2, BASE - 8, leaf, 2).line(x + 10, BASE - 5, x + 16, BASE - 9, light, 2);
      smash(pen, x, BASE - 6, w, 6, 18, [pot, leaf]);
      return;
    }
    pen.rect(x + 3, y + h - 9, 10, 9, pot).hline(x + 2, y + h - 9, 12, P.peach);
    pen.ellipse(x + 8, y + 8, 6, 8, leaf).ellipse(x + 5, y + 12, 4, 5, light).ellipse(x + 11, y + 6, 3, 4, light);
    pen.vline(x + 8, y + 12, 8, leaf);
  },
};

/** A potted prickly cactus: the thing NOT to poke. */
function drawCactus(pen: Pen) {
  const x = CX - 8;
  pen.rect(x + 3, BASE - 6, 10, 6, P.brickLight).hline(x + 2, BASE - 6, 12, P.peach);
  pen.rect(x + 6, BASE - 24, 5, 18, P.monster).vline(x + 7, BASE - 23, 16, P.monsterLight);
  pen.rect(x + 1, BASE - 18, 5, 3, P.monster).rect(x + 1, BASE - 22, 3, 5, P.monster);
  pen.rect(x + 11, BASE - 15, 4, 3, P.monster).rect(x + 13, BASE - 19, 3, 5, P.monster);
  pen.px(x + 8, BASE - 26, P.pink).px(x + 9, BASE - 25, P.pink);
  pen.outline(P.ink);
  // spines stick out past the outline
  const r = seeded(21);
  for (let i = 0; i < 14; i++) pen.px(x + 1 + Math.round(r() * 15), BASE - 7 - Math.round(r() * 18), P.white);
}

/** The aim: square brackets (yellow; white when a tiny is under it; red when stunned). */
function drawReticle(pen: Pen, frame: string) {
  const c = frame === 'reticleHot' ? P.white : frame === 'reticleOuch' ? P.bloodLight : P.yellow;
  const x = CX - 7;
  const y = BASE - 13;
  for (const [ax, ay, dx, dy] of [[x, y, 1, 1], [x + 13, y, -1, 1], [x, y + 13, 1, -1], [x + 13, y + 13, -1, -1]]) {
    pen.hline(Math.min(ax, ax + dx * 3), ay, 4, c).vline(ax, Math.min(ay, ay + dy * 3), 4, c);
  }
  pen.px(CX, BASE - 6, c);
  pen.outline(P.ink);
}

/**
 * The flat seen from inside, `w` x `h`: wallpaper, a window, pictures, skirting and floorboards,
 * and the ragged hole her hand broke through the back wall (left transparent: the night, her
 * face and her hand show through it). `floorTop` is where the wall meets the floor.
 */
export function drawRoom(pen: Pen, w: number, h: number, floorTop: number, hole: { cx: number; cy: number; rx: number; ry: number }) {
  // wallpaper: soft stripes with a little pattern
  pen.rect(0, 0, w, floorTop, P.sand);
  for (let x = 0; x < w; x += 12) pen.rect(x, 0, 5, floorTop, P.peach);
  for (let y = 6; y < floorTop - 8; y += 14) for (let x = 2 + ((y / 14) % 2) * 6; x < w; x += 12) pen.px(x, y, P.dusk);
  pen.rect(0, 0, w, 6, P.white).hline(0, 6, w, P.silver);
  // a window with curtains (left) and pictures (right)
  pen.rect(40, 34, 46, 40, P.white).rect(43, 37, 40, 34, P.night).vline(63, 37, 34, P.white).hline(43, 54, 40, P.white);
  pen.px(50, 42, P.yellow).px(73, 46, P.white).px(57, 62, P.yellow);
  pen.rect(34, 30, 12, 50, P.pink).rect(80, 30, 12, 50, P.pink).hline(32, 30, 62, P.skinDark);
  for (let y = 33; y < 80; y += 4) pen.px(37, y, P.bloodLight).px(85, y, P.bloodLight);
  pen.rect(w - 92, 40, 26, 20, P.skinDark).rect(w - 90, 42, 22, 16, P.glassLight).ellipse(w - 79, 52, 6, 3, P.monster);
  pen.rect(w - 58, 50, 18, 24, P.skinDark).rect(w - 56, 52, 14, 20, P.white).ellipse(w - 49, 59, 3, 3, P.skinMid).rect(w - 52, 63, 7, 7, P.glass);
  // skirting board and floorboards
  pen.rect(0, floorTop - 4, w, 4, P.white).hline(0, floorTop - 4, w, P.silver);
  pen.rect(0, floorTop, w, h - floorTop, P.skinMid);
  for (let y = floorTop + 5, k = 0; y < h; y += 6 + k, k++) pen.hline(0, y, w, P.skinDark);
  const r = seeded(7);
  for (let y = floorTop; y < h; y += 6) for (let i = 0; i < 6; i++) pen.vline(Math.round(r() * w), y + 1, 4, P.skinDark);
  pen.rect(w / 2 - 70, floorTop + 18, 140, 18, P.dusk).rect(w / 2 - 66, floorTop + 20, 132, 14, P.purple);
  for (let x = w / 2 - 62; x < w / 2 + 62; x += 8) pen.rect(x, floorTop + 25, 4, 4, P.pink);

  // the hole: a ragged oval, broken plaster and brick around its edge
  const rnd = seeded(3);
  const n = 40;
  const jag = Array.from({ length: n }, () => 0.82 + rnd() * 0.3);
  const radius = (a: number) => {
    const t = ((a / (Math.PI * 2)) * n + n) % n;
    const i = Math.floor(t);
    const f = t - i;
    return jag[i] * (1 - f) + jag[(i + 1) % n] * f;
  };
  const inHole = (x: number, y: number, grow: number) => {
    const dx = (x - hole.cx) / hole.rx;
    const dy = (y - hole.cy) / hole.ry;
    return Math.hypot(dx, dy) < radius(Math.atan2(dy, dx)) * grow;
  };
  for (let y = hole.cy - hole.ry - 12; y < hole.cy + hole.ry + 12; y++) {
    for (let x = hole.cx - hole.rx - 12; x < hole.cx + hole.rx + 12; x++) {
      if (inHole(x, y, 1)) continue;
      if (inHole(x, y, 1.12)) pen.px(x, y, (x >> 2) % 2 === (y >> 1) % 2 ? P.brick : P.brickLight);
      else if (inHole(x, y, 1.2)) pen.px(x, y, rnd() < 0.5 ? P.white : P.concrete);
    }
  }
  // cracks running away from it
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    let x = hole.cx + Math.cos(a) * hole.rx * 1.18;
    let y = hole.cy + Math.sin(a) * hole.ry * 1.18;
    for (let s = 0; s < 14; s++) {
      x += Math.cos(a) * 2 + (rnd() - 0.5) * 2;
      y += Math.sin(a) * 2 + (rnd() - 0.5) * 2;
      if (y < floorTop - 5) pen.px(x, y, P.concreteDark);
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inHole(x, y, 1)) pen.clear(x, y, 1, 1);
}
