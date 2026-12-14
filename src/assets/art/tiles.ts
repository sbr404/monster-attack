import { Palette as P } from '../../config/palette';
import { seeded, type Pen } from '../Pen';

export const BUILDING_STYLES = ['brick', 'concrete', 'office'] as const;
export type BuildingStyle = (typeof BUILDING_STYLES)[number];

export const TILE_TYPES = ['wall', 'window', 'windowLit', 'door', 'roof'] as const;
export type TileType = (typeof TILE_TYPES)[number];

/** Number of visible damage states per tile (0 = intact, 2 = crumbling). */
export const TILE_DAMAGE_STATES = 3;

/** Frame name for a tile. */
export const tileFrame = (style: BuildingStyle, type: TileType, state: number) => `${style}_${type}_${state}`;

export const TILE_FRAMES: string[] = BUILDING_STYLES.flatMap((s) =>
  TILE_TYPES.flatMap((t) => [0, 1, 2].map((d) => tileFrame(s, t, d))),
);

const STYLE_COLORS: Record<BuildingStyle, { base: number; dark: number; light: number; trim: number }> = {
  brick: { base: P.brick, dark: P.brickDark, light: P.brickLight, trim: P.sand },
  concrete: { base: P.concrete, dark: P.concreteDark, light: P.silver, trim: P.white },
  office: { base: P.steel, dark: P.slate, light: P.gray, trim: P.silver },
};

/** Debris tint per style: the colour of chunks that fly off. */
export const STYLE_DEBRIS: Record<BuildingStyle, number[]> = {
  brick: [P.brick, P.brickDark, P.brickLight],
  concrete: [P.concrete, P.concreteDark, P.silver],
  office: [P.steel, P.slate, P.gray],
};

function wallTexture(pen: Pen, style: BuildingStyle) {
  const c = STYLE_COLORS[style];
  pen.rect(0, 0, 8, 8, c.base);
  if (style === 'brick') {
    for (let y = 1; y < 8; y += 2) pen.hline(0, y, 8, c.dark);
    for (let y = 0; y < 8; y += 2) {
      const off = (y / 2) % 2 === 0 ? 1 : 5;
      pen.px(off, y, c.dark);
      pen.px((off + 4) % 8, y, c.light);
    }
  } else if (style === 'concrete') {
    pen.hline(0, 7, 8, c.dark).vline(7, 0, 8, c.dark).px(2, 3, c.light).px(5, 5, c.dark);
  } else {
    pen.vline(0, 0, 8, c.light).vline(7, 0, 8, c.dark).hline(0, 7, 8, c.dark);
  }
}

function windowPane(pen: Pen, style: BuildingStyle, lit: boolean) {
  const c = STYLE_COLORS[style];
  if (style === 'office') {
    pen.rect(1, 0, 6, 7, lit ? P.yellow : P.glassDark);
    pen.rect(1, 0, 6, 1, c.light);
    pen.px(2, 1, lit ? P.white : P.glass).px(3, 2, lit ? P.white : P.glassLight);
    return;
  }
  pen.rect(1, 1, 6, 5, c.trim);
  pen.rect(2, 2, 4, 3, lit ? P.yellow : P.glassDark);
  pen.px(2, 2, lit ? P.white : P.glassLight).px(3, 2, lit ? P.yellow : P.glass);
  pen.hline(1, 6, 6, c.dark); // sill shadow
}

function cracks(pen: Pen, seed: number, heavy: boolean) {
  const r = seeded(seed);
  const n = heavy ? 3 : 2;
  for (let k = 0; k < n; k++) {
    let x = Math.floor(r() * 8);
    let y = Math.floor(r() * 3);
    const len = heavy ? 6 : 4;
    for (let i = 0; i < len; i++) {
      pen.px(x, y, P.ink);
      y += 1;
      x += r() < 0.5 ? -1 : 1;
    }
  }
}

export function drawTile(pen: Pen, frame: string, index: number) {
  const [style, type, stateStr] = frame.split('_') as [BuildingStyle, TileType, string];
  const state = Number(stateStr);
  const c = STYLE_COLORS[style];

  wallTexture(pen, style);
  if (type === 'window' || type === 'windowLit') windowPane(pen, style, type === 'windowLit');
  if (type === 'door') {
    pen.rect(1, 1, 6, 7, c.trim).rect(2, 2, 4, 6, P.night).px(5, 5, P.yellow);
  }
  if (type === 'roof') {
    pen.rect(0, 0, 8, 2, c.light).hline(0, 2, 8, P.ink).hline(0, 0, 8, c.trim);
  }

  if (state >= 1) {
    cracks(pen, index * 31 + 7, state >= 2);
    if (type === 'window' || type === 'windowLit') pen.px(3, 3, P.white).px(4, 4, P.white);
  }
  if (state >= 2) {
    // broken glass / exposed interior
    if (type === 'window' || type === 'windowLit') pen.rect(2, 3, 4, 2, P.night).px(2, 2, P.glassLight);
    // bite chunks out of the corners
    const r = seeded(index * 97 + 3);
    const cut = (x: number, y: number) => pen.ctx.clearRect(pen.ox + x, pen.oy + y, 1, 1);
    for (let i = 0; i < 9; i++) {
      const cx = r() < 0.5 ? Math.floor(r() * 2) : 7 - Math.floor(r() * 2);
      const cy = Math.floor(r() * 8);
      cut(cx, cy);
    }
    cut(0, 0); cut(1, 0); cut(7, 7); cut(6, 7); cut(7, 6);
    pen.px(1, 1, P.ink).px(6, 6, P.ink);
  }
}
