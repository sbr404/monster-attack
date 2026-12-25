import type Phaser from 'phaser';
import { ComicTuning } from '../config/game';
import type { GameEvents } from './GameEvents';
import { comicPage, showComic, type ComicOccasion } from './Comics';
import type { CharacterDef } from '../config/characters';

/** What a cue needs from the level. */
export interface ComicCueHost {
  registry: Phaser.Data.DataManager;
  textures: Phaser.Textures.TextureManager;
  events: GameEvents;
  def: CharacterDef;
  /** Seconds of game time. */
  now(): number;
  /** No pages now (a cutscene, a mini-game, Giga, the level won). */
  quiet(): boolean;
  /** The building style around her (the street shots). */
  style(): string | undefined;
  scream: () => string;
}

/**
 * Plays comic pages on gameplay moments (`ComicTuning.cues`): ALL OUT and Mega always, a broken line the first time then
 * at a chance; the actions (the squish quirk, eating, a stomp that kills) the first time each level, then at 1 in `odds`.
 * One page at a time, at least `gap` s apart; a cue that comes too soon is dropped.
 */
export class ComicCues {
  private seen = new Set<ComicOccasion>();
  private next = 0;

  constructor(private h: ComicCueHost) {
    h.events.onT('comicCue', (o) => this.cue(o as ComicOccasion));
    h.events.onT('lineBroken', () => this.cue('lineBroken'));
    h.registry.events.on('changedata-wanted', this.onWanted, this);
  }

  private onWanted(_p: unknown, v: number | null) {
    if (v === 4) this.cue('allOut');
  }

  destroy() {
    this.h.registry.events.off('changedata-wanted', this.onWanted, this);
  }

  cue(o: ComicOccasion) {
    const C = ComicTuning.cues;
    if (this.h.quiet() || this.h.now() < this.next) return;
    const first = !this.seen.has(o);
    const chance = (C.always as readonly string[]).includes(o) ? 1 : first ? 1 : o === 'lineBroken' ? C.lineOdds : 1 / C.odds;
    this.seen.add(o);
    if (Math.random() >= chance) return;
    const page = comicPage(this.h.def, this.h.textures, o, this.h.scream, this.h.style());
    if (!page) return;
    this.next = this.h.now() + C.gap;
    showComic(this.h.registry, page);
  }
}
