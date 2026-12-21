import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import type { StreetDamage as Mark } from '../assets/art/environment';
import { Depth, GROUND_Y, StreetTuning as T } from '../config/game';

/**
 * Damage left on the street: craters from stomps and landings, cracked footprints from sprinting
 * (and a big giant's walk), cracks round other impacts. Decals on the street tile, under people and
 * blood; they stay for the level, the oldest go once there are `StreetTuning.max`.
 */
export class StreetDamage {
  private marks: Phaser.GameObjects.Image[] = [];
  /** Where the last of each kind went (no piling the same mark on one spot). */
  private last: Partial<Record<Mark, number>> = {};
  /** Wear per street slot (`StreetTuning.patchW`), and the slots that have their patch. */
  private wear = new Map<number, number>();
  private patched = new Set<number>();

  constructor(private scene: Phaser.Scene) {}

  /** A mark at street x; `scale` for a bigger giant. Skipped when the same kind lies right there already. */
  mark(kind: Exclude<Mark, 'patch'>, x: number, scale = 1) {
    this.wearDown(x, T.wear[kind] * scale);
    const prev = this.last[kind];
    if (prev !== undefined && Math.abs(prev - x) < T.spacing[kind] * scale) return;
    this.last[kind] = x;
    const img = this.scene.add
      .image(Math.round(x), GROUND_Y, 'streetDamage', Assets.frame('streetDamage', kind))
      .setOrigin(0.5, 0)
      .setDepth(Depth.buildings - 0.5)
      .setFlipX(Math.random() < 0.5);
    if (scale > 1.2) img.setScale(Math.min(2, Math.round(scale * 2) / 2), 1);
    this.marks.push(img);
    if (this.marks.length > T.max) this.marks.shift()?.destroy();
  }

  /** Wear the slot under x; past `patchAt` it gets its worn patch, snapped to the grid so neighbours join up. */
  private wearDown(x: number, n: number) {
    const slot = Math.floor(x / T.patchW);
    const w = (this.wear.get(slot) ?? 0) + n;
    this.wear.set(slot, w);
    if (w < T.patchAt || this.patched.has(slot)) return;
    this.patched.add(slot);
    this.scene.add
      .image(slot * T.patchW, GROUND_Y, 'streetDamage', Assets.frame('streetDamage', 'patch'))
      .setOrigin(0, 0)
      .setDepth(Depth.buildings - 0.6);
  }

  /** A crater sized by how hard it was: 0..1 small, more big. */
  crater(x: number, force: number, scale = 1) {
    this.mark(force > 1 ? 'craterBig' : 'crater', x, scale);
    if (force > 0.5) {
      this.mark('crack1', x - 20 * scale, scale);
      this.mark('crack0', x + 20 * scale, scale);
    }
  }
}
