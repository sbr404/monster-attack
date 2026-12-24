import type * as Phaser from 'phaser';
import { Palette as P } from '../../config/palette';

/** The chunky display font for shout-out banners (public/fonts, SIL OFL). */
export const SHOUT_FONT = 'Anton';
/**
 * The large tier (3x and up: comment popups, names, buttons, headlines; Google Fonts, SIL OFL,
 * `public/fonts/VT323-OFL.txt`). The small tier (1x, 2x) is the Micro 5 bitmap font, the display tier Anton.
 */
export const LARGE_FONT = 'VT323';
/** VT323's pixel grid: a font pixel is `size / LARGE_GRID` px. */
export const LARGE_GRID = 11.1;

/**
 * Large-tier text: VT323 one pixel bolder with an ink outline, made at canvas resolution (draw it at 1 / RES:
 * `largeLabel` textures are RES times the game-pixel size). `px`: canvas pixels per font pixel (4 = 2 game px).
 */
export function largeLabel(scene: Phaser.Scene, text: string, px: number, color: number, outline = true): string {
  return makeLabel(scene, text, LARGE_GRID * px, color, LARGE_FONT, true, outline, 2);
}

export interface ShoutStyle {
  /** Font size in px (letters are ~0.75 of this tall). */
  size: number;
  /** Depth of the 3D drop under the letters (px). */
  depth: number;
  /** Letter colour: orange (default) or red. */
  tone?: 'orange' | 'red';
}

const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255] as const;

/**
 * A kill shout-out plate: dark glass panel with diagonal glare streaks, big orange
 * letters with a 3D drop. Text is rendered with the display font, then snapped to hard
 * pixels (alpha threshold) and recoloured from the palette, so it stays pixel art.
 * Returns the texture key (cached per text + style).
 */
export function makeShout(scene: Phaser.Scene, text: string, style: ShoutStyle): string {
  const red = style.tone === 'red';
  const key = `shout:${style.size}:${style.depth}:${red ? 'r:' : ''}${text}`;
  if (scene.textures.exists(key)) return key;

  // 1) letters → a hard 1-bit mask
  const m = document.createElement('canvas');
  const mc = m.getContext('2d', { willReadFrequently: true })!;
  const font = `${style.size}px "${SHOUT_FONT}", Impact, sans-serif`;
  // room between letters so their ink rims don't fuse
  const spacing = `${Math.max(2, Math.round(style.size * 0.09))}px`;
  const ls = mc as CanvasRenderingContext2D & { letterSpacing?: string };
  mc.font = font;
  ls.letterSpacing = spacing;
  const tw = Math.ceil(mc.measureText(text).width) + 4;
  const th = style.size + 6;
  m.width = tw;
  m.height = th;
  mc.font = font;
  ls.letterSpacing = spacing;
  mc.textBaseline = 'alphabetic';
  mc.fillStyle = '#fff';
  mc.fillText(text, 2, Math.round(style.size * 0.95));
  const md = mc.getImageData(0, 0, tw, th).data;
  let x0 = tw, x1 = -1, y0 = th, y1 = -1;
  const on = (x: number, y: number) => md[(y * tw + x) * 4 + 3] > 120;
  for (let y = 0; y < th; y++)
    for (let x = 0; x < tw; x++)
      if (on(x, y)) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
  const lw = x1 - x0 + 1;
  const lh = y1 - y0 + 1;
  const letter = (x: number, y: number) => x >= 0 && y >= 0 && x < lw && y < lh && on(x + x0, y + y0);

  // 2) plate layout
  const d = style.depth;
  const padX = Math.round(style.size * 0.45);
  const padY = Math.round(style.size * 0.28);
  const W = lw + d + padX * 2 + 2;
  const H = lh + d + padY * 2 + 4; // +2 border, +2 bottom thickness
  const tx = 1 + padX; // letters' top-left on the plate
  const ty = 1 + padY;

  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const oc = out.getContext('2d')!;
  const img = oc.createImageData(W, H);
  const put = (x: number, y: number, c: number) => {
    const i = (y * W + x) * 4;
    const [r, g, b] = rgb(c);
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  };

  // plate: rounded (2px corner cut), ink border, darker bottom edge, glass glare streaks
  const cut = (x: number, y: number) => {
    const cx = Math.min(x, W - 1 - x);
    const cy = Math.min(y, H - 1 - y);
    return cx + cy < 2;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (cut(x, y)) continue;
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1 || cut(x - 1, y) || cut(x + 1, y) || cut(x, y - 1) || cut(x, y + 1);
      if (edge) { put(x, y, P.ink); continue; }
      if (y >= H - 3) { put(x, y, P.night); continue; }
      const band = (x + y * 0.6) % 44;
      const glare = y < H * 0.66 && (band < 4 || (band > 6 && band < 7.5));
      put(x, y, y === 1 ? P.gray : glare ? (band < 1 ? P.silver : P.gray) : P.steel);
    }
  }
  // the letters: a 3D drop (darkest at the back), an ink rim, then the face in two tones
  const solid = (x: number, y: number) => {
    for (let k = 0; k <= d; k++) if (letter(x - k, y - k)) return true;
    return false;
  };
  for (let y = -1; y <= lh + d; y++) {
    for (let x = -1; x <= lw + d; x++) {
      const px = tx + x, py = ty + y;
      if (px <= 0 || py <= 0 || px >= W - 1 || py >= H - 3) continue;
      if (letter(x, y)) {
        const k = y / lh;
        put(px, py, red ? (k < 0.18 ? P.pink : k < 0.55 ? P.bloodLight : P.blood) : k < 0.18 ? P.sand : k < 0.55 ? P.skinLight : P.peach);
        continue;
      }
      let drop = -1;
      for (let k = 1; k <= d; k++) if (letter(x - k, y - k)) { drop = k; break; }
      if (drop > 0) { put(px, py, red ? (drop === d ? P.ink : P.brickDark) : drop === d ? P.brickDark : P.brick); continue; }
      // ink rim round letters + drop, for contrast on the glass
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) put(px, py, P.ink);
    }
  }
  oc.putImageData(img, 0, 0);
  scene.textures.addCanvas(key, out);
  return key;
}

