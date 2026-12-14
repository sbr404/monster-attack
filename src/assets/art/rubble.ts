import { Palette as P } from '../../config/palette';
import { BUILDING_STYLES, STYLE_DEBRIS, type BuildingStyle } from './tiles';
import { seeded, type Pen } from '../Pen';

/**
 * The heap a leveled building leaves behind. 16x28 cells, bottom-aligned on the street;
 * a pile is a `left` cap, `mid` pieces and a `right` cap, one set per building style.
 */
export const RUBBLE_PARTS = ['left', 'mid0', 'mid1', 'mid2', 'right'] as const;
export type RubblePart = (typeof RUBBLE_PARTS)[number];
export const RUBBLE_FRAMES: string[] = BUILDING_STYLES.flatMap((s) => RUBBLE_PARTS.map((p) => `${s}_${p}`));
export const rubbleFrame = (style: BuildingStyle, part: RubblePart) => `${style}_${part}`;

const H = 28;

export function drawRubble(pen: Pen, frame: string, index: number) {
  const [style, part] = frame.split('_') as [BuildingStyle, RubblePart];
  const cols = STYLE_DEBRIS[style];
  const r = seeded(index * 31 + 7);
  // height profile across the cell (mound: low at the caps, high in the middle)
  const h = (x: number) => {
    if (part === 'left') return 3 + (x * 15) / 15 + r() * 2;
    if (part === 'right') return 18 - (x * 15) / 15 + r() * 2;
    return 19 + Math.sin((x + index * 3) * 0.5) * 3 + r() * 2;
  };
  for (let x = 0; x < 16; x++) {
    const top = H - Math.round(h(x));
    for (let y = top; y < H; y++) {
      const k = r();
      pen.px(x, y, k < 0.5 ? cols[0] : k < 0.8 ? cols[1] : cols[2]);
    }
  }
  // chunks, rebar, a window frame, dust in the cracks
  for (let i = 0; i < 7; i++) {
    const x = Math.floor(r() * 13);
    const y = H - Math.floor(r() * (part === 'left' || part === 'right' ? 6 : 16)) - 3;
    pen.rect(x, y, 3, 2, cols[Math.floor(r() * 3)]).hline(x, y, 3, cols[2]);
  }
  if (part !== 'left' && part !== 'right') {
    const x = 2 + Math.floor(r() * 10);
    pen.line(x, 8 + Math.floor(r() * 3), x + 3, 2 + Math.floor(r() * 3), P.steel);
    if (r() < 0.6) pen.rect(x + 2, 14, 4, 4, P.glassDark).px(x + 3, 15, P.glassLight).px(x + 2, 14, P.ink);
  }
  for (let i = 0; i < 10; i++) pen.px(Math.floor(r() * 16), H - 4 + Math.floor(r() * 4), P.gray);
  pen.outline(P.ink);
}
