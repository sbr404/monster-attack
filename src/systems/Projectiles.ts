import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { ArmyTuning as T, Depth, GROUND_Y, World } from '../config/game';
import type { Monster } from '../entities/Monster';
import type { CameraFx } from './CameraFx';
import type { CrowdSystem } from './CrowdSystem';
import type { DestructionSystem } from './destruction/DestructionSystem';
import type { GameEvents } from './GameEvents';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';
import type { PropSystem } from './PropSystem';
import type { StreetDamage } from './StreetDamage';
import type { TrafficSystem } from './TrafficSystem';

export type ShotKind = 'shell' | 'rocket';

interface Shot {
  kind: ShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Gravity (px/s²): shells arc, rockets fly straight. */
  g: number;
  damage: number;
  age: number;
  img: Phaser.GameObjects.Image;
  smoke: number;
}

/**
 * Shells and rockets in flight (the army's; anything else that fires big things can use it). A hit on her: damage
 * with a stagger (`Monster.takeDamage`) and a blast. A miss blows up whatever it meets, a building or the street:
 * storeys take damage, tinies nearby are splatted, cars flung, clutter knocked over, the street cratered (all of it
 * counts toward the city wrecked). Explosions go through `Effects.explosion`.
 */
export class Projectiles {
  private shots: Shot[] = [];
  /** (read by the dev HUD) */
  fired = 0;
  hits = 0;

  constructor(
    private scene: Phaser.Scene,
    private fx: Effects,
    private popups: Popups,
    private cam: CameraFx,
    private events: GameEvents,
    private monster: Monster,
    private crowd: CrowdSystem,
    private traffic: TrafficSystem,
    private props: PropSystem,
    private destruction: DestructionSystem,
    private street: StreetDamage,
  ) {}

  get inFlight(): number {
    return this.shots.length;
  }

  fire(kind: ShotKind, x: number, y: number, vx: number, vy: number, damage: number) {
    const img = this.scene.add.image(x, y, 'ammo', Assets.frame('ammo', kind === 'shell' ? 'shell' : 'rocket0')).setDepth(Depth.particles - 1);
    this.shots.push({ kind, x, y, vx, vy, g: kind === 'shell' ? T.shellGravity : 0, damage, age: 0, img, smoke: 0 });
    this.fired++;
  }

  update(dt: number) {
    const m = this.monster;
    const b = m.body;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.age += dt;
      s.vy += s.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      // pointing where it flies, in 22.5° steps (crisp at this size)
      const a = Math.atan2(s.vy, s.vx);
      s.img.setPosition(Math.round(s.x), Math.round(s.y)).setRotation(Math.round(a / (Math.PI / 8)) * (Math.PI / 8));
      if (s.kind === 'rocket') {
        s.img.setFrame(Assets.frame('ammo', Math.floor(s.age * 20) % 2 ? 'rocket1' : 'rocket0'));
        s.smoke -= dt;
        if (s.smoke <= 0) {
          s.smoke = 0.03;
          this.fx.dust(s.x - Math.cos(a) * 4, s.y - Math.sin(a) * 4, 1, 1, 4);
        }
      }
      let boom = false;
      if (!m.dead && !m.locked && s.x > b.x && s.x < b.right && s.y > b.y && s.y < b.bottom) {
        m.takeDamage(s.damage, s.x - Math.sign(s.vx) * 20);
        this.hits++;
        boom = true;
      } else if (s.y >= GROUND_Y - 1) boom = true;
      // (it flies in front of the buildings: only once it has missed her does it carry on into the city behind)
      else if ((s.vx > 0 ? s.x > b.right : s.x < b.x) && this.destruction.tileAt(s.x, s.y)) boom = true;
      if (boom) {
        this.blast(s.kind, s.x, Math.min(s.y, GROUND_Y - 1), Math.sign(s.vx));
        this.remove(i);
      } else if (s.age > 6 || s.x < -40 || s.x > World.width + 40 || s.y < -400) this.remove(i);
    }
  }

  private remove(i: number) {
    this.shots[i].img.destroy();
    this.shots.splice(i, 1);
  }

  /** Whatever's around (x, y) takes it. */
  private blast(kind: ShotKind, x: number, y: number, dir: number) {
    const r = T.blast;
    const power = kind === 'shell' ? 0.9 : 0.7;
    this.fx.explosion(x, y, power);
    this.cam.shake(0.2 * power);
    if (Math.random() < 0.5) this.popups.word('boom', x, y - 16);
    this.destruction.hitRect(x - r, y - r, r * 2, r * 2, T.blastBuildings, dir);
    for (const c of this.crowd.inRect(x - r, y - r, r * 2, r * 2, false)) this.crowd.splat(c, Math.sign(c.x - x) || dir, 170);
    for (const v of this.traffic.inRect(x - r, y - r, r * 2, r * 2, ['drive', 'wreck'])) if (!v.armored && v.mode === 'drive') this.traffic.punch(v, Math.sign(v.x - x) || dir);
    if (y > GROUND_Y - 8) {
      this.props.hitRange(x - r, x + r, x, undefined, true);
      this.street.crater(x, 0.4);
    }
    this.events.emitT('quake', x, y, 140);
  }

  /** Everything still in the air goes (a cutscene or the level ending). */
  clear() {
    for (let i = this.shots.length - 1; i >= 0; i--) this.remove(i);
  }
}
