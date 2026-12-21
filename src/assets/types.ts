import type { Pen } from './Pen';

/**
 * A spritesheet the game uses. Each one is either loaded from `url`
 * (a PNG in /public, e.g. an Aseprite export with a fixed frame grid) or,
 * if `url` is absent, generated procedurally with `draw`.
 *
 * Frames are referenced by NAME in game code (see `frames`), and the name's
 * position in the array is its index in the sheet. Keep that order when
 * exporting real art and the swap is drop-in.
 */
export interface SheetAsset {
  key: string;
  frameWidth: number;
  frameHeight: number;
  /** Frame names in sheet order (left→right, top→bottom). */
  frames: readonly string[];
  /** Optional URL (relative to /public) of a real spritesheet PNG. */
  url?: string;
  /**
   * For a `url` sheet that isn't a fixed grid: each frame's box in the PNG, [x, y, w, h], by name.
   * (The procedural fallback still draws a grid of frameWidth x frameHeight cells, from each cell's top-left.)
   */
  rects?: Record<string, readonly [number, number, number, number]>;
  /** For a `url` sheet that shares its PNG with others: the cell (counted over the whole PNG) its first frame is in. */
  startFrame?: number;
  /** The PNG's art faces left: each cell is mirrored at load, so the game sees it facing right like every sheet. */
  facesLeft?: boolean;
  /** Columns used when generating the sheet procedurally. */
  columns?: number;
  /** Procedural placeholder painter, called once per frame. */
  draw: (pen: Pen, frameName: string, index: number) => void;
}

export interface AnimAsset {
  key: string;
  sheet: string;
  /** Frame names from the sheet, or 'otherSheet:frame' to borrow from another sheet. */
  frames: readonly string[];
  frameRate: number;
  repeat: number; // -1 = loop
}
