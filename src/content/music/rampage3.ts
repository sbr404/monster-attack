import type { Song } from './index';
import { alarmLine, busyHats, from, power, tr } from './notation';

/**
 * Level 3's rampage (the chemical plant): dark and industrial. C minor, 128 BPM, a pounding 16th pedal bass,
 * clanking metal in the drums, a low growling lead with the flat fifth. 16 bars (Cm Cm Ab G | Cm Cm Fm G |
 * Ab Ab Cm Cm | Fm G Cm G). Layers: 0 bass and drums, 1 the lead and chugging guitar, 2 busy hats and the alarm.
 */

const ROOTS = ['C2', 'C2', 'G#1', 'G1', 'C2', 'C2', 'F1', 'G1', 'G#1', 'G#1', 'C2', 'C2', 'F1', 'G1', 'C2', 'G1'];

// every 16th: the root hammered, octave and flat-seventh kicks
const bass = ROOTS.map((r) => from(r, '0 0 12 0 0 12 0 0 0 0 12 0 10 0 7 0'));

const lead = [
  'C4 - - - D#4 - - - F4 - F#4 - G4 - - -',
  'A#3 - - - G3 - - - C4 - - - . . . .',
  'G#3 - - - C4 - - - D#4 - - - D4 - C4 -',
  'B3 - - - D4 - - - G4 - - - F4 - D4 -',
  'C5 - - - A#4 - G4 - F#4 - F4 - D#4 - C4 -',
  'D#4 - F4 - F#4 - G4 - - - - - . . . .',
  'F4 - - - G#4 - - - C5 - - - A#4 - G#4 -',
  'G4 - - - B4 - - - D5 - - - F5 - - -',
  'D#5 - - - C5 - - - G#4 - - - C5 - D#5 -',
  'G5 - - - F5 - D#5 - C5 - - - . . . .',
  'C5 - - - G5 - - - F#5 - F5 - D#5 - C5 -',
  'A#4 - - - G4 - - - C5 - - - - - - -',
  'G#4 - - - C5 - - - F5 - - - D#5 - C5 -',
  'D5 - - - B4 - - - G4 - - - B4 - D5 -',
  'C5 - - - D#5 - F5 - F#5 - G5 - - - - -',
  'G5 - - - F5 - D5 - B4 - - - G4 - - -',
].map((bar) => bar.replace(/[A-G][#b]?\d/g, (n) => tr(n, -12)));

const chug = ROOTS.map((r) => {
  const c = power(tr(r, 12));
  return `${c} . ${c} . ${c} . . . ${c} . ${c} . ${c} - - -`;
});

const BEAT = 'k . m . s . m k k . m . s . m m';
const FILL = 'k . m . s . m k s s m m s s t t';
const drums = [...Array(7).fill(BEAT), FILL, ...Array(7).fill(BEAT), FILL];

export const rampage3: Song = {
  bpm: 128,
  parts: [
    { inst: 'drums', bars: drums },
    { inst: 'bass', bars: bass, vol: 0.75 },
    { inst: 'grit', bars: lead, layer: 1 },
    { inst: 'guitar', bars: chug, layer: 1, vol: 0.6 },
    { inst: 'drums', bars: busyHats(), layer: 2, vol: 0.8 },
    { inst: 'alarm', bars: alarmLine(ROOTS), layer: 2, vol: 0.7 },
  ],
};
