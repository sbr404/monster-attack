import { Music } from '../systems/audio/Music';
import type { SongId } from '../content/music';
import type * as Phaser from 'phaser';
import type { Monster } from '../entities/Monster';
import type { Sfx } from '../systems/audio/Sfx';
import type { CamFocus, CameraFx } from '../systems/CameraFx';
import { announce } from '../systems/ComboSystem';
import type { CrowdSystem } from '../systems/CrowdSystem';
import type { DestructionSystem } from '../systems/destruction/DestructionSystem';
import type { GameEvents } from '../systems/GameEvents';
import type { HitStop } from '../systems/HitStop';
import type { InputMap } from '../systems/Input';
import type { Effects } from '../systems/particles/Effects';
import type { Popups } from '../systems/Popups';
import type { TrafficSystem } from '../systems/TrafficSystem';
import { Palette as P } from '../config/palette';
import type { CharacterDef } from '../config/characters';
import { FACE_DEPTH } from './SkyBarStage';

/** HUD beat pads: the pad lit right now (0 = none), and the ring closing in on the next beat's pad (step 0..3, -1 = none). */
/** Her face portrait in mini-games (`CharacterDef.miniFace`, else `face_<id>`; may not exist) and the mouth on it (else null). */
export function miniFace(scene: Phaser.Scene, def: CharacterDef): { key: string; mouth: { x: number; y: number } | null } {
  const own = def.miniFace && `react_${def.id}_${def.miniFace.mood}_0`;
  if (own && scene.textures.exists(own)) return { key: own, mouth: def.miniFace!.mouth };
  return { key: `face_${def.id}`, mouth: def.faceMouth ?? null };
}

export interface MiniPads {
  /** Which pad is lit: -1 left, 1 right, 2 both, 0 none. */
  lit: -1 | 0 | 1 | 2;
  ringSide: -1 | 1;
  ring: number;
}

/** Clear everything a mini-game put on the HUD. */
export function clearMiniHud(registry: Phaser.Data.DataManager) {
  registry.set('miniHint', null);
  registry.set('miniClock', null);
  registry.set('miniPads', null);
  registry.set('miniJudge', null);
  registry.set('miniMeter', null);
}

/** Everything a mini-game may touch. */
export interface MiniGameHost {
  scene: Phaser.Scene;
  monster: Monster;
  input: InputMap;
  fx: Effects;
  sfx: Sfx;
  popups: Popups;
  cam: CameraFx;
  hitStop: HitStop;
  events: GameEvents;
  crowd: CrowdSystem;
  traffic: TrafficSystem;
  destruction: DestructionSystem;
}

/**
 * A set piece: something in the city that, when triggered, takes the controls for a
 * few seconds (close-up camera, letterbox, its own rules) and ends in a payoff.
 *
 * To add one: subclass, set `title` and `focus`, implement `update` (set `done` when
 * finished), and register a trigger for it (see `Interactable`).
 */
export abstract class MiniGame {
  /** Shown as a banner when it starts. */
  abstract readonly title: string;
  /** Where the camera closes in. */
  abstract readonly focus: CamFocus;
  done = false;
  /** While running, people and cars within this many px of `focus.x` are swept aside (0 = off). */
  clearRadius = 0;
  /** Its music (`src/content/music/`) and how much of it: 0 drops the drums (rhythm games keep their own beat clear). */
  readonly music: SongId = 'minigame';
  readonly musicLevel: number = 1;
  protected h!: MiniGameHost;
  /** Seconds since start. */
  protected time = 0;

  /** Sandbox mode (registry 'sandbox'): no clocks and no losing; it ends only when won. */
  protected get sandbox(): boolean {
    return this.h.scene.registry.get('sandbox') === true;
  }

  begin(host: MiniGameHost) {
    this.h = host;
    this.start();
  }

  tick(dt: number) {
    this.time += dt;
    this.update(dt);
  }

  protected abstract start(): void;
  protected abstract update(dt: number): void;
  /** Clean-up (called once after `done`). */
  finish(): void {}

  /** Dev cheat: skip straight to a win (each mini-game knows how). */
  cheatWin(): void {}

  /** Won: the victory jingle (every mini-game plays it as the camera pulls back on a success). */
  protected victory() {
    if (!Music.of(this.h.scene).jingle('win')) this.h.sfx.play('victory', { vol: 0.9 });
    this.h.events.emitT('minigame', true);
    // the reward: full health, super charged
    this.h.monster.refill();
  }

