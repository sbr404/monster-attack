import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * Street clutter: 16x40 cells, bottom-aligned on the sidewalk (row 39 = the street line).
 * Each kind has `_0` (standing) and `_1` (wrecked). The pine's `_1` is its stump: the tree
 * itself topples as a rotated copy of `_0`.
 */
export const CLUTTER_KINDS = ['pine', 'fence', 'postbox', 'lamp', 'mailbox', 'trash', 'hydrant', 'bench'] as const;
export type ClutterKind = (typeof CLUTTER_KINDS)[number];
export const CLUTTER_FRAMES: string[] = CLUTTER_KINDS.flatMap((k) => [`${k}_0`, `${k}_1`]);

/** Colours of the bits that fly off each kind when it breaks. */
export const CLUTTER_DEBRIS: Record<ClutterKind, readonly number[]> = {
  pine: [P.monsterDark, P.monster, P.skinDark],
  fence: [P.white, P.white, P.silver],
  postbox: [P.silver, P.gray, P.blood],
  lamp: [P.steel, P.gray, P.glassLight],
  mailbox: [P.navy, P.glassDark, P.white],
  trash: [P.steel, P.gray, P.monsterDark],
  hydrant: [P.blood, P.bloodLight, P.bloodDark],
  bench: [P.skinDark, P.skinMid, P.steel],
};

const B = 39; // street line

export function drawClutter(pen: Pen, frame: string) {
  const [kind, s] = frame.split('_') as [ClutterKind, string];
  const broken = s === '1';
  DRAW[kind](pen, broken);
  pen.outline(P.ink);
}

