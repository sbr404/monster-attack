import type * as Phaser from 'phaser';
import { CAST_FRAMES, type CastId } from '../assets/art/cast';
import { EL_RIDER_COUNT } from '../assets/art/eltrain';
import { castLines, cutLines, toneOf, type CharacterDef, type ReactionMood, type SayKind } from '../config/characters';
import { ComicTuning } from '../config/game';
import { reactionFace } from './Reactions';

/**
 * Comic pages: for a big moment, a full-height column of two panels (top, bottom: slots 0 and 1) slides in over the
 * right of the screen and plays a few beats: each beat puts new content into a panel (it slides in, the old slides
 * out; with `from` the other slot, it comes from that panel's side, as if moving across), may say a line and may
 * slam a big word across the gutter. Drawn by `ComicView` (registry `comic`).
 */
export type ComicOccasion = 'leveled' | 'allOut' | 'lineBroken' | 'mega' | 'tank' | 'setPiece' | 'squish' | 'eat' | 'crush';
export const COMIC_OCCASIONS: readonly ComicOccasion[] = ['squish', 'eat', 'crush', 'leveled', 'allOut', 'lineBroken', 'mega', 'tank', 'setPiece'];

export type ComicContent =
  | { kind: 'face'; key: string; mood: ReactionMood }
  /** Her mouth strip (`mouth_<id>`) at `frame`; `chew`: chewing (open / chomp), blood dribbling from `lip` (frame px). */
  | { kind: 'mouth'; key: string; frame: number; mood: ReactionMood; chew?: boolean; lip?: { x: number; y: number } }
  | { kind: 'cast'; frame: number }
  | { kind: 'tiny'; rider: number }
  /** Her hand (Stadium Snack's grab hand, 1x): `rider` held in the fist, squished (`squish`: blood), or empty (`rider` -1, open);
   * `palm`: open, `rider` standing on it; `bite`: her teeth snap shut on it there. */
  | { kind: 'hand'; rider: number; tone: number; squish: boolean; palm?: boolean; bite?: boolean }
  /** A tilted street shot (facade in `style`): a police cruiser screeches in, lights flashing, and its officers jump out. */
  | { kind: 'raid'; style: string }
  /** The army's line broken, a night street shot: the bunker in ruins, soldiers running off, tanks rolling away. */
  | { kind: 'rout'; style: string }
  /** Mega: her green foot on the street grows until it towers out of the picture. */
  | { kind: 'grow'; style: string; tone: number }
  /** Mega: a building on the street; her huge foot slams down on it and obliterates it. */
  | { kind: 'megaStomp'; style: string; tone: number }
  /** A tiny alone in the panel, trembling; `stomp`: her bare foot (`comicFoot`) slams down on it. */
  | { kind: 'stomp'; rider: number; stomp: boolean; tone: number };

export interface ComicBeat {
  slot?: 0 | 1;
  content?: ComicContent;
  text?: string;
  word?: string;
  /** Seconds after the beat the word slams in (default: with it). */
  wordAt?: number;
  /** Content arrives from the other panel (slides across the gutter). */
  from?: 0 | 1;
  /** Plays together with the beat before (no wait). */
  with?: boolean;
  /** Changes the panel in place (a cut with a jolt, no slide): the same shot, a moment later. */
  swap?: boolean;
  /** Extra seconds before this beat (time to read the one before). */
  wait?: number;
}

export interface ComicPage {
  id: number;
  beats: ComicBeat[];
}

let pageId = 0;
const pick = <T>(a: readonly T[]): T | undefined => (a.length ? a[(Math.random() * a.length) | 0] : undefined);

