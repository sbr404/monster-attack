import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/** Characters in sheet order (ASCII space .. ]). */
export const FONT_CHARS = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]';
/** Cell size: 3x5 glyph + 1px ink outline on every side. */
export const FONT_CELL_W = 5;
export const FONT_CELL_H = 7;

/** 3x5 glyphs, rows top→bottom as 3-bit strings. Missing glyphs render blank. */
const GLYPHS: Record<string, string> = {
  '!': '010010010000010', '"': '101101000000000', '#': '101111101111101', '%': '101001010100101',
  "'": '010010000000000', '(': '001010010010001', ')': '100010010010100', '*': '000101010101000',
  '+': '000010111010000', ',': '000000000010100', '-': '000000111000000', '.': '000000000000010',
  '/': '001001010100100', ':': '000010000010000', '<': '001010100010001', '>': '100010001010100',
  '=': '000111000111000', '?': '111001011000010', '@': '010101111100011', '$': '011110010011110',
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001011001111',
  '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001111',
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101101111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  '[': '110100100100110', '\\': '100100010001001', ']': '011001001001011',
};

/** Paint text in the 3x5 glyphs straight into a sprite (signs etc.). 4 px per character. */
export function drawText(pen: Pen, x: number, y: number, text: string, c: number) {
  for (const [k, ch] of [...text].entries()) {
    const g = GLYPHS[ch];
    if (!g) continue;
    for (let i = 0; i < 15; i++) if (g[i] === '1') pen.px(x + k * 4 + (i % 3), y + Math.floor(i / 3), c);
  }
}

/** `plain` = no outline, ink-coloured glyphs (for text on light backgrounds, e.g. speech bubbles). */
/** `plain`: no outline, glyphs in `color` (fontInk: ink; fontPlain: white, tinted at runtime). */
export function drawFontSheet(pen: Pen, frame: string, plain = false, color: number = P.ink) {
  const g = GLYPHS[frame];
  if (!g) return;
  for (let i = 0; i < 15; i++) if (g[i] === '1') pen.px(1 + (i % 3), 1 + Math.floor(i / 3), plain ? color : P.white);
  if (!plain) pen.outline(P.ink);
}
