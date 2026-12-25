import type { Song } from './index';
import { alarmLine, busyHats, power, tr } from './notation';

/**
 * Level 4's rampage (the stadium, the army's last stand): a grim war march on the stadium's stomp-stomp-clap. E Phrygian
 * (E minor with a flat second), 104 BPM, 16 bars (Em Em C B | Em Em F B | Am C Em B | Am F B B). Layers: 0 stomp-clap and a
 * pounding bass, 1 a low brooding chant (falling lines, the flat second leaning on the root, a climb to a held cry) and heavy
 * power chords, 2 busy hats and the alarm.
 */

const ROOTS = ['E2', 'E2', 'C2', 'B1', 'E2', 'E2', 'F2', 'B1', 'A1', 'C2', 'E2', 'B1', 'A1', 'F2', 'B1', 'B1'];

// eighths on the root, the flat second / fifth pushing at the end of the bar
const bass = ROOTS.map((r) => `${r} - ${r} - ${r} - ${r} - ${r} - ${r} - ${tr(r, 1)} - ${tr(r, 7)} -`);

const lead = [
  // the chant: heavy, falling, the F leaning down onto E
  'E5 - - - G5 - - F5 E5 - - - - - . .',
  'B4 - - - D5 - C5 - B4 - - - A4 - B4 -',
  'C5 - - - E5 - - D5 C5 - - - B4 - - -',
  'D#5 - - - - - . . F#4 - G4 - A4 - B4 -',
  // again, the answer dropping lower
  'E5 - - - G5 - - F5 E5 - - - - - . .',
  'B4 - - - G4 - A4 - B4 - - - . . E4 -',
  'F4 - - - A4 - - G4 F4 - - - E4 - F4 -',
  'D#4 - - - F#4 - - - B4 - - - A4 - G4 F#4',
  // the climb: slow steps up, each held under the weight
  'A4 - - - - - C5 - - - E5 - - - D5 -',
  'C5 - - - - - E5 - - - G5 - - - F5 -',
  'E5 - - - - - G5 - - - B5 - - - A5 G5',
  'F#5 - - - - - D#5 - - - B4 - - - . .',
  // the cry, held over the flat second, then down into the chant again
  'C6 - - - - - - - B5 - A5 - G5 - - -',
  'A5 - - - - - G5 - F5 - - - - - E5 -',
  'D#5 - - - - - - - - - - - . . . .',
  'B4 - - - D#5 - - - F#5 - - - F5 - D#5 -',
].map((bar) => bar.replace(/[A-G][#b]?\d/g, (n) => tr(n, -12)));

const chords = ROOTS.map((r) => `${power(tr(r, 12))} - - - - - - - - - - - ${power(tr(r, 12))} - - -`);

// stomp, stomp, CLAP, heavier: a tom at the end of every other bar, a fill every eighth bar
const STOMP = 'k . k . c . . . k . k . c . . .';
const drums = Array.from({ length: 16 }, (_, i) =>
  i % 8 === 7 ? 'k . k . c . . . t . t . t t t t' : i % 4 === 0 ? 'xk . k . c . . . k . k . c . . .' : i % 2 ? 'k . k . c . . . k . k . c . t .' : STOMP,
);

export const rampage4: Song = {
  bpm: 104,
  parts: [
    { inst: 'drums', bars: drums },
    { inst: 'bass', bars: bass, vol: 0.9 },
    { inst: 'grit', bars: lead, layer: 1 },
    { inst: 'guitar', bars: chords, layer: 1, vol: 0.65 },
    { inst: 'drums', bars: busyHats(), layer: 2, vol: 0.7 },
    { inst: 'alarm', bars: alarmLine(ROOTS), layer: 2, vol: 0.7 },
  ],
};
