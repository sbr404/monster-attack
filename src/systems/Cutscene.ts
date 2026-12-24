import * as Phaser from 'phaser';
import { cutLines, type SayKind } from '../config/characters';
import type { LevelDef } from '../config/levels';
import { CardTuning } from '../config/game';
import type { Monster } from '../entities/Monster';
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
  /** Her pose (`CharacterDef.cutPose`, default victory) / her laugh (`cutLaugh`, else her laugh anim, else a bounce). */
  | { do: 'pose'; s: number }
  | { do: 'laugh'; s: number }
  /** She walks: `dir` -1 left / 1 right, for `s` seconds. */
  | { do: 'walk'; dir: -1 | 1; s: number }
  /** She plays an animation (`<anim>_<name>`) and holds it. */
  | { do: 'anim'; name: string; s: number }
  /** Victory jingle + her victory pose (with her win line). */
  | { do: 'victory'; s?: number }
  /** The camera looks `dx` px from her (and `zoom`), until `back`. */
  | { do: 'pan'; dx: number; dy?: number; zoom?: number; s?: number }
  | { do: 'back'; s?: number }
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
        monster.scriptPose(monster.def.cutPose ?? 'victory', st.s);
        return st.s;
      case 'laugh':
        monster.cutLaugh(st.s);
        return st.s;
      case 'walk':
        monster.scriptAx = st.dir;
        scene.time.delayedCall(st.s * 1000, () => (monster.scriptAx = 0));
        return st.s;
      case 'anim':
        monster.scriptPose(st.name, st.s);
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
      case 'shake':
        cam.shake(st.trauma);
        return 0;
      case 'news':
        News.breaking(scene.registry, st.section);
        return 0;
      case 'sfx':
        sfx.play(st.key);
        return 0;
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
    this.onDone();
  }
}
