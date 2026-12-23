import type { Song } from './index';
import { from } from './notation';

/**
 * The mini-game loop: tense, A minor, 140 BPM, 8 bars (Am Am F E twice). Layer 0 is a pulse with no drums (a
 * staccato bass, a ticking arpeggio, a held drone), so the rhythm games (Subway Rush, the garage) keep their own
 * speeding beat clear; layer 1 adds four-on-the-floor drums for the rest (`MiniGame.musicLevel`).
 */

const ROOTS = ['A1', 'A1', 'F1', 'E1', 'A1', 'A1', 'F1', 'E1'];
const ARP: Record<string, string> = { A1: '0 3 7 12', F1: '0 4 7 12', E1: '0 4 7 11' };

const bass = ROOTS.map((r) => from(r, '0 . 0 . 0 . 0 . 0 . 0 . 0 . 12 .'));
const arp = ROOTS.map((r) => from(tr2(r), Array(4).fill(ARP[r]).join(' ')));
const drone = ROOTS.map((r) => from(r, '24+31 - - - - - - - - - - - - - - .'));

const drums = [...Array(7).fill('k . h . s . h . k . h . s . h h'), 'k . h . s . h . s s s s s s s s'];

export const minigame: Song = {
  bpm: 140,
  parts: [
    { inst: 'bass', bars: bass, vol: 0.85 },
    { inst: 'pluck', bars: arp, vol: 0.5 },
    { inst: 'pad', bars: drone, vol: 0.55 },
    { inst: 'drums', bars: drums, layer: 1 },
  ],
};

/** The arpeggio two octaves above the bass. */
function tr2(r: string) {
  return r.replace(/\d/, (d) => String(Number(d) + 3));
}
