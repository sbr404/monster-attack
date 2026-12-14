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
  protected h!: MiniGameHost;
  /** Seconds since start. */
  protected time = 0;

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

  /** Commentator banner on the HUD. */
  protected banner(text: string, weight = 0.5) {
    announce(this.h.scene.registry, text, weight);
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
    cam.focus(game.focus);
    scene.registry.set('cinematic', true);
    announce(scene.registry, game.title, 0.6);
    game.begin(this.host);
  }

  update(dt: number) {
    const g = this.active;
    if (!g) return;
    g.tick(dt);
    if (g.done) {
      g.finish();
      this.active = null;
      this.host.monster.locked = false;
      this.host.cam.focus(null);
      this.host.scene.registry.set('cinematic', false);
    }
  }
}