  /**
   * Her face, big and close behind a set (Sky High Bar's roof, the garage's top deck): the
   * portrait with its chin `drop` px below `edgeY`, else a tinted crop of her idle frame.
   */
  protected backdropFace(x: number, edgeY: number, drop: number): Phaser.GameObjects.Image {
    const { scene, monster } = this.h;
    const def = monster.def;
    const portrait = miniFace(scene, def).key;
    if (scene.textures.exists(portrait)) {
      return scene.add.image(x, edgeY + drop - (def.faceLift ?? 0), portrait).setOrigin(0.5, 1).setDepth(FACE_DEPTH);
    }
    const y = edgeY - 66;
    const first = scene.anims.get(`${def.anim}_idle`)!.frames[0]!.frame!;
    const img = scene.add.image(x, y, first.texture.key, first.name).setOrigin(0.5, 0);
    const top = Math.max(0, def.feetY - def.body.h - 4);
    img.setCrop(0, top, first.width, Math.min(first.height - top, 32));
    img.y = y - top * 2;
    img.setScale(2);
    return img.setDepth(FACE_DEPTH).setTint(P.silver);
  }

  /** Lost: she facepalms (if her character has the anim). Returns how long that takes (s). */
  protected defeat(): number {
    Music.of(this.h.scene).jingle('lose');
    return this.h.monster.defeatPose();
  }

  /** The instruction line, drawn by the HUD in the bottom letterbox bar (null clears it). */
  protected showHint(text: string | null) {
    this.h.scene.registry.set('miniHint', text);
  }

  /** The countdown / tally at the top of the HUD (null clears it); red when urgent. */
  protected showClock(text: string | null, urgent = false) {
    this.h.scene.registry.set('miniClock', text === null ? null : { text, urgent });
  }

  /** The A / D beat pads at the bottom of the HUD (null clears them). */
  protected showPads(p: MiniPads | null) {
    this.h.scene.registry.set('miniPads', p);
  }

  /** A beat judged: PERFECT! / GOOD! pops up on the HUD between the beat pads. */
  protected showJudge(perfect: boolean) {
    this.h.scene.registry.set('miniJudge', { text: perfect ? 'PERFECT!' : 'GOOD!', perfect });
  }

  /** Commentator banner on the HUD. */
  protected banner(text: string, weight = 0.5, big = false) {
    announce(this.h.scene.registry, text, weight, big);
  }
}

/**
 * Something in the world that starts a mini-game when stomped (more trigger kinds can
 * be added). Keeps its own sprite; `spent` once used.
 */
export interface Interactable {
  x: number;
  /** Half-width of the trigger zone. */
  reach: number;
  spent: boolean;
  /** Extra condition on top of range (e.g. the roof must be within reach). */
  canTrigger?(monster: Monster): boolean;
  /** Show / hide the "press F" bubble. */
  showPrompt?(on: boolean, now: number): void;
  /** Build the mini-game this object starts. */
  play(): MiniGame;
}

/** Runs at most one mini-game: hands it the giant and the camera, gives them back after. */
export class MiniGameRunner {
  active: MiniGame | null = null;

  constructor(private host: MiniGameHost) {}

  start(game: MiniGame) {
    if (this.active) return;
    this.active = game;
    const { monster, cam, scene } = this.host;
    monster.locked = true;
    // nothing in her hands and nobody in the windows to get into the shot
    monster.letGo();
    this.host.crowd.evacuate();
    cam.focus(game.focus);
    scene.registry.set('cinematic', true);
    announce(scene.registry, game.title, 0.6);
    clearMiniHud(scene.registry);
    game.begin(this.host);
  }

  update(dt: number) {
    const g = this.active;
    if (!g) return;
    g.tick(dt);
    if (g.clearRadius > 0) this.sweep(g.focus.x, g.clearRadius, dt);
    if (g.done) {
      g.finish();
      this.active = null;
      this.host.monster.locked = false;
      this.host.cam.focus(null);
      this.host.scene.registry.set('cinematic', false);
      clearMiniHud(this.host.scene.registry);
    }
  }

  /** Push everyone (and every car) out of the close-up so the set piece reads clearly. */
  private sweep(x: number, r: number, dt: number) {
    const step = 420 * dt;
    const push = (o: { x: number; y: number; body: Phaser.Physics.Arcade.Body }, reach: number) => {
      const d = o.x - x;
      if (Math.abs(d) >= reach) return;
      const side = d < 0 ? -1 : 1;
      const nx = Math.abs(d) + step >= reach ? x + side * reach : o.x + side * step;
      o.body.reset(nx, o.y);
    };
    for (const c of this.host.crowd.all) {
      if (c.mode === 'held' || c.mode === 'dead' || c.mode === 'inside') continue;
      push(c, r);
    }
    for (const v of this.host.traffic.all) {
      if (v.mode === 'held' || v.mode === 'thrown' || v.mode === 'dead') continue;
      push(v, r + v.body.width / 2);
    }
  }
}
