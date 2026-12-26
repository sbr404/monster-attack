import * as Phaser from 'phaser';
import { castLines, cutLines, type ReactionMood, type SayKind } from '../config/characters';
import type { CastId } from '../assets/art/cast';
import { namedFace, reactionFace } from './Reactions';
import type { LevelDef } from '../config/levels';
import { CardTuning } from '../config/game';
import { announce } from './ComboSystem';
import { Music } from './audio/Music';
import type { Monster } from '../entities/Monster';
import { Assets } from '../assets/AssetLoader';
import type { ArmySystem } from './ArmySystem';
import type { CameraFx } from './CameraFx';
import type { InputMap } from './Input';
import { News, type NewsSection } from './News';
import type { Sfx } from './audio/Sfx';
import type { SfxKey } from './audio/synth';

/**
 * One step of a cutscene script. Steps run one after another; `s` is how long the step
 * holds before the next one starts (seconds).
 */
export type CutStep =
  /** Do nothing for a while. */
  | { do: 'wait'; s: number }
  /** The level's title card (name + tagline). */
  | { do: 'title'; s?: number }
  /** Any title card. */
  | { do: 'card'; text: string; sub?: string; s?: number }
  /** The giant says one of her lines: `line` a cutscene section (`[id.<line>]` in lines.txt), `kind` a regular one, or exactly `text`. */
  | { do: 'say'; line?: string; kind?: SayKind; text?: string; s?: number }
  /** She starts `dx` px from where she stands, outside the street if need be (to walk into the picture). */
  | { do: 'enter'; dx: number }
  /** Her pose (`CharacterDef.cutPose`, default victory) / her laugh (`cutLaugh`, else her laugh anim, else a bounce), held
   *  `for` seconds (default `s`; `s: 0` with a `for` lets the next step, e.g. her line, start at once); a `quiet` laugh says nothing. */
  | { do: 'pose'; s: number; for?: number }
  | { do: 'laugh'; s: number; for?: number; quiet?: boolean }
  /** She walks: `dir` -1 left / 1 right, for `s` seconds. */
  | { do: 'walk'; dir: -1 | 1; s: number }
  /** She plays an animation (`<anim>_<name>`) and holds it. */
  | { do: 'anim'; name: string; s: number; for?: number }
  /** the big red band (`announce`, big) */
  | { do: 'banner'; text: string; s?: number }
  /** her lost-a-mini-game pose (`<anim>_facepalm`) with the lose jingle; waits for it */
  | { do: 'facepalm'; s?: number }
  /** Victory jingle + her victory pose (with her win line). */
  | { do: 'victory'; s?: number }
  /** The camera looks `dx` px from her (and `zoom`), until `back`. */
  | { do: 'pan'; dx: number; dy?: number; zoom?: number; s?: number }
  | { do: 'back'; s?: number }
  /** The camera whips over to the level's set piece (`CutsceneHost.landmark`: the drive-in, the hospital, …) and holds; `back` returns. */
  | { do: 'setpiece'; dx?: number; zoom?: number; s?: number }
  /** A framed face with a speech bubble: hers in the lower left (`mood`, one of her reaction faces), or a tiny's in the lower
   *  right (`who`, a `cast` frame). `line`: her `[id.<line>]` lines, for `who` her own else `[cast.<line>]`. Stays `s` seconds. */
  | { do: 'face'; line: string; who?: CastId; mood?: ReactionMood; /** one of her faces by file name (`faces/<file>.png`) */ file?: string; s?: number }
  /** Army extras (`ArmySystem.parade`): `soldiers` and `tanks` lined up between `from` and `to` px from her, facing her; `retreat` sends them running. */
  | { do: 'troops'; from: number; to: number; soldiers: number; tanks: number }
  | { do: 'retreat'; s?: number }
  /** Screen shake (trauma 0..1). */
  | { do: 'shake'; trauma: number }
  /** Breaking news on the ticker. */
  | { do: 'news'; section: NewsSection }
  /** A sound effect (`synth.ts` recipe). */
  | { do: 'sfx'; key: SfxKey }
  /** Fade the picture to black (`out`) or back in. */
  | { do: 'fade'; out: boolean; s: number };

