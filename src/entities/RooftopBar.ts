import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { Depth } from '../config/game';
import { Palette as P } from '../config/palette';
import type { Interactable, MiniGame } from '../minigames/MiniGame';
import { BarBrawl } from '../minigames/BarBrawl';
import type { Effects } from '../systems/particles/Effects';
import type { Building } from './Building';
import type { Monster } from './Monster';

export interface BarProp {
  img: Phaser.GameObjects.Image;
  kind: 'counter' | 'table' | 'sign' | 'door' | 'lights';
  broken: boolean;
}

export interface Patron {
  sprite: Phaser.GameObjects.Sprite;
  /** Hiding under / behind this prop. */
  prop: BarProp;
}

/**
 * The Sky High Bar: a rooftop bar on a low building. Patrons hide under the tables;
 * stomping (F) next to the building while she can reach the roof starts Bar Brawl.
 * Wrecked (and spent) if the building's top storey goes before that.
 */
export class RooftopBar implements Interactable {
  readonly x: number;
  readonly reach: number;
  spent = false;
  readonly props: BarProp[] = [];
  readonly patrons: Patron[] = [];
  private prompt: Phaser.GameObjects.Image | null = null;
  private readonly floorsAtStart: number;

  constructor(
    private scene: Phaser.Scene,
    readonly building: Building,
  ) {
    this.x = building.x + building.width / 2;
    this.reach = building.width / 2 + 6;
    this.floorsAtStart = building.floors.length;
    this.layout();
  }

  /** World Y of the roof surface. */
  get roofY(): number {
    return this.building.topY();
  }

  get left(): number {
    return this.building.x;
  }

  get right(): number {
    return this.building.right;
  }

  private add(kind: BarProp['kind'], x: number, depth: number = Depth.props, lift = 0): BarProp {
    const img = this.scene.add
      .image(Math.round(x), this.roofY + 1 - lift, 'skybar', Assets.frame('skybar', kind))
      .setOrigin(0.5, 1)
      .setDepth(depth);
    const p: BarProp = { img, kind, broken: false };
    this.props.push(p);
    return p;
  }

  private layout() {
    const b = this.building;
    const w = b.width;
    // stairwell hut on the left, the counter on the right, the sign at the back, tables between
    this.add('lights', b.x + w * 0.3, Depth.props - 1);
    if (w > 64) this.add('lights', b.x + w * 0.7, Depth.props - 1);
    this.add('door', b.x + 12);
    // the neon sign stands on the stairwell hut's roof, above the umbrellas
    this.add('sign', b.x + 16, Depth.props + 1, 16);
    const counter = this.add('counter', b.right - 16);
    const nTables = Math.max(1, Math.floor((w - 56) / 22));
    const span = w - 60;
    for (let i = 0; i < nTables; i++) {
      const t = this.add('table', b.x + 30 + (span * (i + 0.5)) / nTables);
      this.hide(t, 2);
    }
    this.hide(counter, 1);
  }

  /** Put a few patrons cowering behind a prop. */
  private hide(prop: BarProp, n: number) {
    for (let i = 0; i < n; i++) {
      const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
      const sprite = this.scene.add
        .sprite(prop.img.x + Phaser.Math.Between(-6, 6), this.roofY, `civ${v}`)
        .setOrigin(0.5, 1)
        .setDepth(Depth.props + 1)
        .play(`civ${v}_cower`);
      sprite.anims.setProgress(Math.random());
      this.patrons.push({ sprite, prop });
    }
  }

  /** Her stomp/slam must land by the building, and the roof must be within reach (not above her head). */
  canTrigger(m: Monster): boolean {
    return this.roofY >= m.body.top - 6;
  }

  /** The flashing F! bubble over the sign. */
  showPrompt(on: boolean, now: number) {
    if (!on || this.spent) {
      this.prompt?.setVisible(false);
      return;
    }
    if (!this.prompt) {
      this.prompt = this.scene.add.image(this.x, 0, 'prompt', Assets.frame('prompt', 'key')).setOrigin(0.5, 1).setDepth(Depth.popups);
    }
    this.prompt
      .setVisible(true)
      .setY(this.roofY - 26 - (Math.floor(now / 200) % 2))
      .setFrame(Assets.frame('prompt', Math.floor(now / 110) % 2 ? 'keyLit' : 'key'));
  }

  play(): MiniGame {
    this.spent = true;
    this.showPrompt(false, 0);
    return new BarBrawl(this);
  }

  /** The building was damaged from below/above before anyone played: the bar goes with it. */
  update(fx: Effects) {
    if (this.spent) {
      // whatever is left up here goes when the roof does
      if (this.props.length && (this.building.floors.length < this.floorsAtStart || this.building.floors[this.building.floors.length - 1]?.dropping)) this.clear();
      return;
    }
    if (this.building.floors.length < this.floorsAtStart || this.building.floors[this.building.floors.length - 1]?.dropping) {
      this.wreck(fx, true);
    }
  }

  breakProp(p: BarProp, fx: Effects | null) {
    if (p.broken) return;
    p.broken = true;
    if (p.kind === 'table' || p.kind === 'counter' || p.kind === 'sign') {
      p.img.setFrame(Assets.frame('skybar', `${p.kind}Broken`));
      // the sign stood on the stairwell hut, which is gone: it lies on the roof
      if (p.kind === 'sign') p.img.setY(this.roofY + 1);
    } else {
      p.img.setVisible(false);
    }
    if (fx) {
      fx.glass(p.img.x, p.img.y - 8, 10);
      fx.debris(p.img.x, p.img.y - 6, [P.brickDark, P.white, P.bloodLight, P.steel], 6, 140);
    }
  }

  /** Everything up here is gone (and everyone up here with it). */
  wreck(fx: Effects | null, removeAll = false) {
    this.spent = true;
    this.showPrompt(false, 0);
    for (const p of this.props) {
      this.breakProp(p, fx);
      if (removeAll) p.img.destroy();
    }
    for (const pt of this.patrons) pt.sprite.destroy();
    this.patrons.length = 0;
  }

  /** Remove the debris props (once the building has come down). */
  clear() {
    for (const p of this.props) p.img.destroy();
    this.props.length = 0;
    for (const pt of this.patrons) pt.sprite.destroy();
    this.patrons.length = 0;
  }
}
