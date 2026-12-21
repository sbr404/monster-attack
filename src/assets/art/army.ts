import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * The army's placeholder art (user-editable PNGs later, layout in docs/SPRITES.md).
 * Tank (`tank` sheet, 48x24 cells; `vehicles/tank.png` is painted facing LEFT and mirrored at load (`facesLeft`), so in
 * the game, and in this fallback painter, it faces RIGHT): the hull frames, then the gun barrel at two elevations
 * (`gun0` level, `gun1` 20° up). A barrel cell holds the barrel with its back end (the pivot) at `TANK_GUN.back`; the
 * game shifts it by `pivot.x - back.x` so that end sits on the turret at `pivot`.
 */
export const TANK_W = 48;
export const TANK_H = 24;
export const TANK_FRAMES = ['drive0', 'flat', 'crumpled', 'gun0', 'gun1'] as const;
/** Gun elevations (degrees) of `gun0` / `gun1`, the pivot on the turret (hull cell px), the barrel's back end in its own
 * cell, and its length (px, facing right). */
export const TANK_GUN = { angles: [0, 20], pivot: { x: 35.5, y: 8.5 }, back: { x: 0.5, y: 8.5 }, length: 20 } as const;
/** How far right of the hull's cell the barrel cell is drawn (facing right). */
export const TANK_GUN_SHIFT = TANK_GUN.pivot.x - TANK_GUN.back.x;

/** The muzzle of gun frame `i` (cell px, facing right). */
export function tankMuzzle(i: number): { x: number; y: number } {
  const a = (TANK_GUN.angles[i] * Math.PI) / 180;
  return { x: TANK_GUN.pivot.x + Math.cos(a) * TANK_GUN.length, y: TANK_GUN.pivot.y - Math.sin(a) * TANK_GUN.length };
}

export function drawTank(pen: Pen, frame: string) {
  if (frame.startsWith('gun')) {
    const i = Number(frame.slice(3));
    const m = tankMuzzle(i);
    const bx = Math.round(TANK_GUN.back.x), by = Math.round(TANK_GUN.back.y);
    const mx = Math.round(m.x - TANK_GUN_SHIFT), my = Math.round(m.y);
    pen.line(bx, by, mx, my, P.monsterDark, 2);
    pen.px(mx, my, P.ink);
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
  const off = 0;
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

/**
 * The APC (`apc` sheet, 48x24 cells, faces RIGHT, wheels on y 17-22): an eight-wheeled troop carrier with an
 * auto-cannon on top. `fire0` is `drive0` with the muzzle flash at `APC_GUN`. `vehicles/apc.png` is painted facing LEFT
 * and mirrored at load (`facesLeft`), like the tank.
 */
export const APC_FRAMES = ['drive0', 'fire0', 'flat', 'crumpled'] as const;
export const APC_GUN = { x: 45, y: 4 } as const;

export function drawApc(pen: Pen, frame: string) {
  if (frame === 'flat') {
    pen.rect(2, 18, 44, 3, P.monsterDark).hline(2, 21, 44, P.ink).rect(16, 16, 14, 2, P.monster);
    for (let k = 0; k < 4; k++) pen.px(7 + k * 11, 20, P.gray);
    pen.outline(P.ink);
    pen.px(10, 22, P.blood).px(30, 22, P.bloodLight);
    return;
  }
  if (frame === 'crumpled') {
    pen.ellipse(24, 14, 13, 7, P.monsterDark).ellipse(21, 11, 7, 3, P.monster);
    pen.line(27, 9, 37, 6, P.slate, 1);
    pen.ellipse(15, 19, 2, 2, P.ink).ellipse(31, 19, 2, 2, P.ink).px(22, 13, P.steel);
    pen.outline(P.ink);
    return;
  }
  const odd = frame.endsWith('1');
  // hull: a long slab, sloped nose (right) and a hatch at the back
  pen.rect(3, 9, 40, 9, P.monsterDark).hline(4, 8, 36, P.monster).hline(4, 10, 36, P.monster);
  pen.line(40, 8, 45, 13, P.monsterDark, 2).px(44, 14, P.monsterDark).vline(45, 13, 4, P.monsterDark);
  pen.rect(6, 11, 4, 4, P.slate).px(7, 12, P.steel); // the troop hatch
  for (let x = 14; x < 36; x += 6) pen.rect(x, 11, 3, 2, P.ink).px(x, 11, P.glass); // vision slits
  pen.hline(4, 17, 40, P.ink);
  // the auto-cannon turret
  pen.rect(20, 4, 10, 4, P.monster).hline(21, 3, 8, P.monsterLight).hline(29, 5, 15, P.slate).px(44, 5, P.ink);
  pen.vline(22, 0, 3, P.steel);
  // eight wheels (four a side, the far ones darker)
  for (let k = 0; k < 4; k++) {
    const x = 8 + k * 10.5;
    pen.ellipse(x, 19, 2.8, 2.8, P.ink).px(Math.round(x), 19, P.gray);
    pen.px(Math.round(x) + (odd ? 1 : -1), odd ? 18 : 20, P.steel);
  }
  pen.outline(P.ink);
  if (frame.startsWith('fire')) pen.rect(45, 4, 2, 3, P.yellow).px(47, 5, P.orange).px(46, 3, P.white);
}

/** Fortifications: the bunker is the only one now. */
export type FortKind = 'bunker';
export const FORT_KINDS: readonly FortKind[] = ['bunker'];

/**
 * A defense line's fortification (`bunker` sheet, `public/sprites/props/bunker.png`, 144x32 cells): concrete barriers,
 * sandbags, wire and a tank trap in one; `bunker_0` whole, `bunker_1` battered (from half its hits). Soldiers stand in
 * front of it. This painter is only the fallback.
 */
export const BUNKER_FRAMES = ['bunker_0', 'bunker_1'] as const;
export const BUNKER_W = 144;
export const BUNKER_H = 32;

export function drawBunker(pen: Pen, frame: string) {
  const hurt = frame.endsWith('1');
  // the concrete barriers, sandbags heaped at their feet
  for (let k = 0; k < 3; k++) {
    const x = 28 + k * 34;
    const top = hurt && k === 1 ? 18 : 12;
    pen.rect(x, top, 30, 30 - top, P.concrete).hline(x, top, 30, P.white).hline(x, 24, 30, P.monster);
  }
  for (let x = 4; x < 138; x += 7) pen.ellipse(x, 28, 3.5, 2.2, P.sand).px(x - 1, 27, P.white);
  if (!hurt) for (let x = 30; x < 128; x += 4) pen.px(x, 10, P.silver).px(x + 1, 9, P.silver);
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
