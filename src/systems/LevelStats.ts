import type * as Phaser from 'phaser';
import type { GameEvents } from './GameEvents';
import type { LevelResult } from './Progress';

/** Counts what happens during a level (for the results screen). Score/kills/eaten come from the registry. */
export class LevelStats {
  leveled = 0;
  wrecked = 0;
  minigames = 0;
  bestCombo = 0;
  time = 0;

  constructor(
    private registry: Phaser.Data.DataManager,
    events: GameEvents,
  ) {
    events.onT('leveled', () => this.leveled++);
    events.onT('wrecked', () => this.wrecked++);
    events.onT('minigame', (won) => won && this.minigames++);
  }

  /** Call every frame of actual play (not during cutscenes). */
  update(dt: number) {
    this.time += dt;
    this.bestCombo = Math.max(this.bestCombo, this.registry.get('combo') ?? 0);
  }

  result(character: string): LevelResult {
    const r = this.registry;
    return {
      score: r.get('score') ?? 0,
      kills: r.get('kills') ?? 0,
      eaten: r.get('eaten') ?? 0,
      leveled: this.leveled,
      wrecked: this.wrecked,
      bestCombo: this.bestCombo,
      minigames: this.minigames,
      time: Math.round(this.time),
      character,
    };
  }
}