export type CutsceneScript = CutStep[];

export interface CutsceneHost {
  scene: Phaser.Scene;
  monster: Monster;
  cam: CameraFx;
  input: InputMap;
  sfx: Sfx;
  level: LevelDef;
  /** Where the level's set piece stands (x), for `setpiece`. */
  landmark: number | null;
  /** For `troops` / `retreat`. */
  army: ArmySystem;
}

/** A framed face in a cutscene (registry 'cutFace', drawn by the HUD): `side` -1 lower left (hers), 1 lower right (a tiny's). */
export interface CutFace {
  id: number;
  side: -1 | 1;
  key: string;
  frame?: number;
  mood: ReactionMood;
  text: string;
  s: number;
}
let faceId = 0;

/** Her framed face with a line from her `[id.<line>]` section (registry 'cutFace'), outside a cutscene too (mini-games); false without a face. */
export function showFace(scene: Phaser.Scene, def: Monster['def'], line: string, mood: ReactionMood, s: number, file?: string): boolean {
  const key = (file && namedFace(scene.textures, def, file)?.key) || reactionFace(scene.textures, def, mood);
  const pool = cutLines(def, line);
  if (!key || !pool.length) return false;
  scene.registry.set('cutFace', { id: ++faceId, side: -1, key, mood, text: pool[(Math.random() * pool.length) | 0], s } satisfies CutFace);
  return true;
}

/** Title cards are shown by the HUD (registry 'titleCard'). */
export interface TitleCard {
  id: number;
  text: string;
  sub?: string;
  /** Seconds on screen. */
  s: number;
}
let cardId = 0;

/**
 * Plays a cutscene on the street: the giant is locked (no input, no hunger), the HUD shows
 * the letterbox. Enter (or Space) skips to the end.
 */
export class Cutscene {
  private i = 0;
  private wait = 0;
  private faded = false;
  private panned = false;
  /** Where she stood before an `enter` step (she's back inside the street by the end). */
  private homeX: number | null = null;
  private bounds: Phaser.Geom.Rectangle | null = null;
  done = false;

  constructor(
    private h: CutsceneHost,
    private script: CutsceneScript,
    private onDone: () => void,
  ) {
    h.monster.locked = true;
    h.scene.registry.set('cinematic', 'cut');
  }

  update(dt: number) {
    if (this.done) return;
    if (this.h.input.pressed('start')) return this.end();
    this.wait -= dt;
    while (this.wait <= 0 && this.i < this.script.length) this.wait += this.run(this.script[this.i++]);
    if (this.wait <= 0 && this.i >= this.script.length) this.end();
  }

