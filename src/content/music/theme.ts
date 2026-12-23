import type { Song } from './index';
import { from, power, rest, tr } from './notation';

/**
 * "Forty-Foot Fury", the main theme (title, results; the lobby and credits rework it). E minor, 132 BPM,
 * 16 bars: the riff (Em Em C D twice, the hook entering halfway), then the chorus (Am C D B twice).
 */

const CHORDS = ['E2', 'E2', 'C2', 'D2', 'E2', 'E2', 'C2', 'D2', 'A1', 'C2', 'D2', 'B1', 'A1', 'C2', 'D2', 'B1'];
const MINOR = new Set([0, 1, 4, 5, 8, 12]);

const bass = CHORDS.map((r, i) => from(r, MINOR.has(i) ? '0 . 0 . 12 . 0 . 10 . 0 . 3 . 5 .' : '0 . 0 . 12 . 0 . 7 . 0 . 4 . 5 .'));

// power chords an octave up: a 3-3-2 push in the riff, straight 8th chugs in the chorus
const guitar = CHORDS.map((r, i) => {
  const c = power(tr(r, 12));
  return i < 8 ? `${c} - - - . . ${c} - . . ${c} - - - . .` : `${c} - ${c} - ${c} - ${c} - ${c} - ${c} - ${c} - ${c} -`;
});

// the hook: FOR-ty FOOT FU-ry (the credits play it too)
export const THEME_CHORDS = CHORDS;
export const lead = [
  rest(), rest(), rest(), rest(),
  'E4 - - D4 E4 - G4 - A4 - - - G4 - E4 -',
  'D4 - E4 - - - - - . . B3 - D4 - E4 -',
  'G4 - - E4 G4 - A4 - B4 - - - A4 - G4 -',
  'A4 - - - F#4 - - - D4 - E4 - F#4 - A4 -',
  'C5 - - - B4 - A4 - - - E4 - A4 - C5 -',
  'E5 - - - D5 - C5 - - - G4 - C5 - E5 -',
  'F#5 - - - E5 - D5 - - - A4 - D5 - F#5 -',
  'D#5 - - - - - - - F#5 - - - D#5 - B4 -',
  'C5 - - - B4 - A4 - - - E4 - A4 - C5 -',
  'E5 - - - D5 - C5 - - - G4 - C5 - E5 -',
  'F#5 - - - E5 - D5 - - - A4 - D5 - F#5 -',
  'D#5 - - - - - - - B4 - D#5 - F#5 - B5 -',
];

// a ticking arpeggio under the riff
const arp = CHORDS.slice(0, 8).map((r, i) =>
  from(tr(r, 24), MINOR.has(i) ? '0 7 3 7 0 7 3 7 0 7 3 7 0 7 3 7' : '0 7 4 7 0 7 4 7 0 7 4 7 0 7 4 7'),
);

const BEAT = 'kh . h . sh . h k kh . h . sh . h .';
const CRASH = 'xk . h . sh . h k kh . h . sh . h .';
const FILL = 'kh . h . sh . h . s . s s t t t t';
const drums = [CRASH, BEAT, BEAT, BEAT, BEAT, BEAT, BEAT, FILL, CRASH, BEAT, BEAT, BEAT, CRASH, BEAT, BEAT, 'kh . h . s s s s t t t t ks . ks .'];

export const theme: Song = {
  bpm: 132,
  parts: [
    { inst: 'drums', bars: drums },
    { inst: 'bass', bars: bass, vol: 0.9 },
    { inst: 'guitar', bars: guitar, vol: 0.8 },
    { inst: 'pluck', bars: [...arp, ...Array(8).fill(rest())], vol: 0.55 },
    { inst: 'lead', bars: lead },
  ],
};