const DRAW: Record<ClutterKind, (pen: Pen, broken: boolean) => void> = {
  pine(pen, broken) {
    if (broken) {
      pen.rect(6, B - 4, 4, 5, P.skinDark).hline(6, B - 4, 4, P.sand).px(7, B - 5, P.sand).px(9, B - 5, P.skinDark);
      return;
    }
    pen.rect(7, B - 7, 2, 8, P.skinDark).vline(7, B - 7, 8, P.brickDark);
    // three tiers of branches, wider towards the bottom
    const tiers: [number, number, number][] = [
      [3, 12, 4],
      [10, 22, 6],
      [18, 33, 7],
    ];
    for (const [y0, y1, w] of tiers) {
      for (let y = y0; y <= y1; y++) {
        const half = Math.round(((y - y0) / (y1 - y0)) * w) + (y0 === 3 ? 0 : 2);
        pen.hline(8 - half, y, half * 2, P.monster);
        pen.px(8 - half, y, P.monsterDark).px(8 + half - 1, y, P.monsterDark);
        if ((y + y0) % 3 === 0) pen.px(8 - Math.max(1, half - 2), y, P.monsterLight);
      }
      pen.hline(8 - w - 2, y1, (w + 2) * 2, P.monsterDark);
    }
    pen.px(7, 2, P.monster).px(8, 2, P.monster);
  },

  fence(pen, broken) {
    if (broken) {
      // pickets knocked flat, a couple of stubs left standing
      pen.rect(0, B - 1, 16, 2, P.white).hline(0, B - 1, 16, P.silver);
      pen.rect(3, B - 3, 6, 2, P.white).rect(10, B - 4, 2, 4, P.white).rect(1, B - 5, 2, 5, P.white);
      return;
    }
    pen.hline(0, B - 7, 16, P.silver).hline(0, B - 3, 16, P.silver);
    for (let x = 1; x < 16; x += 4) {
      pen.rect(x, B - 9, 2, 10, P.white);
      pen.px(x, B - 10, P.white);
      pen.vline(x + 1, B - 8, 9, P.silver);
    }
  },

  postbox(pen, broken) {
    if (broken) {
      pen.rect(7, B - 4, 2, 5, P.skinDark).px(7, B - 5, P.sand);
      pen.rect(9, B - 4, 7, 5, P.silver).hline(9, B - 4, 7, P.white).rect(10, B - 3, 1, 3, P.blood);
      return;
    }
    pen.rect(7, B - 12, 2, 13, P.skinDark);
    pen.rect(3, B - 18, 10, 6, P.silver).hline(4, B - 19, 8, P.silver).hline(4, B - 18, 8, P.white);
    pen.vline(3, B - 17, 5, P.gray).hline(3, B - 12, 10, P.gray);
    pen.rect(13, B - 22, 1, 6, P.gray).rect(13, B - 22, 2, 2, P.blood);
  },

  lamp(pen, broken) {
    if (broken) {
      pen.rect(5, B - 2, 6, 3, P.steel).vline(7, B - 16, 14, P.gray).vline(8, B - 16, 14, P.steel);
      pen.line(7, B - 16, 1, B - 29, P.gray, 2);
      pen.rect(0, B - 31, 3, 2, P.yellow);
      return;
    }
    pen.rect(5, B - 2, 6, 3, P.steel).hline(5, B - 2, 6, P.gray);
    pen.vline(7, 4, B - 5, P.gray).vline(8, 4, B - 5, P.steel);
    pen.hline(7, 3, 6, P.gray).hline(8, 4, 5, P.steel);
    pen.rect(11, 5, 4, 2, P.yellow).hline(11, 5, 4, P.white);
  },

  mailbox(pen, broken) {
    if (broken) {
      pen.rect(1, B - 5, 14, 6, P.navy).hline(2, B - 6, 12, P.navy).hline(2, B - 5, 12, P.glassDark);
      pen.hline(4, B - 3, 6, P.ink).rect(10, B - 3, 3, 2, P.white);
      return;
    }
    pen.rect(4, B - 2, 2, 3, P.steel).rect(10, B - 2, 2, 3, P.steel);
    pen.rect(3, B - 14, 10, 12, P.navy).hline(4, B - 15, 8, P.navy).hline(4, B - 14, 8, P.glassDark);
    pen.vline(3, B - 13, 11, P.glassDark);
    pen.hline(5, B - 11, 6, P.ink).rect(5, B - 7, 6, 2, P.white);
  },

  trash(pen, broken) {
    if (broken) {
      pen.rect(2, B - 6, 11, 7, P.gray).vline(5, B - 6, 7, P.steel).vline(9, B - 6, 7, P.steel);
      pen.rect(12, B - 6, 2, 7, P.slate);
      pen.rect(13, B - 2, 3, 3, P.monsterDark).px(14, B - 3, P.white);
      return;
    }
    pen.rect(4, B - 11, 8, 12, P.gray).vline(6, B - 10, 10, P.steel).vline(9, B - 10, 10, P.steel);
    pen.rect(3, B - 13, 10, 2, P.silver).rect(7, B - 14, 2, 1, P.silver);
    pen.px(5, B - 14, P.monsterDark).px(11, B - 14, P.white);
  },

  hydrant(pen, broken) {
    if (broken) {
      pen.rect(5, B - 3, 6, 4, P.blood).hline(5, B - 3, 6, P.bloodDark).rect(6, B - 4, 4, 1, P.glassLight);
      return;
    }
    pen.rect(5, B - 9, 6, 10, P.blood).vline(6, B - 9, 9, P.bloodLight);
    pen.rect(4, B - 1, 8, 2, P.bloodDark);
    pen.rect(5, B - 11, 6, 2, P.bloodLight).rect(7, B - 12, 2, 1, P.blood);
    pen.rect(3, B - 7, 2, 2, P.blood).rect(11, B - 7, 2, 2, P.blood);
  },

  bench(pen, broken) {
    if (broken) {
      pen.line(0, B - 6, 7, B, P.skinDark, 2).line(15, B - 6, 8, B, P.skinDark, 2);
      pen.rect(2, B - 1, 2, 2, P.steel).rect(12, B - 1, 2, 2, P.steel);
      return;
    }
    pen.rect(1, B - 9, 14, 2, P.skinDark).hline(1, B - 9, 14, P.skinMid);
    pen.rect(1, B - 5, 14, 2, P.skinDark).hline(1, B - 5, 14, P.skinMid);
    pen.rect(2, B - 3, 2, 4, P.steel).rect(12, B - 3, 2, 4, P.steel).vline(2, B - 7, 2, P.steel).vline(13, B - 7, 2, P.steel);
  },
};

/** The hot dog cart (32x24, a parked vehicle: frames drive0, drive1, flat, crumpled). */
export const HOTDOG_FRAMES = ['drive0', 'drive1', 'flat', 'crumpled'] as const;

