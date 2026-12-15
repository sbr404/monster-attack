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
      pen.rect(7, B - 2, 1, 3, P.skinDark);
      pen.rect(9, B - 2, 5, 3, P.silver).hline(9, B - 2, 5, P.white).px(10, B - 1, P.blood);
      return;
    }
    pen.rect(7, B - 5, 1, 6, P.skinDark);
    pen.rect(5, B - 8, 6, 3, P.silver).hline(5, B - 8, 6, P.white).hline(5, B - 5, 6, P.gray);
    pen.vline(11, B - 10, 3, P.gray).px(12, B - 10, P.blood);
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
      pen.rect(3, B - 2, 9, 3, P.navy).hline(4, B - 2, 7, P.glassDark).px(6, B - 1, P.ink).px(10, B - 1, P.white);
      return;
    }
    pen.px(5, B, P.steel).px(9, B, P.steel);
    pen.rect(4, B - 6, 6, 6, P.navy).hline(5, B - 7, 4, P.navy).hline(5, B - 6, 4, P.glassDark);
    pen.hline(5, B - 4, 3, P.ink).hline(5, B - 2, 3, P.white);
  },

  trash(pen, broken) {
    if (broken) {
      pen.rect(3, B - 3, 8, 4, P.gray).vline(6, B - 3, 4, P.steel);
      pen.rect(11, B - 1, 2, 2, P.monsterDark).px(12, B - 2, P.white);
      return;
    }
    pen.rect(5, B - 5, 6, 6, P.gray).vline(7, B - 4, 5, P.steel).vline(9, B - 4, 5, P.steel);
    pen.rect(4, B - 7, 8, 2, P.silver).px(7, B - 8, P.silver);
    pen.px(5, B - 8, P.monsterDark);
  },

  hydrant(pen, broken) {
    if (broken) {
      pen.rect(6, B - 1, 4, 2, P.blood).px(7, B - 2, P.glassLight).px(8, B - 3, P.glassLight);
      return;
    }
    pen.rect(6, B - 5, 4, 6, P.blood).vline(6, B - 5, 5, P.bloodLight);
    pen.hline(5, B, 6, P.bloodDark);
    pen.rect(6, B - 6, 4, 1, P.bloodLight).px(7, B - 7, P.blood).px(8, B - 7, P.blood);
    pen.px(5, B - 3, P.blood).px(10, B - 3, P.blood);
  },

  bench(pen, broken) {
    if (broken) {
      pen.line(2, B - 3, 7, B, P.skinDark).line(13, B - 3, 8, B, P.skinDark);
      pen.px(3, B, P.steel).px(12, B, P.steel);
      return;
    }
    pen.hline(2, B - 5, 12, P.skinMid).hline(2, B - 4, 12, P.skinDark);
    pen.hline(2, B - 2, 12, P.skinMid);
    pen.vline(3, B - 1, 2, P.steel).vline(12, B - 1, 2, P.steel).px(3, B - 3, P.steel).px(12, B - 3, P.steel);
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
