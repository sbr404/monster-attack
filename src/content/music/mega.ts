import type { Song } from './index';
import { from, power, tr } from './notation';

/**
 * Mega mutation (a lab barrel chugged): pumped and triumphant. F# minor, 156 BPM, 8 bars (F#m D E F#m | D E C# C#),
 * an 8th-note pounding bass, double-time drums, the lead leaping up in octaves, sparkling chimes.
 * Giga plays it slowed down (`MusicTuning.gigaRate`), deep and huge, like her slow motion.
 */

const ROOTS = ['F#1', 'D2', 'E2', 'F#1', 'D2', 'E2', 'C#2', 'C#2'];
const MAJOR = new Set([1, 2, 4, 5, 6, 7]);

const bass = ROOTS.map((r) => from(r, '0 . 0 . 12 . 0 . 0 . 0 . 12 . 0 12'));

const lead = [
  'F#4 - - - C#5 - - - F#5 - - - E5 - C#5 -',
  'D5 - - - A4 - - - F#5 - - - E5 - D5 -',
  'E5 - - - B4 - - - G#5 - - - F#5 - E5 -',
  'F#5 - - - - - - - A5 - G#5 - F#5 - C#5 -',
  'D5 - F#5 - A5 - - - D6 - - - C#6 - A5 -',
  'E5 - G#5 - B5 - - - E6 - - - D6 - B5 -',
  'C#6 - - - B5 - - - A5 - - - G#5 - - -',
  'F5 - - - G#5 - - - C#6 - - - - - - -',
].map((bar) => bar.replace(/[A-G][#b]?\d/g, (n) => tr(n, -12)));

const chords = ROOTS.map((r) => {
  const c = power(tr(r, 12));
  return `${c} - - ${c} - - ${c} - ${c} - - ${c} - - ${c} -`;
});

const chime = ROOTS.map((r, i) => from(tr(r, 36), MAJOR.has(i) ? '0 . 7 . 12 . 16 . 19 . 16 . 12 . 7 .' : '0 . 7 . 12 . 15 . 19 . 15 . 12 . 7 .'));

const RUN = 'xk h s h k h s k k h s h k k s h';
const drums = [RUN, ...Array(2).fill(RUN.replace('xk', 'k')), 'k h s h k k s h s s s s t t t t'];

export const mega: Song = {
  bpm: 156,
  parts: [
    { inst: 'drums', bars: [...drums, ...drums] },
    { inst: 'bass', bars: bass, vol: 0.85 },
    { inst: 'guitar', bars: chords, vol: 0.6 },
    { inst: 'grit', bars: lead },
    { inst: 'chime', bars: chime, vol: 0.35 },
  ],
};
