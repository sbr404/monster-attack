import type { Song } from './index';
import { alarmLine, busyHats, power, tr } from './notation';

/**
 * Level 4's rampage (the stadium): an arena-rock anthem on a stomp-stomp-clap. E major, 120 BPM, 16 bars
 * (E E A B | E E A B | C#m A E B | C#m A B B). Layers: 0 stomp-clap and bass, 1 the syncopated chant hook (answered, sequenced, a bridge and a peak) and big
 * held power chords, 2 busy hats and the alarm.
 */

const ROOTS = ['E2', 'E2', 'A1', 'B1', 'E2', 'E2', 'A1', 'B1', 'C#2', 'A1', 'E2', 'B1', 'C#2', 'A1', 'B1', 'B1'];

const bass = ROOTS.map((r) => `${r} - ${r} - ${r} - ${r} - ${r} - ${r} - ${tr(r, 7)} - ${tr(r, 12)} -`);

const lead = [
  // the hook: a syncopated chant, answered on the way down, then the same a fourth up
  'E5 . E5 B4 - - E5 - F#5 - G#5 - . B4 E5 -',
  'G#5 - F#5 E5 - - B4 - . . G#4 A4 B4 - . .',
  'C#5 . C#5 A4 - - C#5 - E5 - F#5 - . A4 C#5 -',
  'D#5 - - - F#5 - D#5 - B4 - - - A4 - F#4 -',
  // again, reaching higher, then a run into the turnaround
  'E5 . E5 B4 - - E5 - F#5 - G#5 - B5 - - -',
  'G#5 - E5 - F#5 G#5 F#5 E5 - - B4 - . . . .',
  'A4 B4 C#5 - E5 - C#5 - A5 - - - G#5 - F#5 -',
  'F#5 - D#5 - B4 - D#5 F#5 A5 - - - G#5 F#5 D#5 B4',
  // the bridge: long pushed notes climbing over the minor turn
  'C#5 - - E5 - - G#5 - - - - - F#5 - E5 -',
  'E5 - - C#5 - - A4 - - - B4 - C#5 - E5 -',
  'G#5 - - B5 - - G#5 - E5 - - - F#5 - G#5 -',
  'F#5 - - - D#5 - F#5 - B5 - - - A5 - F#5 -',
  // the peak, a stadium-sized held note, and a pickup back into the hook
  'C#6 - - B5 - - G#5 - C#6 - B5 - G#5 - E5 -',
  'A5 - - G#5 - - E5 - C#5 - E5 - A5 - C#6 -',
  'B5 - - - - - - - B5 . B5 . A5 - F#5 -',
  'D#5 - F#5 - A5 - F#5 - D#5 - B4 - F#4 G#4 A4 B4',
].map((bar) => bar.replace(/[A-G][#b]?\d/g, (n) => tr(n, -12)));

const chords = ROOTS.map((r) => `${power(tr(r, 12))} - - - - - - - ${power(tr(r, 12))} - - - - - - -`);

// stomp, stomp, CLAP
const STOMP = 'k . k . c . . . k . k . c . . .';
const drums = Array.from({ length: 16 }, (_, i) => (i % 8 === 7 ? 'k . k . c . . . k k k k c c c c' : i % 4 === 0 ? 'xk . k . c . . . k . k . c . . .' : STOMP));

export const rampage4: Song = {
  bpm: 120,
  parts: [
    { inst: 'drums', bars: drums },
    { inst: 'bass', bars: bass, vol: 0.85 },
    { inst: 'grit', bars: lead, layer: 1 },
    { inst: 'guitar', bars: chords, layer: 1, vol: 0.6 },
    { inst: 'drums', bars: busyHats(), layer: 2, vol: 0.8 },
    { inst: 'alarm', bars: alarmLine(ROOTS), layer: 2, vol: 0.7 },
  ],
};