  /** Start one step; returns how long it holds. */
  private run(st: CutStep): number {
    const { monster, cam, scene, sfx, level } = this.h;
    switch (st.do) {
      case 'wait':
        return st.s;
      case 'title':
        return this.card(level.name, level.tagline, st.s ?? 2.4);
      case 'card':
        return this.card(st.text, st.sub, st.s ?? 2);
      case 'say': {
        const pool = st.line ? cutLines(monster.def, st.line) : [];
        if (pool.length) monster.sayText(pool[(Math.random() * pool.length) | 0]);
        else if (st.text) monster.sayText(st.text);
        else monster.say(st.kind ?? 'grab');
        return st.s ?? 1.4;
      }
      case 'enter':
        this.homeX ??= monster.x;
        // widen the physics world past the street's left end for the walk-in (the street floor is its bottom edge)
        this.bounds ??= new Phaser.Geom.Rectangle().setTo(scene.physics.world.bounds.x, scene.physics.world.bounds.y, scene.physics.world.bounds.width, scene.physics.world.bounds.height);
        scene.physics.world.setBounds(this.bounds.x + Math.min(0, st.dx), this.bounds.y, this.bounds.width - Math.min(0, st.dx), this.bounds.height);
        monster.body.reset(monster.x + st.dx, monster.y);
        return 0;
      case 'pose':
        monster.scriptPose(monster.def.cutPose ?? 'victory', st.for ?? st.s);
        return st.s;
      case 'laugh':
        monster.cutLaugh(st.for ?? st.s, st.quiet);
        return st.s;
      case 'walk':
        monster.scriptAx = st.dir;
        scene.time.delayedCall(st.s * 1000, () => (monster.scriptAx = 0));
        return st.s;
      case 'anim':
        monster.scriptPose(st.name, st.for ?? st.s);
        return st.s;
      case 'victory':
        sfx.play('victory', { vol: 0.9 });
        monster.victoryPose(st.s ?? 2.4);
        return st.s ?? 2.4;
      case 'pan':
        this.panned = true;
        cam.focus({ x: monster.x + st.dx, y: monster.body.y + monster.body.height / 2 + (st.dy ?? 0), zoom: st.zoom ?? 1, tilt: 0, lens: 0 });
        return st.s ?? 0;
      case 'back':
        this.panned = false;
        cam.focus(null);
        return st.s ?? 0;
      case 'setpiece': {
        if (this.h.landmark === null) return 0;
        this.panned = true;
        sfx.play('woosh');
        cam.focus({ x: this.h.landmark + (st.dx ?? 0), y: monster.body.y + monster.body.height / 2, zoom: st.zoom ?? 1, tilt: 0, lens: 0 });
        return st.s ?? 1.6;
      }
      case 'face': {
        const s = st.s ?? 1.8;
        const pick = (pool: string[]) => pool[(Math.random() * pool.length) | 0] ?? '...';
        const mood = st.mood ?? 'gloat';
        let face: CutFace;
        if (st.who) {
          face = { id: ++faceId, side: 1, key: 'cast', frame: Assets.frame('cast', st.who), mood: mood === 'gloat' ? 'happy' : mood, text: pick(castLines(monster.def, st.line)), s };
        } else {
          const key = (st.file && namedFace(scene.textures, monster.def, st.file)?.key) || reactionFace(scene.textures, monster.def, mood);
          if (!key) {
            monster.sayText(pick(cutLines(monster.def, st.line)));
            return s;
          }
          face = { id: ++faceId, side: -1, key, mood, text: pick(cutLines(monster.def, st.line)), s };
        }
        scene.registry.set('cutFace', face);
        return s;
      }
      case 'troops':
        this.h.army.parade(monster.x + st.from, monster.x + st.to, st.soldiers, st.tanks);
        return 0;
      case 'retreat':
        this.h.army.retreat();
        return st.s ?? 0;
      case 'shake':
        cam.shake(st.trauma);
        return 0;
      case 'news':
        News.breaking(scene.registry, st.section);
        return 0;
      case 'sfx':
        sfx.play(st.key);
        return 0;
      case 'banner':
        announce(scene.registry, st.text, 1, true);
        return st.s ?? 0;
      case 'facepalm': {
        Music.of(scene).jingle('lose');
        return Math.max(st.s ?? 0, monster.defeatPose());
      }
      case 'fade':
        this.faded = st.out;
        if (st.out) scene.cameras.main.fadeOut(st.s * 1000);
        else scene.cameras.main.fadeIn(st.s * 1000);
        return st.s;
    }
  }

  private card(text: string, sub: string | undefined, s: number): number {
    // long enough to read the line once it has typed on (and before it fades)
    if (sub) s = Math.max(s, CardTuning.typeDelay + sub.length * CardTuning.typeEach + CardTuning.read + CardTuning.fade);
    this.h.scene.registry.set('titleCard', { id: ++cardId, text, sub, s } satisfies TitleCard);
    return s;
  }

  /** Finished or skipped: everything back to normal, then the callback. */
  private end() {
    if (this.done) return;
    this.done = true;
    const { monster, cam, scene } = this.h;
    monster.scriptAx = 0;
    monster.locked = false;
    if (this.homeX !== null) {
      // skipped mid-walk: back inside the street
      if (monster.x < this.homeX) monster.body.reset(this.homeX, monster.y);
      const b = this.bounds!;
      scene.physics.world.setBounds(b.x, b.y, b.width, b.height);
    }
    if (this.panned) cam.focus(null);
    if (this.faded) scene.cameras.main.fadeIn(200);
    scene.registry.set('cinematic', false);
    scene.registry.set('titleCard', null);
    scene.registry.set('cutFace', null);
    this.onDone();
  }
}
