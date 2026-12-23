import type { Song } from './index';
import { from, rest } from './notation';

/**
 * The lobby (select and map screens): the main theme laid back. Same chords and hook, 104 BPM, half-time drums,
 * a swaggering bass, held chords; the hook comes in on the second pass, the chorus after it.
 */

const CHORDS = ['E2', 'E2', 'C2', 'D2', 'A1', 'C2', 'D2', 'B1', 'E2', 'E2', 'C2', 'D2', 'A1', 'C2', 'D2', 'B1'];
const MINOR = new Set(['E2', 'A1']);
const PAD: Record<string, string> = { E2: 'E3+G3+B3', C2: 'C3+E3+G3', D2: 'D3+F#3+A3', A1: 'A2+C3+E3', B1: 'B2+D#3+F#3' };

const bass = CHORDS.map((r) => from(r, MINOR.has(r) ? '0 - . 0 . . 12 . 10 - 7 . 5 . 3 .' : '0 - . 0 . . 12 . 7 - 4 . 2 . 0 .'));
const pad = CHORDS.map((r) => `${PAD[r]} - - - - - - - - - - - - - - .`);

const lead = [
  ...Array(8).fill(rest()),
  'E4 - - D4 E4 - G4 - A4 - - - G4 - E4 -',
  'D4 - E4 - - - - - . . B3 - D4 - E4 -',
  'G4 - - E4 G4 - A4 - B4 - - - A4 - G4 -',
  'A4 - - - F#4 - - - D4 - E4 - F#4 - A4 -',
  'C5 - - - B4 - A4 - - - E4 - A4 - C5 -',
  'E5 - - - D5 - C5 - - - G4 - C5 - E5 -',
  'F#5 - - - E5 - D5 - - - A4 - D5 - F#5 -',
  'D#5 - - - - - - - B4 - - - . . . .',
];

const HALF = 'k . h . h . h k s . h . h . h .';
const drums = [...Array(7).fill(HALF), 'k . h . h . h k s . h . s . s s', ...Array(7).fill(HALF), 'k . h . h . h k s . s . t . t t'];

export const lobby: Song = {
  bpm: 104,
  parts: [
    { inst: 'drums', bars: drums, vol: 0.8 },
    { inst: 'bass', bars: bass, vol: 0.9 },
    { inst: 'pad', bars: pad, vol: 0.7 },
    { inst: 'lead', bars: lead, vol: 0.75 },
  ],
};