/**
 * A plain display-font label: Anton letters (or `font`) snapped to hard pixels, one palette colour
 * with a 1px ink outline (`outline` false: none). No plate. `bold` thickens the strokes by 1px. Returns the texture key (cached).
 */
export function makeLabel(scene: Phaser.Scene, text: string, size: number, color: number, family = SHOUT_FONT, bold = false, outline = true, stroke = 1): string {
  const key = `label:${family}:${bold ? 'b' : ''}${outline ? '' : 'n'}${stroke > 1 ? `s${stroke}` : ''}${size}:${color}:${text}`;
  if (scene.textures.exists(key)) return key;
  const m = document.createElement('canvas');
  const mc = m.getContext('2d', { willReadFrequently: true })!;
  const font = `${size}px "${family}", Impact, sans-serif`;
  const ls = mc as CanvasRenderingContext2D & { letterSpacing?: string };
  mc.font = font;
  ls.letterSpacing = '1px';
  const tw = Math.ceil(mc.measureText(text).width) + 4;
  const th = size + 6;
  m.width = tw;
  m.height = th;
  mc.font = font;
  ls.letterSpacing = '1px';
  mc.fillStyle = '#fff';
  mc.fillText(text, 2, Math.round(size * 0.95));
  const md = mc.getImageData(0, 0, tw, th).data;
  const raw = (x: number, y: number) => x >= 0 && y >= 0 && x < tw && y < th && md[(y * tw + x) * 4 + 3] > 120;
  const on = (x: number, y: number) => raw(x, y) || (bold && raw(x - 1, y));
  let x0 = tw, x1 = -1, y0 = th, y1 = -1;
  for (let y = 0; y < th; y++)
    for (let x = 0; x < tw; x++)
      if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // `stroke` px of outline round, +1 drop shadow below
  const s = Math.max(1, stroke);
  const W = x1 - x0 + 1 + 2 * s;
  const H = y1 - y0 + 2 + 2 * s;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const oc = out.getContext('2d')!;
  const img = oc.createImageData(W, H);
  const put = (x: number, y: number, c: number) => {
    const i = (y * W + x) * 4;
    const [r, g, b] = rgb(c);
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  };
  const L = (x: number, y: number) => on(x - s + x0, y - s + y0);
  // a thicker stroke is round: every pixel within s (dx² + dy² ≤ s² + 1) of the letter
  const near = (x: number, y: number) => {
    if (s === 1) return L(x - 1, y) || L(x + 1, y) || L(x, y - 1) || L(x, y + 1);
    for (let dy = -s; dy <= s; dy++) for (let dx = -s; dx <= s; dx++) if (dx * dx + dy * dy <= s * s + 1 && L(x + dx, y + dy)) return true;
    return false;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (L(x, y)) put(x, y, color);
      else if (outline && (near(x, y) || L(x, y - s - 1))) put(x, y, P.ink);
    }
  oc.putImageData(img, 0, 0);
  scene.textures.addCanvas(key, out);
  return key;
}
