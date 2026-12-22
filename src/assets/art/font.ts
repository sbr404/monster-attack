import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/** Characters in sheet order (ASCII space .. ], then the en and em dashes the texts use). */
export const FONT_CHARS = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]\u2013\u2014';
/** Cell size: a glyph up to 5x5 + 1px ink outline on every side (the bitmap fonts are variable-width, `fontAdvance`). */
export const FONT_CELL_W = 7;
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

/**
 * The bitmap fonts' letters: Micro 5 (Google Fonts, SIL OFL, `public/fonts/Micro5-OFL.txt`), read off its 5 px grid
 * as "width:rows" bit strings (descenders folded into the 5 rows). `$ & @ Q` keep the 3x5 glyphs above.
 */
const MICRO: Record<string, string> = {
  '!': '1:11101', '"': '3:101101000000000', '#': '5:0010111111010101111110100', '%': '5:1000100010001000100010001',
  "'": '1:11000', '(': '2:0110101001', ')': '2:1001010110', '*': '3:101010101000000',
  '+': '3:000010111010000', ',': '1:00011', '-': '3:000000111000000', '.': '1:00001',
  '\u2013': '4:00000000111100000000', '\u2014': '5:0000000000111110000000000',
  '/': '3:001001010100100', '0': '3:111101101101111', '1': '2:1101010101', '2': '3:111001111100111',
  '3': '3:111001011001111', '4': '3:101101111001001', '5': '3:111100111001111', '6': '3:111100111101111',
  '7': '3:111001001010010', '8': '3:111101111101111', '9': '3:111101111001111', ':': '1:01001',
  ';': '1:10011', '<': '3:000011100011000', '=': '3:000111000111000', '>': '3:000110001110000',
  '?': '3:111001010000010', 'A': '3:010101111101101', 'B': '3:111101110101111', 'C': '2:1110101011',
  'D': '3:110101101101110', 'E': '3:111100110100111', 'F': '3:111100110100100', 'G': '3:111100101101110',
  'H': '3:101101111101101', 'I': '1:11111', 'J': '2:0101010110', 'K': '3:101101110101101',
  'L': '2:1010101011', 'M': '5:1101010101101011010110101', 'N': '3:110101101101101', 'O': '3:111101101101111',
  'P': '3:111101111100100', 'R': '3:111101110101101', 'S': '3:111100111001111', 'T': '3:111010010010010',
  'U': '3:101101101101111', 'V': '3:101101101101010', 'W': '5:1010110101101011010101010', 'X': '3:101101010101101',
  'Y': '3:101101101010010', 'Z': '3:111001010100111', '[': '2:1110101011', '\\': '3:100100010001001',
  ']': '2:1101010111',
};

/** A bitmap-font glyph: its width and rows (Micro 5, else the 3x5 one). */
function glyph(ch: string): { w: number; bits: string } | null {
  const m = MICRO[ch];
  if (m) {
    const [w, bits] = m.split(':');
    return { w: Number(w), bits };
  }
  return GLYPHS[ch] ? { w: 3, bits: GLYPHS[ch] } : null;
}

/** How far the bitmap fonts move on after a character: its width + 2 (the outline on both sides). */
export function fontAdvance(ch: string): number {
  if (ch === ' ') return 4;
  return (glyph(ch)?.w ?? 3) + 2;
}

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
  const g = glyph(frame);
  if (!g) return;
  for (let i = 0; i < g.bits.length; i++) if (g.bits[i] === '1') pen.px(1 + (i % g.w), 1 + Math.floor(i / g.w), plain ? color : P.white);
  if (!plain) pen.outline(P.ink);
}
