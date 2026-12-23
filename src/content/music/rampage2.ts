import type { Song } from './index';
import { alarmLine, busyHats, from, power, tr } from './notation';

/**
 * Level 2's rampage (the hospital): a shuffling D minor groove with a cheesy, menacing combo organ on top.
 * 140 BPM, 16 bars (Dm Dm Bb A | Dm Dm Gm A | Bb C Dm Dm | Gm A Dm A). Layers: 0 shuffle bass and drums,
 * 1 the organ and power-chord stabs, 2 busy hats and the alarm.
 */

const ROOTS = ['D2', 'D2', 'A#1', 'A1', 'D2', 'D2', 'G1', 'A1', 'A#1', 'C2', 'D2', 'D2', 'G1', 'A1', 'D2', 'A1'];
const MINOR = new Set([0, 1, 4, 5, 6, 10, 11, 12, 14]);

// a shuffle: groups of three 16ths
const bass = ROOTS.map((r, i) => from(r, MINOR.has(i) ? '0 . . 7 . . 12 . . 10 . . 7 . 5 .' : '0 . . 7 . . 12 . . 11 . . 7 . 4 .'));

const organ = [
  'D5 - - F5 - - A5 - - G#5 - - A5 - - -',
  'D6 - - C6 - - A5 - - F5 - - D5 - - -',
  'D5 - - F5 - - A#5 - - A5 - - F5 - - -',
  'E5 - - C#5 - - E5 - - G5 - - A5 - - -',
  'A5 - - G5 - - F5 - - E5 - - F5 - D5 -',
  'F5 - - E5 - - D5 - - C#5 - - D5 - - -',
  'G5 - - A#5 - - D6 - - C6 - - A#5 - - -',
  'A5 - - G5 - - F5 - - E5 - - C#5 - - -',
  'F5 - - A#5 - - D6 - - - - - C6 - A#5 -',
  'G5 - - C6 - - E6 - - - - - D6 - C6 -',
  'D6 - - A5 - - F5 - - D5 - - F5 - A5 -',
  'D6 - - - - - - - . . . . . . . .',
  'A#5 - - A5 - - G5 - - D5 - - G5 - A#5 -',
  'A5 - - G#5 - - A5 - - C#6 - - E6 - - -',
  'D6 - - C6 - - A5 - - F5 - - A5 - - -',
  'C#5 - - E5 - - A5 - - G5 - - E5 - C#5 -',
].map((bar) => bar.replace(/[A-G][#b]?\d/g, (n) => tr(n, -12)));

const stabs = ROOTS.map((r) => {
  const c = power(tr(r, 12));
  return `${c} - - . . . ${c} - - . . . ${c} - . .`;
});

const BEAT = 'k . . h . . s . . h k . s . h .';
const FILL = 'k . . h . . s . . s s . s s t t';
const drums = [...Array(7).fill(BEAT), FILL, ...Array(7).fill(BEAT), FILL];

export const rampage2: Song = {
  bpm: 140,
  parts: [
    { inst: 'drums', bars: drums },
    { inst: 'bass', bars: bass, vol: 0.9 },
    { inst: 'organ', bars: organ, layer: 1 },
    { inst: 'guitar', bars: stabs, layer: 1, vol: 0.55 },
    { inst: 'drums', bars: busyHats(), layer: 2, vol: 0.8 },
    { inst: 'alarm', bars: alarmLine(ROOTS), layer: 2, vol: 0.7 },
  ],
};
