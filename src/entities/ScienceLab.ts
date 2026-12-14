import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { STYLE_DEBRIS } from '../assets/art/tiles';
import { Depth, GROUND_Y, LabTuning } from '../config/game';
import { Palette as P } from '../config/palette';
import { News } from '../systems/News';
import { Barrel, type BarrelDeps } from './Barrel';
import type { Building } from './Building';

/**
 * The street's science lab (a `lab`-style building with a sign on the roof). Every few
 * punches a radioactive barrel falls out of the wall on the giant's side.
 */
export class ScienceLab {
  readonly sign: Phaser.GameObjects.Image;
  private floorsAtStart: number;
  private lastDamage = 0;
  private lastHitAt = -1;
  private hits = 0;
  private dropped = 0;
  private signDown = false;

  constructor(
    private scene: Phaser.Scene,
    readonly building: Building,
    private d: BarrelDeps,
    /** Every barrel on the street (shared with the giant, who picks them up). */
    private barrels: Barrel[],
  ) {
    this.floorsAtStart = building.floors.length;
    this.sign = scene.add
      .image(Math.round(building.x + building.width / 2), building.topY() + 1, 'lab', Assets.frame('lab', 'sign'))
      .setOrigin(0.5, 1)
      .setDepth(Depth.props);
  }

  /** Total damage dealt to the building's facade tiles so far. */
  private damage(): number {
    let n = 0;
    for (const f of this.building.floors) for (const row of f.tiles) for (const t of row) n += t.maxHp - Math.max(0, t.hp);
    return n;
  }

  update(time: number, giantX: number) {
    const b = this.building;
    // the sign goes when the roof does
    if (!this.signDown && b.floors.length < this.floorsAtStart) {
      this.signDown = true;
      this.scene.tweens.add({ targets: this.sign, y: GROUND_Y, angle: 70, alpha: 0, duration: 600, ease: 'Quad.In', onComplete: () => this.sign.destroy() });
    }
    if (this.dropped >= LabTuning.maxBarrels) return;
    // a flattened lab coughs up one last barrel from the rubble
    if (!b.floors.length) {
      if (this.dropped === 0) this.drop(b.x + b.width / 2, GROUND_Y - 10, giantX);
      this.dropped = LabTuning.maxBarrels;
      return;
    }
    const dmg = this.damage();
    if (dmg > this.lastDamage) {
      // one punch damages several tiles over a frame or two: count it once
      if (time - this.lastHitAt > 150) this.hits++;
      this.lastHitAt = time;
    }
    this.lastDamage = dmg;
    if (this.hits >= LabTuning.hitsPerBarrel && !this.barrels.some((x) => x.active && x.mode !== 'gone')) {
      this.hits = 0;
      // out of the wall on the giant's side, about chest height
      const side = giantX < b.x + b.width / 2 ? -1 : 1;
      const x = side < 0 ? b.x - 2 : b.right + 2;
      const y = Phaser.Math.Clamp(GROUND_Y - 40 - Math.random() * 30, b.topY() + 10, GROUND_Y - 12);
      this.drop(x, y, giantX);
    }
  }

  private drop(x: number, y: number, giantX: number) {
    this.dropped++;
    const dir = Math.sign(giantX - x) || 1;
    const barrel = new Barrel(this.scene, x, y, this.d);
    barrel.launch(dir * (30 + Math.random() * 30), -120);
    this.barrels.push(barrel);
    this.d.fx.debris(x, y - 6, STYLE_DEBRIS.lab, 14, 120, dir);
    this.d.fx.glass(x, y - 6, 8, dir);
    this.d.fx.goo(x, y - 6, 16, 120, dir);
    this.d.popups.text('BARREL!', x, y - 18, P.monsterLight, 1, 16);
    News.breaking(this.scene.registry, 'lab-barrel');
  }
}
