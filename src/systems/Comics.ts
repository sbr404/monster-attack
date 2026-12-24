import type * as Phaser from 'phaser';
import { CAST_FRAMES, type CastId } from '../assets/art/cast';
import { EL_RIDER_COUNT } from '../assets/art/eltrain';
import { castLines, type CharacterDef, type ReactionMood, type SayKind } from '../config/characters';
import { reactionFace } from './Reactions';

/**
 * Comic pages: for a big moment, two or three slanted panels slam onto the screen one after another
 * (her face, the other side, a big comic word), hold, and fly off. Drawn by UIScene (registry `comic`).
 * Built from art the game already has: reaction faces, the `cast` busts, El Train riders, the scream burst.
 */
export type ComicOccasion = 'leveled' | 'allOut' | 'lineBroken' | 'mega' | 'tank' | 'setPiece' | 'quirk';
export const COMIC_OCCASIONS: readonly ComicOccasion[] = ['leveled', 'allOut', 'lineBroken', 'mega', 'tank', 'setPiece', 'quirk'];

export type ComicPanel =
  | { kind: 'face'; key: string; mood: ReactionMood; text: string }
  | { kind: 'cast'; frame: number; mood: ReactionMood; text: string }
  | { kind: 'tiny'; rider: number; text: string }
  | { kind: 'word'; text: string };

export interface ComicPage {
  id: number;
  panels: ComicPanel[];
}

interface PageSpec {
  /** Her face: mood, and her line (`SayKind`, or a section of lines.txt). */
  her: { mood: ReactionMood; line: SayKind };
  /** The other side: a cast bust with a `[cast.<line>]` line, or a screaming tiny. */
  them: { who: CastId; line: string } | 'tiny';
  word: string;
}

const PAGES: Record<ComicOccasion, PageSpec> = {
  leveled: { her: { mood: 'gloat', line: 'laugh' }, them: 'tiny', word: 'KA-BOOM!' },
  allOut: { her: { mood: 'gloat', line: 'laugh' }, them: { who: 'chief', line: 'comicAllOut' }, word: 'ALL OUT!' },
  lineBroken: { her: { mood: 'happy', line: 'laugh' }, them: { who: 'general', line: 'comicLine' }, word: 'LINE BROKEN!' },
  mega: { her: { mood: 'happy', line: 'mega' }, them: 'tiny', word: 'MEGA!' },
  tank: { her: { mood: 'gloat', line: 'laugh' }, them: { who: 'general', line: 'comicTank' }, word: 'CRUNCH!' },
  setPiece: { her: { mood: 'gloat', line: 'win' }, them: 'tiny', word: 'KER-SPLOOSH!' },
  quirk: { her: { mood: 'happy', line: 'quirk' }, them: 'tiny', word: 'SQUISH!' },
};

let pageId = 0;
const pick = <T>(a: readonly T[]): T => a[(Math.random() * a.length) | 0];

export function comicPage(def: CharacterDef, textures: Phaser.Textures.TextureManager, occasion: ComicOccasion, scream: () => string): ComicPage | null {
  const spec = PAGES[occasion];
  const key = reactionFace(textures, def, spec.her.mood);
  if (!key) return null;
  const herLines = def.lines[spec.her.line] ?? [];
  const panels: ComicPanel[] = [{ kind: 'face', key, mood: spec.her.mood, text: herLines.length ? pick(herLines) : '' }];
  if (spec.them === 'tiny') panels.push({ kind: 'tiny', rider: (Math.random() * EL_RIDER_COUNT) | 0, text: scream() });
  else {
    const lines = castLines(def, spec.them.line);
    panels.push({ kind: 'cast', frame: CAST_FRAMES.indexOf(spec.them.who), mood: 'angry', text: lines.length ? pick(lines) : '' });
  }
  panels.push({ kind: 'word', text: spec.word });
  return { id: ++pageId, panels };
}

export function showComic(registry: Phaser.Data.DataManager, page: ComicPage | null) {
  if (page) registry.set('comic', page);
}
