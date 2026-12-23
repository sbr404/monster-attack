import type { Song } from './index';
import { alarmLine, from, power, tr } from './notation';

/**
 * Stadium Snack (level 4's finale): frantic, close to a boss theme. E phrygian (the F natural), 168 BPM, 8 bars
 * (Em F Em F | G F Em E), everything at once: a galloping bass, double-time drums, a manic lead, the alarm.
 */

const ROOTS = ['E2', 'F2', 'E2', 'F2', 'G2', 'F2', 'E2', 'E2'];

const bass = ROOTS.map((r) => from(r, '0 0 12 0 0 12 0 0 0 0 12 0 7 0 12 0'));

const lead = [
  'E5 F5 G5 . E5 F5 G5 . B5 - A5 - G5 - F5 -',
  'F5 G5 A5 . F5 G5 A5 . C6 - B5 - A5 - G5 -',
  'E5 - B4 - E5 - G5 - F5 - E5 - D5 - B4 -',
  'C5 - F5 - A5 - C6 - B5 - - - . . . .',
  'D5 - G5 - B5 - D6 - C6 - B5 - A5 - G5 -',
  'C6 - A5 - F5 - C5 - F5 - G5 - A5 - - -',
  'B5 - - - G5 - - - E5 - - - F5 - G5 -',
  'F5 - - - E5 - - - D#5 - - - E5 - - -',
].map((bar) => bar.replace(/[A-G][#b]?\d/g, (n) => tr(n, -12)));

const chug = ROOTS.map((r) => {
  const c = power(tr(r, 12));
  return `${c} . ${c} . ${c} . ${c} . ${c} . ${c} . ${c} - - -`;
});

const drums = [...Array(3).fill('xk h s h k k s h k h s h k k s s').map((b, i) => (i ? b.replace('xk', 'k') : b)), 'k h s h k k s h s s s s t t t t'];

export const snack: Song = {
  bpm: 168,
  parts: [
    { inst: 'drums', bars: [...drums, ...drums] },
    { inst: 'bass', bars: bass, vol: 0.8 },
    { inst: 'grit', bars: lead },
    { inst: 'guitar', bars: chug, vol: 0.55 },
    { inst: 'alarm', bars: alarmLine(ROOTS), vol: 0.6 },
  ],
};
