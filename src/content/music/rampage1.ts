import type { Song } from './index';
import { from, tr } from './notation';

/**
 * Level 1's rampage (Sleepy Pines): bouncy and cheeky, a surf twang. A major, 150 BPM, 16 bars
 * (A A D A | D D A A | E D A F#m | D E A E). Layers build with the action (`MusicTuning.layerAt`):
 * 0 bass and drums, 1 the surf lead and offbeat chops, 2 sixteenth hats, crashes and a siren-like alarm line.
 */

const ROOTS = ['A1', 'A1', 'D2', 'A1', 'D2', 'D2', 'A1', 'A1', 'E2', 'D2', 'A1', 'F#2', 'D2', 'E2', 'A1', 'E2'];
/** Chord tones for the chops (a triad around middle C). */
const TRIAD: Record<string, string> = { A1: 'A3+C#4+E4', D2: 'A3+D4+F#4', E2: 'B3+E4+G#4', 'F#2': 'A3+C#4+F#4' };

const bass = ROOTS.map((r) => from(r, '0 . 7 . 12 . 7 . 0 . 7 . 12 10 7 .'));

const lead = [
  'E5 - C#5 - A4 - - - B4 - C#5 - E5 - - -',
  'F#5 - E5 - C#5 - E5 - - - . . A4 - B4 -',
  'D5 - F#5 - A5 - F#5 - D5 - - - E5 - F#5 -',
  'E5 - - - C#5 - - - A4 - - - . . . .',
  'D5 - - - A4 - D5 - F#5 - - - E5 - D5 -',
  'A5 - F#5 - D5 - F#5 - A5 - B5 - A5 - F#5 -',
  'E5 - C#5 - E5 - A5 - - - E5 - C#5 - A4 -',
  'B4 - C#5 - A4 - - - - - - - . . . .',
  'G#4 - B4 - E5 - B4 - G#5 - - - F#5 - E5 -',
  'F#5 - - - D5 - A4 - D5 - F#5 - A5 - - -',
  'C#6 - - - A5 - E5 - C#5 - E5 - A5 - - -',
  'A5 - G#5 - F#5 - C#5 - F#5 - - - . . . .',
  'D5 - F#5 - A5 - - - B5 - A5 - F#5 - - -',
  'E5 - G#5 - B5 - - - G#5 - - - E5 - - -',
  'A5 - - - E5 - - - C#5 - - - A4 - - -',
  'B4 - - - G#4 - B4 - E5 - - - . . . .',
];

const chops = ROOTS.map((r) => {
  const c = TRIAD[r];
  return `. . ${c} . . . ${c} . . . ${c} . . . ${c} .`;
});

// the alarm: root and fifth, two octaves up, each swelling like a siren
const alarm = ROOTS.map((r) => `${tr(r, 36)} - - - - - - - ${tr(r, 43)} - - - - - - -`);

const BEAT = 'k . h . s . h . k . k h s . h .';
const FILL = 'k . h . s . h . s . s s t t s s';
const drums = [BEAT, BEAT, BEAT, BEAT, BEAT, BEAT, BEAT, FILL, BEAT, BEAT, BEAT, BEAT, BEAT, BEAT, BEAT, FILL];
const busy = Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? 'xk h h h h h h h k h k h h h h h' : 'h h h h h h h h h h h h h h h h'));

export const rampage1: Song = {
  bpm: 150,
  parts: [
    { inst: 'drums', bars: drums },
    { inst: 'bass', bars: bass, vol: 0.9 },
    { inst: 'surf', bars: lead, layer: 1 },
    { inst: 'chop', bars: chops, layer: 1, vol: 0.8 },
    { inst: 'drums', bars: busy, layer: 2, vol: 0.8 },
    { inst: 'alarm', bars: alarm, layer: 2, vol: 0.7 },
  ],
};
