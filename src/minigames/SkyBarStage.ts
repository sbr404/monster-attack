import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import type { BuildingStyle } from '../assets/art/tiles';
import { Depth, TILE } from '../config/game';
import { SkyBarTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import type { Building } from '../entities/Building';
import type { RooftopBar } from '../entities/RooftopBar';
import type { DestructionSystem } from '../systems/destruction/DestructionSystem';
import type { Effects } from '../systems/particles/Effects';

export type SetPiece = 'table' | 'chair' | 'lounger' | 'plant' | 'bucket' | 'counter' | 'door' | 'sign' | 'lights' | 'post';

export interface StageProp {
  img: Phaser.GameObjects.Image;
  kind: SetPiece;
  broken: boolean;
}

/** Furniture the roof is filled with (rough visual width in px, people hiding behind it). */
const FURNITURE: { kind: SetPiece; w: number; hide: [number, number] }[] = [
  { kind: 'table', w: 20, hide: [1, 2] },
  { kind: 'table', w: 20, hide: [1, 2] },
  { kind: 'chair', w: 10, hide: [0, 1] },
  { kind: 'chair', w: 10, hide: [0, 1] },
  { kind: 'lounger', w: 26, hide: [1, 2] },
  { kind: 'plant', w: 12, hide: [0, 1] },
  { kind: 'bucket', w: 9, hide: [0, 0] },
];

/** Everything on the roof (furniture, people) is shown at this scale. */
const K = T.setScale;

/** Depths: the face sits between the hidden street and the set. */
export const STAGE_DEPTH = Depth.buildings + 0.6;
export const FACE_DEPTH = Depth.buildings + 0.4;

/**
 * The Sky High Bar close-up is shot on a set: a fake roof that spans the whole close-up,
 * flanked by two taller towers for the gore to hit. The real buildings behind it are hidden
 * while it stands; `strike` fades it away and gives the street back.
 */
export class SkyBarStage {
  readonly roof: Building;
  readonly towers: Building[];
  readonly props: StageProp[] = [];
  /** Extras cowering behind the furniture (for show: smash them, they don't count). */
  readonly cowering: Phaser.GameObjects.Sprite[] = [];
  readonly doorX: number;
  private hidden: Phaser.GameObjects.GameObject[] = [];
  private struck = false;

  constructor(
    private scene: Phaser.Scene,
    private destruction: DestructionSystem,
    bar: RooftopBar,
  ) {
    const floors = bar.building.floors.length;
    const w = T.stageCols * TILE;
    const x = Math.round(bar.x - w / 2);
    const seed = Math.floor(Math.random() * 1e6);
    this.roof = destruction.addStage(x, T.stageCols, floors, bar.building.style, seed, STAGE_DEPTH);
    const towerStyle: BuildingStyle = Math.random() < 0.5 ? 'office' : 'concrete';
    const tw = T.towerCols * TILE;
    this.towers = [
      destruction.addStage(x - T.gap - tw, T.towerCols, floors + T.towerExtra, towerStyle, seed + 1, STAGE_DEPTH),
      destruction.addStage(x + w + T.gap, T.towerCols, floors + T.towerExtra, towerStyle === 'office' ? 'concrete' : 'office', seed + 2, STAGE_DEPTH),
    ];
    this.doorX = Math.round(bar.x);

    // hide the real street behind the set (it would show between the towers)
    const x0 = this.towers[0].x;
    const x1 = this.towers[1].right;
    for (const b of destruction.buildings) {
      if (b.right <= x0 || b.x >= x1) continue;
      for (const f of b.floors) if (f.blitter.visible) this.hide(f.blitter);
    }
    for (const p of bar.props) if (p.img.visible) this.hide(p.img);
    for (const p of bar.patrons) if (p.sprite.visible) this.hide(p.sprite);

    this.dress();
  }

  get roofY() {
    return this.roof.topY();
  }

  get left() {
    return this.roof.x;
  }

  get right() {
    return this.roof.right;
  }

  private hide(o: Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown }) {
    o.setVisible(false);
    this.hidden.push(o);
  }

  private add(kind: SetPiece, x: number, depth: number = Depth.props, lift = 0): StageProp {
    const img = this.scene.add
      .image(Math.round(x), this.roofY + 1 - Math.round(lift * K), 'skybar', Assets.frame('skybar', kind))
      .setOrigin(0.5, 1)
      .setScale(K)
      .setDepth(depth)
      .setFlipX(kind !== 'sign' && kind !== 'door' && Math.random() < 0.5);
    const p: StageProp = { img, kind, broken: false };
    this.props.push(p);
    return p;
  }

  /** Door in the middle (where the runners come from), random furniture either side, people under it. */
  private dress() {
    // lamp posts across the roof, party lights strung between them
    const n = Math.max(2, T.lightPosts);
    const x0 = this.left + 4;
    const span = (this.right - this.left - 8) / (n - 1);
    for (let i = 0; i < n; i++) {
      const px = Math.round(x0 + i * span);
      this.add('post', px, Depth.props - 1).img.setFlipX(false);
      if (i < n - 1) this.add('lights', px + span / 2, Depth.props - 1).img.setScale(span / 32, K).setFlipX(false);
    }
    this.add('door', this.doorX);
    // the neon sign stands at the far left (clear of the face in the middle)
    this.add('sign', this.left + 3 + Math.round(16 * K));
    const counterLeft = Math.random() < 0.5;
    const fill = (from: number, to: number, counterAt: 'start' | 'end' | null) => {
      let a = from;
      let b = to;
      if (counterAt === 'start') {
        this.cower(this.add('counter', a + 15 * K).img.x, 1, 2);
        a += Math.round(32 * K);
      } else if (counterAt === 'end') {
        this.cower(this.add('counter', b - 15 * K).img.x, 1, 2);
        b -= Math.round(32 * K);
      }
      while (a < b - 8) {
        const f = FURNITURE[(Math.random() * FURNITURE.length) | 0];
        const w = Math.round(f.w * K);
        if (a + w > b) {
          a += 2;
          continue;
        }
        const p = this.add(f.kind, a + w / 2);
        this.cower(p.img.x, f.hide[0], f.hide[1]);
        a += w + Phaser.Math.Between(1, 4);
      }
    };
    fill(this.left + 5 + Math.round(32 * K), this.doorX - Math.round(11 * K), counterLeft ? 'start' : null);
    fill(this.doorX + Math.round(11 * K), this.right - 3, counterLeft ? null : 'end');
  }

  private cower(x: number, min: number, max: number) {
    const n = Phaser.Math.Between(min, max);
    for (let i = 0; i < n; i++) {
      const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
      const s = this.scene.add
        .sprite(Phaser.Math.Clamp(x + Phaser.Math.Between(-5, 5), this.left + 3, this.right - 3), this.roofY, `civ${v}`)
        .setOrigin(0.5, 1)
        .setDepth(Depth.props + 1)
        .setScale(K)
        .play(`civ${v}_cower`);
      s.anims.setProgress(Math.random());
      this.cowering.push(s);
    }
  }

  /** Extras within `r` px of x (removed from the set: the caller splats them). */
  takeCowering(x: number, r: number): Phaser.GameObjects.Sprite[] {
    const hit = this.cowering.filter((s) => Math.abs(s.x - x) <= r);
    for (const s of hit) this.cowering.splice(this.cowering.indexOf(s), 1);
    return hit;
  }

  breakNear(x: number, r: number, fx: Effects) {
    for (const p of this.props) if (Math.abs(p.img.x - x) <= r && p.kind !== 'lights' && p.kind !== 'sign') this.breakProp(p, fx);
  }

  breakProp(p: StageProp, fx: Effects | null) {
    if (p.broken) return;
    p.broken = true;
    if (p.kind === 'lights' || p.kind === 'door') p.img.setVisible(false);
    else p.img.setFrame(Assets.frame('skybar', `${p.kind}Broken`));
    if (fx) {
      fx.glass(p.img.x, p.img.y - 8, 8);
      fx.debris(p.img.x, p.img.y - 6, [P.brickDark, P.white, P.bloodLight, P.steel, P.orange], 6, 140);
    }
  }

  wreck(fx: Effects | null) {
    for (const p of this.props) this.breakProp(p, fx);
  }

  /** The roof itself is gone (finale): furniture and extras go with it. */
  clearRoof() {
    for (const p of this.props) p.img.destroy();
    this.props.length = 0;
    for (const s of this.cowering) s.destroy();
    this.cowering.length = 0;
  }

  /** Fade the set out and give the street back. */
  strike(fx: Effects, extra: Phaser.GameObjects.GameObject[] = []) {
    if (this.struck) return;
    this.struck = true;
    for (const o of this.hidden) if (o.active) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(true);
    this.hidden.length = 0;
    const blitters = [this.roof, ...this.towers].flatMap((b) => b.floors.map((f) => f.blitter));
    const targets = [...blitters, ...this.props.map((p) => p.img), ...this.cowering, ...extra];
    // gore on the set that the real street doesn't hold up fades with it
    fx.release(this.towers[0].x - 4, -1000, this.towers[1].right + 4, this.roofY + 8, T.strike, (x, y) => {
      const s = this.destruction.surfaceUnder(x - 1, x + 1);
      return s !== null && Math.abs(s - y) < 5;
    });
    this.scene.tweens.add({
      targets,
      alpha: 0,
      duration: T.strike * 1000,
      onComplete: () => this.destroy(),
    });
  }

  destroy() {
    for (const o of this.hidden) if (o.active) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(true);
    this.hidden.length = 0;
    for (const b of [this.roof, ...this.towers]) this.destruction.removeStage(b);
    this.clearRoof();
  }
}
