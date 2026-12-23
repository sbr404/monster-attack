import type { Song } from './index';

/** One-shots (`Music.jingle`): they play once over the loop (ducked under them) or instead of it. */

/** The arcade board's power-on chime (splash screen). */
export const boot: Song = {
  bpm: 200,
  loop: false,
  parts: [
    { inst: 'chime', bars: ['E5 B5 E6 - - - - - - - - - - - - -'] },
    { inst: 'pad', bars: ['. . E3+B3+E4 - - - - - - - - - - - - -'], vol: 0.8 },
  ],
};

/** Level cleared: a rising brag, then a held chord. */
export const clear: Song = {
  bpm: 150,
  loop: false,
  parts: [
    { inst: 'lead', bars: ['E4 - G4 - B4 - E5 - - - D5 - E5 - - -', 'G5 - - - F#5 - G5 - B5 - - - - - - -', '- - - - - - - - . . . . . . . .'] },
    { inst: 'guitar', bars: ['E3+B3 - - - - - - - C4+G4 - - - D4+A4 - - -', 'E4+B4 - - - - - - - - - - - - - - -', '- - - - - - - - . . . . . . . .'] },
    { inst: 'bass', bars: ['E2 - - - - - - - C2 - - - D2 - - -', 'E2 - - - - - - - - - - - - - - -', '- - - - . . . . . . . . . . . .'] },
    { inst: 'drums', bars: ['xk . . . s . . . k . s . k . s s', 'xk . . . . . . . . . . . . . . .', rest16()] },
  ],
};

/** Game over: the comic sad trombone. */
export const gameover: Song = {
  bpm: 92,
  loop: false,
  parts: [
    { inst: 'trombone', bars: ['Bb3 - - - A3 - - - Ab3 - - - G3 - - -', '- - - - - - - - - - - . . . . .'] },
    { inst: 'drums', bars: ['. . . . . . . . . . . . . . . .', '. . . . . . . . t . . . . . . .'] },
  ],
};

/** Mini-game won: a quick bright run. */
export const win: Song = {
  bpm: 180,
  loop: false,
  parts: [
    { inst: 'lead', bars: ['C5 E5 G5 C6 - - - - - - - - . . . .'] },
    { inst: 'pad', bars: ['C4+E4+G4 - - - - - - - - - - - . . . .'], vol: 0.8 },
    { inst: 'drums', bars: ['k . . . xk . . . . . . . . . . .'] },
  ],
};

/** Mini-game lost: wah, wah, waaah. */
export const lose: Song = {
  bpm: 120,
  loop: false,
  parts: [{ inst: 'trombone', bars: ['G3 - - F#3 - - F3 - - - - - - - . .'] }],
};

function rest16() {
  return '. . . . . . . . . . . . . . . .';
}
