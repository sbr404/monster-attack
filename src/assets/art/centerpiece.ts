import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * Each level's centerpiece (a statue on the town square, …): whole and toppled, one 48x64 cell each, standing on the
 * cell's bottom edge, centred. Placeholders until the PNG (`public/sprites/props/centerpiece.png`) arrives.
 */
export const CENTERPIECE_KINDS = ['statue', 'chemplant', 'stadium', 'hospital'] as const;
export type CenterpieceKind = (typeof CENTERPIECE_KINDS)[number];
/** The `centerpiece` sheet's frames (the small ones; the chemical plant has its own `chemplant` sheet). */
export const CENTERPIECE_FRAMES: string[] = ['statue_0', 'statue_1', 'statueLoose'];
/** `statueLoose`: the statue alone, off its plinth (picked up, thrown, squeezed: a `Vehicle` of model 'statue'). Its feet
 * are on y 56 of the cell, the waist (where her fist holds it) about y 34. */
export const STATUE_LOOSE = { feet: 56, waist: 34, top: 13 };
export const CENTERPIECE_W = 48;
export const CENTERPIECE_H = 64;

/** Hit box (width, height above the street) and the colours of the bits that fly off. */
export const CENTERPIECE_SIZE: Record<CenterpieceKind, { w: number; h: number }> = { statue: { w: 38, h: 59 }, chemplant: { w: 138, h: 104 }, stadium: { w: 200, h: 100 }, hospital: { w: 146, h: 100 } };
export const CENTERPIECE_DEBRIS: Record<CenterpieceKind, readonly number[]> = {
  statue: [P.monsterDark, P.monster, P.concrete, P.concreteDark],
  chemplant: [P.silver, P.gray, P.white, P.steel, P.concrete],
  stadium: [P.concrete, P.concreteDark, P.blood, P.white, P.silver],
  hospital: [P.white, P.silver, P.sand, P.glass, P.blood],
};
/** Its sheet, and how many damage stages it has (frames `<kind>_0` whole … `<kind>_<stages>` wrecked). */
export const CENTERPIECE_SPEC: Record<CenterpieceKind, { sheet: string; stages: number }> = {
  statue: { sheet: 'centerpiece', stages: 1 },
  chemplant: { sheet: 'chemplant', stages: 3 },
  stadium: { sheet: 'stadium', stages: 3 },
  hospital: { sheet: 'hospital', stages: 3 },
};

export function drawCenterpiece(pen: Pen, frame: string) {
  const broken = frame.endsWith('_1');
  if (frame === 'statueLoose') {
    // the figure alone, its feet on y 56
    pen.at(0, 12, 48, 52);
    drawFigure(pen);
    pen.at(0, 0, 48, 64);
    pen.outline(P.ink);
    return;
  }
  // the plinth
  pen.rect(12, 46, 24, 18, P.concrete).rect(10, 44, 28, 3, P.concrete).rect(10, 61, 28, 3, P.concreteDark);
  pen.hline(10, 44, 28, P.white).vline(35, 47, 14, P.concreteDark);
  pen.rect(17, 52, 14, 4, P.concreteDark).hline(18, 53, 12, P.sand); // the name plate
  if (broken) {
    // snapped at the ankles, cracks down the plinth
    pen.rect(18, 40, 4, 4, P.monsterDark).rect(26, 40, 4, 4, P.monsterDark).hline(18, 40, 12, P.monster);
    pen.line(20, 47, 24, 58, P.concreteDark).line(31, 46, 28, 52, P.concreteDark);
    pen.outline(P.ink);
    return;
  }
  drawFigure(pen);
  pen.outline(P.ink);
}

/** The town's founder in green bronze: boots, long coat, one arm up waving his hat (feet on y 44). */
function drawFigure(pen: Pen) {
  pen.rect(18, 36, 4, 8, P.monsterDark).rect(26, 36, 4, 8, P.monsterDark);
  pen.rect(16, 18, 16, 20, P.monster).vline(16, 18, 20, P.monsterDark).vline(24, 26, 12, P.monsterDark);
  pen.rect(31, 20, 3, 10, P.monster).vline(33, 20, 10, P.monsterDark); // arm down
  pen.rect(12, 8, 4, 12, P.monster).rect(13, 6, 2, 2, P.monsterLight); // arm up
  pen.rect(9, 3, 9, 3, P.monsterDark).rect(11, 1, 5, 2, P.monsterDark); // the hat
  pen.rect(20, 9, 8, 9, P.monster).hline(21, 9, 6, P.monsterLight).px(22, 12, P.monsterDark).px(26, 12, P.monsterDark); // head
  pen.rect(19, 16, 10, 2, P.monsterDark); // beard
}
