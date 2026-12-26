import { ReactionTuning as T } from '../config/game';
import type { CharacterDef, ReactionMood } from '../config/characters';
import type { GameEvents } from './GameEvents';

/** What the HUD shows (registry `reaction`): the face texture and the mood (the frame's colour). */
export interface ReactionShot {
  id: number;
  key: string;
  mood: ReactionMood;
  /** Her chewing close-up (the El Train mouth strip, `mouth_<id>`): the HUD flips open / chomp. */
  chew?: boolean;
}

let shotId = 0;

/**
 * A face for a reaction: a random one of hers, but an angry moment gets her angry face (if she has
 * one) and a happy one never does. Falls back to her portrait (`face_<id>`); null if she has neither.
 */
export function reactionFace(textures: Phaser.Textures.TextureManager, def: CharacterDef, mood: ReactionMood): string | null {
  // every face she has for a mood (`react_<id>_<mood>_<n>`)
  const keys = (m: ReactionMood) => [def.reactions?.[m] ?? []].flat().map((_, n) => `react_${def.id}_${m}_${n}`).filter((k) => textures.exists(k));
  const angry = keys('angry');
  if (mood === 'angry' && angry.length) return angry[(Math.random() * angry.length) | 0];
  const pool = [...keys('gloat'), ...keys('happy')];
  if (pool.length) return pool[(Math.random() * pool.length) | 0];
  return textures.exists(`face_${def.id}`) ? `face_${def.id}` : null;
}

/** One of her faces by file name (`faces/<name>.png`, found among her reaction faces): its texture key, else null. */
export function namedFace(textures: Phaser.Textures.TextureManager, def: CharacterDef, name: string): { key: string; mood: ReactionMood } | null {
  for (const [mood, files] of Object.entries(def.reactions ?? {}) as [ReactionMood, string | string[]][]) {
    const n = [files].flat().findIndex((f) => f.endsWith(`/${name}.png`));
    const key = `react_${def.id}_${mood}_${n}`;
    if (n >= 0 && textures.exists(key)) return { key, mood };
  }
  return null;
}

/** The select screen's portrait: a random one of `CharacterDef.selectFaces`, else as `reactionFace`. */
export function selectFace(textures: Phaser.Textures.TextureManager, def: CharacterDef): string | null {
  const keys = (def.selectFaces ?? []).flatMap((m) =>
    m === 'face' ? [`face_${def.id}`] : [def.reactions?.[m] ?? []].flat().map((_, n) => `react_${def.id}_${m}_${n}`),
  ).filter((k) => textures.exists(k));
  return keys.length ? keys[(Math.random() * keys.length) | 0] : reactionFace(textures, def, 'happy');
}

/** A face that stays up (registry `portrait`, e.g. El Train's corner): framed like a reaction shot. */
export interface PortraitShot {
  key: string;
  mood: ReactionMood;
}

/**
 * Reaction shots: on big moments (a mini-game won or lost, a building leveled, a bus busted,
 * combo tiers, eating streaks, getting hurt) her framed face pops up in the HUD's lower left.
 * One at a time, with a cooldown; a mini-game's result always gets one.
 */
export class Reactions {
  private cool = 0;
  private eats: number[] = [];
  private time = 0;
  private low = false;

  constructor(
    private registry: Phaser.Data.DataManager,
    events: GameEvents,
    private def: CharacterDef,
    private textures: Phaser.Textures.TextureManager,
  ) {
    registry.set('reaction', null);
    events.onT('minigame', (won) => this.show(won ? 'gloat' : 'angry', true));
    events.onT('leveled', () => this.show('gloat'));
    events.onT('busted', () => this.show('happy'));
    events.onT('lineBroken', () => this.show('gloat', true));
    events.onT('combo', (tier, tiers) => tier >= T.comboFrom && this.show(tier >= tiers - 1 ? 'gloat' : 'happy'));
    events.onT('hurt', (n) => n >= T.hurt && this.show('angry'));
    events.onT('kill', (n, eaten) => {
      if (!eaten) return;
      for (let i = 0; i < n; i++) this.eats.push(this.time);
      this.eats = this.eats.filter((t) => this.time - t < T.eatWindow);
      if (this.eats.length >= T.eatStreak) {
        this.eats = [];
        // mid-chew, if she has a mouth close-up
        if (this.textures.exists(`mouth_${this.def.id}`)) this.show('happy', false, `mouth_${this.def.id}`);
        else this.show('happy');
      }
    });
  }

  update(dt: number, hp: number, maxHp: number) {
    this.time += dt;
    this.cool -= dt;
    const low = hp < maxHp * T.lowHp;
    if (low && !this.low) this.show('angry');
    this.low = low;
  }

  /** Pop her face up (skipped while one is up or cooling down, unless `force`; never in cutscenes). */
  show(mood: ReactionMood, force = false, chew?: string) {
    if (this.registry.get('cinematic') === 'cut') return;
    if (this.cool > 0 && !force) return;
    // mini-games keep their own faces on screen: only their result gets a shot
    if (this.registry.get('cinematic') && !force) return;
    const key = chew ?? reactionFace(this.textures, this.def, mood);
    if (!key) return;
    this.cool = T.cooldown;
    this.registry.set('reaction', { id: ++shotId, key, mood, chew: !!chew } satisfies ReactionShot);
  }
}
