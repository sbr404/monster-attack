import type { InstKey } from '../../systems/audio/instruments';
import { boot, clear, gameover, lose, win } from './jingles';
import { rampage1 } from './rampage1';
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

export const SONGS = { theme, rampage1, boot, clear, gameover, win, lose } satisfies Record<string, Song>;
export type SongId = keyof typeof SONGS;

/** Each level's rampage track (levels without one yet borrow level 1's). */
export const LEVEL_MUSIC: Partial<Record<number, SongId>> = { 1: 'rampage1' };
export const levelMusic = (level: number): SongId => LEVEL_MUSIC[level] ?? 'rampage1';