export function drawHotdog(pen: Pen, frame: string) {
  const stripes = (x: number, y: number, w: number, h: number) => {
    for (let i = 0; i < w; i++) pen.vline(x + i, y, h, Math.floor(i / 3) % 2 ? P.yellow : P.bloodLight);
  };
  const sausage = (x: number, y: number) => {
    pen.rect(x, y, 10, 3, P.sand).rect(x + 1, y, 8, 2, P.peach).hline(x + 1, y, 8, P.orange);
    for (let i = 0; i < 8; i += 2) pen.px(x + 1 + i, y + (i % 4 ? 1 : 0), P.yellow);
  };
  if (frame === 'flat') {
    pen.rect(2, 20, 28, 3, P.silver).hline(2, 20, 28, P.white);
    stripes(4, 19, 22, 1);
    sausage(12, 21);
  } else if (frame === 'crumpled') {
    pen.ellipse(16, 18, 7, 5, P.silver).rect(11, 15, 10, 3, P.white);
    stripes(10, 13, 12, 2);
    sausage(17, 18);
  } else {
    // umbrella
    pen.vline(15, 4, 9, P.gray);
    stripes(6, 2, 20, 2);
    pen.hline(8, 1, 16, P.yellow).hline(11, 0, 10, P.bloodLight);
    // cart
    pen.rect(5, 12, 22, 8, P.silver).hline(5, 12, 22, P.white).hline(5, 19, 22, P.gray);
    pen.rect(4, 11, 24, 1, P.steel);
    sausage(11, 14);
    pen.rect(27, 14, 3, 1, P.steel);
    // wheels
    const ph = frame === 'drive1' ? 1 : 0;
    for (const wx of [9, 22]) pen.rect(wx - 2, 20, 4, 4, P.ink).px(wx - 1 + ph, 21, P.gray);
  }
  pen.outline(P.ink);
}

/** The ice cream truck (40x24, a parked vehicle like the cart: drive0, drive1, flat, crumpled). */
export const ICECREAM_FRAMES = ['drive0', 'drive1', 'flat', 'crumpled'] as const;

export function drawIcecream(pen: Pen, frame: string) {
  const scoops = (x: number, y: number) => pen.rect(x, y, 3, 2, P.pink).rect(x + 3, y, 3, 2, P.monsterLight).rect(x + 6, y, 3, 2, P.skinDark);
  if (frame === 'flat') {
    pen.rect(1, 19, 38, 4, P.white).hline(1, 19, 38, P.monsterLight).hline(1, 22, 38, P.silver);
    scoops(14, 20);
  } else if (frame === 'crumpled') {
    pen.ellipse(20, 17, 9, 6, P.white).rect(14, 14, 12, 2, P.monsterLight);
    scoops(16, 18);
    pen.rect(25, 10, 3, 4, P.sand).rect(24, 8, 5, 2, P.pink);
  } else {
    // the cone on the roof
    pen.rect(18, 4, 4, 4, P.sand).px(19, 8, P.sand).px(20, 8, P.sand).hline(18, 5, 4, P.orange);
    pen.ellipse(20, 2, 3, 2, P.pink).px(19, 1, P.white);
    // box body + cab
    pen.rect(3, 9, 26, 11, P.white).hline(3, 9, 26, P.silver);
    pen.rect(29, 12, 9, 8, P.white).rect(30, 13, 5, 3, P.glassLight).hline(29, 12, 9, P.silver);
    pen.rect(3, 17, 35, 2, P.monsterLight).hline(3, 19, 35, P.monster);
    // serving window with an awning and the menu
    pen.rect(8, 11, 14, 5, P.navy).hline(7, 10, 16, P.pink);
    for (let x = 8; x < 22; x += 2) pen.px(x, 10, P.white);
    scoops(10, 13);
    pen.rect(24, 11, 3, 4, P.yellow);
    const ph = frame === 'drive1' ? 1 : 0;
    for (const wx of [9, 32]) pen.rect(wx - 2, 20, 5, 4, P.ink).px(wx - 1 + ph, 21, P.gray);
  }
  pen.outline(P.ink);
}
