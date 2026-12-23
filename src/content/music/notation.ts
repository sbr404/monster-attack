/**
 * Helpers for writing songs. A part is a list of bars; each bar is a string of tokens, one per 16th note:
 *   a note `E3`, `F#4`, `Bb2` (a chord: `E3+B3`), `-` holds the note before, `.` is silence;
 *   the drum kit takes letters instead (`k` kick, `s` snare, `h` hat, `o` open hat, `c` clap, `x` crash, `t` tom; `kh` = both).
 */

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** `A4` → 69. */
export function midi(n: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
  if (!m) throw new Error(`bad note "${n}"`);
  return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

/** 69 → `A4`. */
export const noteName = (m: number) => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;

/** A note moved by semitones. */
export const tr = (n: string, semis: number) => noteName(midi(n) + semis);

/**
 * A bar from intervals above a root: `from('E2', '0 . 12 . 7 -')` → `E2 . E3 . B2 -`. Chords join with `+`
 * (`0+7`); `.` and `-` pass through.
 */
export const from = (root: string, shape: string) =>
  shape
    .trim()
    .split(/\s+/)
    .map((t) => (t === '.' || t === '-' ? t : t.split('+').map((s) => tr(root, Number(s))).join('+')))
    .join(' ');

/** A bar (or `steps` 16ths) of silence. */
export const rest = (steps = 16) => Array(steps).fill('.').join(' ');

/** The bars repeated `n` times. */
export const rep = (n: number, ...bars: string[]) => Array.from({ length: n }, () => bars).flat();

/** A power chord (root + fifth). */
export const power = (root: string) => `${root}+${tr(root, 7)}`;
