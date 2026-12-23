import type { Song } from './index';
import { from, rest } from './notation';
import { lead, THEME_CHORDS } from './theme';

/**
 * The end credits: the main theme slowed to a swaggering, wistful 92 BPM. Held chords, a chiming arpeggio, a soft
 * kick and rim, the hook on the lead over the riff and chorus. 16 bars.
 */

const MINOR = new Set([0, 1, 4, 5, 8, 12]);
const PAD: Record<string, string> = { E2: 'E3+G3+B3', C2: 'C3+E3+G3', D2: 'D3+F#3+A3', A1: 'A2+C3+E3', B1: 'B2+D#3+F#3' };

const pad = THEME_CHORDS.map((r) => `${PAD[r]} - - - - - - - - - - - - - - .`);
const bass = THEME_CHORDS.map((r) => from(r, '0 - - - - - . 0 7 - - - 12 - 10 -'));
const chime = THEME_CHORDS.map((r, i) => from(r.replace(/\d/, (d) => String(Number(d) + 3)), MINOR.has(i) ? '0 . 3 . 7 . 12 . 15 . 12 . 7 . 3 .' : '0 . 4 . 7 . 12 . 16 . 12 . 7 . 4 .'));

// the hook from the first bar (the theme rests for its first four)
const tune = [...lead.slice(4, 8), ...lead.slice(4, 8), ...lead.slice(8, 15), 'D#5 - - - - - - - - - - - . . . .'];

const SOFT = 'k . . . s . . . k . k . s . . .';
const drums = [rest(), rest(), ...Array(13).fill(SOFT), 'k . . . s . . . s . s . s s s s'];

export const credits: Song = {
  bpm: 92,
  parts: [
    { inst: 'pad', bars: pad, vol: 0.7 },
    { inst: 'bass', bars: bass, vol: 0.8 },
    { inst: 'chime', bars: chime, vol: 0.4 },
    { inst: 'lead', bars: tune, vol: 0.8 },
    { inst: 'drums', bars: drums, vol: 0.6 },
  ],
};
