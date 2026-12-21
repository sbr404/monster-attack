import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * The army's placeholder art (user-editable PNGs later, layout in docs/SPRITES.md).
 * Tank (`tank` sheet, 48x24 cells, faces RIGHT, tracks on y 15-21 like the riot van's wheels): the hull frames, then the
 * gun barrel at five elevations (`gun0` level … `gun4` 40° up), each drawn in a full cell so it lies over the hull as is.
 */
export const TANK_W = 48;
export const TANK_H = 24;
export const TANK_FRAMES = ['drive0', 'drive1', 'flat', 'crumpled', 'gun0', 'gun1', 'gun2', 'gun3', 'gun4'] as const;
/** Gun elevations (degrees) of `gun0`…`gun4`, the pivot on the turret and the barrel's length (cell px, facing right). */
export const TANK_GUN = { angles: [0, 10, 20, 30, 40], pivot: { x: 27, y: 6 }, length: 17 } as const;

/** The muzzle of gun frame `i` (cell px, facing right). */
export function tankMuzzle(i: number): { x: number; y: number } {
  const a = (TANK_GUN.angles[i] * Math.PI) / 180;
  return { x: TANK_GUN.pivot.x + Math.cos(a) * TANK_GUN.length, y: TANK_GUN.pivot.y - Math.sin(a) * TANK_GUN.length };
}

export function drawTank(pen: Pen, frame: string) {
  if (frame.startsWith('gun')) {
    const i = Number(frame.slice(3));
    const m = tankMuzzle(i);
    pen.line(TANK_GUN.pivot.x, TANK_GUN.pivot.y, Math.round(m.x), Math.round(m.y), P.monsterDark, 2);
    pen.px(Math.round(m.x), Math.round(m.y), P.ink);
    pen.outline(P.ink);
    return;
  }
  if (frame === 'flat') {
    pen.rect(2, 17, 44, 3, P.monsterDark).hline(2, 20, 44, P.ink).rect(14, 15, 18, 2, P.monster);
    pen.px(10, 16, P.steel).px(30, 16, P.steel).px(38, 18, P.gray);
    pen.outline(P.ink);
    pen.px(8, 21, P.blood).px(26, 21, P.bloodLight);
    return;
  }
  if (frame === 'crumpled') {
    pen.ellipse(24, 13, 13, 7, P.monsterDark);
    pen.rect(14, 15, 20, 4, P.slate).ellipse(22, 9, 6, 3, P.monster);
    pen.line(26, 8, 37, 4, P.monsterDark, 2);
    pen.px(18, 12, P.steel).px(30, 14, P.gray).px(12, 17, P.ink);
    pen.outline(P.ink);
    return;
  }
  // tracks: a dark band with road wheels (the tread marks move between drive0 and drive1)
  pen.rect(3, 15, 42, 6, P.slate).hline(4, 21, 40, P.ink);
  const off = frame === 'drive1' ? 1 : 0;
  for (let x = 4 + off; x < 44; x += 3) pen.px(x, 15, P.steel).px(x, 20, P.steel);
  for (let k = 0; k < 6; k++) pen.ellipse(8 + k * 6.4, 18, 2.2, 2.2, P.gray).px(Math.round(8 + k * 6.4), 18, P.ink);
  // hull: sloped front, an olive slab
  pen.rect(4, 10, 40, 5, P.monsterDark).hline(5, 9, 36, P.monster).px(44, 11, P.monsterDark).px(43, 10, P.monster);
  pen.hline(6, 12, 34, P.monster).px(40, 11, P.monsterLight);
  // turret
  pen.rect(15, 4, 14, 5, P.monster).hline(16, 3, 11, P.monster).hline(16, 4, 11, P.monsterLight);
  pen.px(18, 2, P.steel).vline(18, 0, 2, P.steel); // antenna
  pen.px(20, 6, P.monsterDark).px(23, 6, P.monsterDark);
  pen.outline(P.ink);
}

/** Fortifications (`fort` sheet, 16x16 cells, standing on the bottom edge, centred): intact, battered, broken. */
export const FORT_FRAMES = ['sandbags_0', 'sandbags_1', 'sandbags_2', 'gabion_0', 'gabion_1', 'gabion_2'] as const;
export type FortKind = 'sandbags' | 'gabion';
export const FORT_KINDS: readonly FortKind[] = ['sandbags', 'gabion'];

export function drawFort(pen: Pen, frame: string) {
  const [kind, s] = frame.split('_');
  const stage = Number(s);
  if (kind === 'sandbags') {
    // two rows of fat bags (one row knocked about, then a scattered heap)
    const bag = (x: number, y: number) => pen.ellipse(x, y, 2.6, 1.6, P.sand).px(Math.round(x) - 1, y - 1, P.white).px(Math.round(x) + 1, y + 1, P.concrete);
    if (stage === 2) {
      bag(3, 14);
      bag(9, 14);
      bag(13, 13);
      pen.px(6, 15, P.concrete).px(11, 15, P.sand);
    } else {
      for (let k = 0; k < 3; k++) bag(3 + k * 5, 14);
      for (let k = 0; k < (stage ? 1 : 2); k++) bag(5.5 + k * 5, 11);
      if (!stage) bag(8, 8);
    }
    pen.outline(P.ink);
    return;
  }
  // gabion: a wire cage packed with stones (bulging, then burst open)
  if (stage === 2) {
    pen.ellipse(8, 14, 6, 2, P.concrete).px(4, 13, P.gray).px(9, 12, P.concreteDark).px(12, 14, P.gray);
    pen.line(2, 15, 6, 11, P.silver).line(10, 11, 14, 15, P.silver);
    pen.outline(P.ink);
    return;
  }
  const top = stage ? 3 : 1;
  pen.rect(2, top, 12, 16 - top, P.concrete);
  for (let y = top + 1; y < 15; y += 3) for (let x = 3 + (y % 2); x < 13; x += 3) pen.px(x, y, (x + y) % 3 ? P.gray : P.concreteDark);
  // the mesh
  for (let x = 2; x <= 14; x += 4) pen.vline(x, top, 16 - top, P.silver);
  for (let y = top; y < 16; y += 5) pen.hline(2, y, 13, P.silver);
  if (stage) pen.px(13, 6, P.ink).px(12, 7, P.ink).px(14, 12, P.gray).px(1, 14, P.gray); // torn wire, spilled stones
  pen.outline(P.ink);
}

/** Shells and rockets (`ammo` sheet, 8x8 cells, flying RIGHT, centred). */
export const AMMO_FRAMES = ['shell', 'rocket0', 'rocket1'] as const;

export function drawAmmo(pen: Pen, frame: string) {
  if (frame === 'shell') {
    pen.hline(2, 3, 4, P.yellow).hline(2, 4, 4, P.orange).px(6, 3, P.white).px(6, 4, P.yellow);
    return;
  }
  // rocket: olive tube, a flickering flame at the back
  pen.hline(2, 3, 5, P.monsterDark).hline(2, 4, 5, P.monster).px(7, 3, P.bloodLight).px(7, 4, P.blood);
  pen.px(1, frame === 'rocket0' ? 3 : 4, P.yellow).px(0, frame === 'rocket0' ? 4 : 3, P.orange);
}