/** Builds the page for an occasion from her faces, lines and the cast. Null if she has no face to show. */
/** `street`: the building style around her (the All Out page's street shot). */
export function comicPage(def: CharacterDef, textures: Phaser.Textures.TextureManager, occasion: ComicOccasion, scream: () => string, street = 'brick'): ComicPage | null {
  const face = (mood: ReactionMood): ComicContent | null => {
    const key = reactionFace(textures, def, mood);
    return key ? { kind: 'face', key, mood } : null;
  };
  const her = (line: SayKind) => pick(def.lines[line] ?? []);
  const cast = (who: CastId, line: string): ComicBeat => ({ slot: 1, content: { kind: 'cast', frame: CAST_FRAMES.indexOf(who) }, text: pick(castLines(def, line)) });
  const tiny = (): ComicBeat => ({ slot: 1, content: { kind: 'tiny', rider: (Math.random() * EL_RIDER_COUNT) | 0 }, text: scream() });
  const tone = toneOf(def);
  const rider = (Math.random() * EL_RIDER_COUNT) | 0;
  const standard = (mood: ReactionMood, line: SayKind, them: ComicBeat, word: string): ComicBeat[] | null => {
    const f = face(mood);
    return f ? [{ slot: 0, content: f, text: her(line) }, them, { word }] : null;
  };
  let beats: ComicBeat[] | null = null;
  switch (occasion) {
    case 'squish': {
      // a tiny on her open palm; her grin; the fist closes in a splatter; her face goes blissful
      const grin = comicFace(textures, def, 'grin') ?? face('gloat');
      const savor = comicFace(textures, def, 'savor') ?? face('happy');
      if (grin && savor)
        beats = [
          { slot: 0, content: { kind: 'hand', rider, tone, squish: false, palm: true }, text: scream() },
          { slot: 1, content: grin, text: her('squeeze') },
          { slot: 0, swap: true, content: { kind: 'hand', rider, tone, squish: true }, word: 'SQUISH!' },
          { slot: 1, swap: true, content: savor },
        ];
      break;
    }
    case 'eat': {
      // a tiny on her open palm; her grin; her teeth snap shut on it in a splatter; her bloody mouth chewing
      const grin = comicFace(textures, def, 'grin') ?? face('gloat');
      const key = `mouth_${def.id}`;
      const chew: ComicContent | null =
        def.mouth && textures.exists(key) ? { kind: 'mouth', key, frame: 1, mood: 'happy', chew: true, lip: { x: def.mouth.x, y: def.mouth.y } } : (comicFace(textures, def, 'savor') ?? face('happy'));
      if (grin && chew)
        beats = [
          { slot: 0, content: { kind: 'hand', rider, tone, squish: false, palm: true }, text: scream() },
          { slot: 1, content: grin, text: her('eat') },
          { slot: 0, swap: true, content: { kind: 'hand', rider, tone, squish: false, palm: true, bite: true }, word: 'CHOMP!', wordAt: biteAt() },
          { slot: 1, swap: true, content: chew },
        ];
      break;
    }
    case 'crush': {
      // her grin (top); a tiny alone, trembling (bottom); her foot slams down on it in a splatter; her face goes blissful
      const grin = comicFace(textures, def, 'grin') ?? face('gloat');
      const savor = comicFace(textures, def, 'savor') ?? face('happy');
      if (grin && savor)
        beats = [
          { slot: 0, content: grin, text: her('laugh') },
          { slot: 1, content: { kind: 'stomp', rider, stomp: false, tone: toneOf(def) }, text: scream() },
          { slot: 1, swap: true, content: { kind: 'stomp', rider, stomp: true, tone: toneOf(def) }, word: 'CRUNCH!', wordAt: (ComicTuning.foot.waitMs + ComicTuning.foot.fallMs) / 1000 },
          { slot: 0, swap: true, content: savor },
        ];
      break;
    }
    case 'leveled':
      beats = standard('gloat', 'laugh', tiny(), 'KA-BOOM!');
      break;
    case 'allOut': {
      // the chief calls all units (bottom); she laughs (top); a cruiser screeches in (bottom); her grin, ready (top)
      const grin = comicFace(textures, def, 'grin') ?? face('gloat');
      const savor = comicFace(textures, def, 'savor') ?? face('happy');
      const line = (n: number) => pick(cutLines(def, `comicAllOut${n}`)) ?? her('laugh');
      if (grin && savor)
        beats = [
          cast('chief', 'comicAllOut'),
          { slot: 0, content: savor, text: line(1) },
          { slot: 1, content: { kind: 'raid', style: street }, word: 'ALL OUT!', wordAt: (ComicTuning.raid.inMs + ComicTuning.raid.driveMs) / 1000 },
          { slot: 0, swap: true, content: grin, text: line(2) },
        ];
      break;
    }
    case 'lineBroken': {
      // the general calls the retreat (bottom); she laughs (top); the line runs (bottom); her grin (top)
      const grin = comicFace(textures, def, 'grin') ?? face('gloat');
      const savor = comicFace(textures, def, 'savor') ?? face('happy');
      const line = (n: number) => pick(cutLines(def, `comicLine${n}`)) ?? her('laugh');
      if (grin && savor)
        beats = [
          cast('general', 'comicLine'),
          { slot: 0, content: savor, text: line(1) },
          { slot: 1, content: { kind: 'rout', style: street }, word: 'LINE BROKEN!' },
          { slot: 0, swap: true, content: grin, text: line(2) },
        ];
      break;
    }
    case 'mega': {
      // her laugh (bottom); her foot grows on the street (top); her grin (bottom); the huge foot stomps the city (top)
      const grin = comicFace(textures, def, 'grin') ?? face('gloat');
      const savor = comicFace(textures, def, 'savor') ?? face('happy');
      const line = (n: number) => pick(cutLines(def, `comicMega${n}`)) ?? her('mega');
      const M = ComicTuning.mega;
      if (grin && savor)
        beats = [
          { slot: 1, content: savor, text: line(1) },
          { slot: 0, content: { kind: 'grow', style: street, tone: toneOf(def) }, word: 'MEGA!', wordAt: (M.growAt + (M.sizes.length - 2) * M.growGap) / 1000 },
          { slot: 1, swap: true, content: grin, text: line(2) },
          { slot: 0, wait: M.pause, content: { kind: 'megaStomp', style: street, tone: toneOf(def) }, word: 'BOOM!', wordAt: (M.stompWait + M.stompFall) / 1000 },
        ];
      break;
    }
    case 'tank':
      beats = standard('gloat', 'laugh', cast('general', 'comicTank'), 'CRUNCH!');
      break;
    case 'setPiece':
      beats = standard('gloat', 'win', tiny(), 'KER-SPLOOSH!');
      break;
  }
  return beats ? { id: ++pageId, beats } : null;
}

/** Her comic face for a moment (`CharacterDef.comicFaces`: a file in `faces/`, found among her reaction faces), else null. */
function comicFace(textures: Phaser.Textures.TextureManager, def: CharacterDef, which: 'grin' | 'savor'): ComicContent | null {
  const name = def.comicFaces?.[which];
  if (!name) return null;
  for (const [mood, files] of Object.entries(def.reactions ?? {}) as [ReactionMood, string | string[]][]) {
    const n = [files].flat().findIndex((f) => f.endsWith(`/${name}.png`));
    const key = `react_${def.id}_${mood}_${n}`;
    if (n >= 0 && textures.exists(key)) return { kind: 'face', key, mood };
  }
  return null;
}

/** Seconds from the bite beat to the teeth snapping shut. */
const biteAt = () => (ComicTuning.bite.inMs + ComicTuning.bite.waitMs + ComicTuning.bite.snapMs) / 1000;

export function showComic(registry: Phaser.Data.DataManager, page: ComicPage | null) {
  if (page) registry.set('comic', page);
}
