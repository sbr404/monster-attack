import type { InstKey } from '../../systems/audio/instruments';
import { credits } from './credits';
import { boot, clear, gameover, lose, win } from './jingles';
import { lobby } from './lobby';
import { mega } from './mega';
import { minigame } from './minigame';
import { rampage1 } from './rampage1';
import { rampage2 } from './rampage2';
import { rampage3 } from './rampage3';
import { rampage4 } from './rampage4';
import { snack } from './snack';
import { theme } from './theme';

/**
 * The game's music as data (played by `systems/audio/Music.ts`; note syntax in `notation.ts`).
 * A song is a tempo and a list of parts; each part is an instrument and its bars, repeated to the longest part's
 * length. `layer` sets when a part joins in (0 always, 1 and 2 as the action builds); `loop: false` makes a jingle.
 */
export interface Part {
  inst: InstKey;
  bars: string[];
  /** Volume (default 1). */
  vol?: number;
  /** Intensity at which it plays (0 always; the rampage tracks add 1 and 2). */
  layer?: number;
}

export interface Song {
  bpm: number;
  parts: Part[];
  /** Length in 16ths (default: the longest part). */
  steps?: number;
  /** False for one-shots (jingles); loops repeat seamlessly. */
  loop?: boolean;
}

export const SONGS = { theme, lobby, credits, mega, rampage1, rampage2, rampage3, rampage4, minigame, snack, boot, clear, gameover, win, lose } satisfies Record<string, Song>;
export type SongId = keyof typeof SONGS;

/** Each level's rampage track (the test street plays level 1's). */
export const LEVEL_MUSIC: Partial<Record<number, SongId>> = { 1: 'rampage1', 2: 'rampage2', 3: 'rampage3', 4: 'rampage4' };
/**
 * Songs replaced by real audio files: `public/music/<id>.ogg` (a layered song: `<id>.ogg` is its base layer,
 * `<id>-1.ogg`, `<id>-2.ogg` the layers that join in). The number is how many layer files it has; a file that fails
 * to load falls back to the generated song. Loops should loop seamlessly.
 */
export const MUSIC_FILES: Partial<Record<SongId, number>> = {};

export const levelMusic = (level: number): SongId => LEVEL_MUSIC[level] ?? 'rampage1';
