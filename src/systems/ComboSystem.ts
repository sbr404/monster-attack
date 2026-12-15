import type * as Phaser from 'phaser';
import { ComboTuning as C } from '../config/game';
import type { Sfx } from './audio/Sfx';
import type { GameEvents } from './GameEvents';

/** A big banner for the HUD (UIScene shows registry 'announce'). */
export interface Announcement {
  id: number;
  text: string;
  /** 0..1, how big a deal it is (bigger, redder, longer). */
  weight: number;
  /** A huge slab banner (mini-game victories). */
  big?: boolean;
}

let announceId = 0;
/** Put a commentator-style banner on screen. */
export function announce(registry: Phaser.Data.DataManager, text: string, weight = 0.5, big = false) {
  registry.set('announce', { id: ++announceId, text, weight, big } satisfies Announcement);
}

/**
 * Kills in quick succession build a combo. Each tier gets a commentator call;
 * when the combo runs out it pays a bonus. HUD reads registry 'combo' / 'comboT'.
 */
export class ComboSystem {
  count = 0;
  best = 0;
  private timer = 0;
  private tier = 0;

  constructor(
    private registry: Phaser.Data.DataManager,
    private events: GameEvents,
    private sfx: Sfx,
    private where: () => { x: number; y: number },
  ) {
    events.onT('kill', (n) => this.add(n));
    registry.set('combo', 0);
    registry.set('comboT', 0);
  }

  private add(n: number) {
    if (n <= 0) return;
    this.count += n;
    this.best = Math.max(this.best, this.count);
    this.timer = C.window;
    while (this.tier < C.tiers.length && this.count >= C.tiers[this.tier].at) {
      const weight = (this.tier + 1) / C.tiers.length;
      // mini-games run their own banners: don't cover them with combo shout-outs
      if (!this.registry.get('cinematic')) {
        announce(this.registry, C.tiers[this.tier].text, weight);
        this.sfx.play('fanfare', { rate: 0.9 + weight * 0.3 });
      }
      this.events.emitT('combo', this.tier, C.tiers.length);
      this.tier++;
    }
  }

  update(dt: number) {
    // frozen during mini-games: the combo waits for her to come back to the street
    if (this.count > 0 && !this.registry.get('cinematic')) {
      this.timer -= dt;
      if (this.timer <= 0) this.finish();
    }
    this.registry.set('combo', this.count);
    this.registry.set('comboT', Math.max(0, this.timer / C.window));
  }

  private finish() {
    if (this.count >= C.minBonus) {
      const p = this.where();
      this.events.emitT('score', this.count * C.bonusPerKill, p.x, p.y);
    }
    this.count = 0;
    this.tier = 0;
    this.timer = 0;
  }
}
