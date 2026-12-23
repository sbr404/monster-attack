import type { Song } from './index';
import { from, tr } from './notation';

/**
 * Level 1's rampage (Sleepy Pines): a bouncy groove with a gritty blues-rock lead. A major, 150 BPM, 16 bars
 * (A A D A | D D A A | E D A F#m | D E A E). Layers build with the action (`MusicTuning.layerAt`):
 * 0 bass and drums, 1 the overdriven lead and offbeat power-chord chops, 2 sixteenth hats, crashes and a siren-like alarm line.
 */

const ROOTS = ['A1', 'A1', 'D2', 'A1', 'D2', 'D2', 'A1', 'A1', 'E2', 'D2', 'A1', 'F#2', 'D2', 'E2', 'A1', 'E2'];
/** Power chords for the chops (no thirds, so the bluesy lead can bend them). */
const TRIAD: Record<string, string> = { A1: 'A3+E4', D2: 'D4+A4', E2: 'E4+B4', 'F#2': 'F#3+C#4' };

const bass = ROOTS.map((r) => from(r, '0 . 7 . 12 . 7 . 0 . 7 . 12 10 7 .'));

// a blues-rock line on top (minor third, flat seventh and the blue note over the major chords: attitude)
const lead = [
  'A4 . A4 C5 - . A4 . D5 - Eb5 E5 - . C5 .',
  'A4 - - - G4 - E4 - G4 A4 - - . . . .',
  'D5 . D5 F5 - . D5 . G5 - Ab5 A5 - . F5 .',
  'E5 - C5 - A4 - - - . . G4 A4 - - - .',
  'A5 - - - G5 - F5 - D5 - - - C5 D5 - .',
  'F5 - D5 - C5 - A4 - C5 - D5 - F5 - G5 -',
  'A5 - - - - - G5 E5 - - C5 - D5 - Eb5 -',
  'E5 - - - C5 - A4 - - - - - . . . .',
  'E5 . E5 G5 - . E5 . A5 - Bb5 B5 - . G5 .',
  'A5 - - - F5 - D5 - - - C5 - D5 - - -',
  'C6 - - - A5 - G5 - Eb5 - E5 - - - A4 -',
  'F#5 - - - E5 - C#5 - A4 - - - . . . .',
  'D5 . D5 F5 - . D5 . A5 - G5 F5 - . D5 .',
  'E5 - G5 - B5 - - - Bb5 - A5 - G5 - E5 -',
  'A5 - - - G5 - E5 - C5 - - - A4 - - -',
  'B4 - - - G#4 - B4 - E5 - - - . . . .',
].map((bar) => bar.replace(/[A-G][#b]?\d/g, (n) => tr(n, -12)));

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
    { inst: 'grit', bars: lead, layer: 1 },
    { inst: 'chop', bars: chops, layer: 1, vol: 0.8 },
    { inst: 'drums', bars: busy, layer: 2, vol: 0.8 },
    { inst: 'alarm', bars: alarm, layer: 2, vol: 0.7 },
  ],
};
