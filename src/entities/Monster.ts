import * as Phaser from 'phaser';
import { Depth, GROUND_Y, MonsterTuning as T, Score } from '../config/game';
import { Palette as P } from '../config/palette';
import type { CameraFx } from '../systems/CameraFx';
import type { CrowdSystem } from '../systems/CrowdSystem';
import type { DestructionSystem } from '../systems/destruction/DestructionSystem';
import type { GameEvents } from '../systems/GameEvents';
import type { HitStop } from '../systems/HitStop';
import type { InputMap } from '../systems/Input';
import type { Effects } from '../systems/particles/Effects';
import type { Popups } from '../systems/Popups';
import type { Civilian } from './Civilian';

export interface MonsterDeps {
  input: InputMap;
  destruction: DestructionSystem;
  crowd: CrowdSystem;
  fx: Effects;
  cam: CameraFx;
  hitStop: HitStop;
  popups: Popups;
  events: GameEvents;
}

type Locomotion = 'ground' | 'air' | 'climb';
type Action = 'none' | 'punch' | 'reach' | 'eat';

const BODY_W = 22;
const BODY_H = 34;
/** Frame-space (48x48, facing right) hand positions used to carry a civilian. */
const HOLD_HAND = { x: 38, y: 12 };
const WALK_HAND = { x: 37, y: 30 };
const MOUTH = { x: 36, y: 20 };

/**
 * The player: a giant monster. Origin is bottom-centre (sprite.y = feet).
 * Arcade body handles gravity & the street; rooftops and wall-climbing are
 * resolved against the building tile grids each frame.
 */
export class Monster extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  hp = T.maxHp;
  facing = 1;
  loco: Locomotion = 'air';
  action: Action = 'none';
  holding: Civilian | null = null;
  dead = false;

  private actionTime = 0;
  private punchCooldown = 0;
  private punchLanded = false;
  private punchDown = false;
  private eatDone = false;
  private landTime = 0;
  private hurtTime = 0;
  private lastBottom = 0;
  private lastVy = 0;
  private onRoof = false;
  private sx = 1;
  private sy = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, private d: MonsterDeps) {
    super(scene, x, y, 'monster', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(Depth.monster);
    this.body.setSize(BODY_W, BODY_H).setOffset((48 - BODY_W) / 2, 48 - BODY_H);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(420);
    this.lastBottom = this.body.bottom;
    this.play('monster_idle');
  }

  // ----------------------------------------------------------------- juice

  /** Squash & stretch: set a target scale that springs back to 1. */
  squash(x: number, y: number) {
    this.sx = x;
    this.sy = y;
  }

  takeDamage(amount: number, fromX: number) {
    if (this.dead || this.hurtTime > 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtTime = 0.5;
    this.setTint(P.white).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(70, () => this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    this.d.cam.shake(0.3);
    this.d.hitStop.trigger(3);
    if (this.loco !== 'climb') this.body.setVelocity(Math.sign(this.x - fromX || 1) * 80, -90);
    this.d.popups.text(`-${amount}`, this.x, this.y - 50, P.bloodLight);
  }

  heal(amount: number) {
    this.hp = Math.min(T.maxHp, this.hp + amount);
  }

  // ----------------------------------------------------------------- update

  update(dt: number) {
    if (this.dead) return;
    const { input } = this.d;
    const b = this.body;

    this.hp -= T.hungerPerSecond * dt;
    if (this.hp <= 0) {
      this.die();
      return;
    }

    this.punchCooldown -= dt;
    this.landTime -= dt;
    this.hurtTime -= dt;
    this.actionTime += dt;

    const ax = input.axisX();
    const ay = input.axisY();
    const busy = this.action === 'eat' || this.action === 'reach';

    // ---- rooftops (only when falling / standing, never while climbing)
    if (this.loco !== 'climb') this.resolveRoofs();
    const grounded = b.blocked.down || this.onRoof;

    if (this.loco !== 'climb') {
      if (grounded && this.loco === 'air') this.onLand();
      else if (!grounded && this.loco === 'ground') this.loco = 'air';
    }

    // ---- facing
    if (ax !== 0 && this.action !== 'punch' && !busy) this.facing = ax;

    // ---- locomotion
    if (this.loco === 'climb') this.updateClimb(ax, ay);
    else {
      const speed = busy ? 0 : this.action === 'punch' ? T.walkSpeed * 0.35 : T.walkSpeed;
      b.setVelocityX(ax * speed * (this.loco === 'air' ? 0.9 : 1));

      if (input.pressed('jump') && grounded && !busy) {
        b.setVelocityY(T.jumpVelocity);
        this.loco = 'air';
        this.onRoof = false;
        this.squash(0.75, 1.3);
        this.d.fx.dust(this.x, this.y, 6, 8, 10);
      }
      // variable jump height
      if (this.loco === 'air' && b.velocity.y < 0 && !input.down('jump')) b.velocity.y *= 0.88;

      if (ay < 0 && !busy && this.canClimbAt(this.x, b.y + 10)) this.startClimb();
    }

    // ---- actions
    if (this.action === 'none') {
      if (input.pressed('grab')) {
        if (this.holding) this.startEat();
        else this.startReach();
      } else if (input.pressed('punch') && this.punchCooldown <= 0) {
        if (this.holding) this.throwHeld();
        else this.startPunch(ay > 0 && grounded && this.onRoof);
      }
    }
    this.updateAction();

    // ---- feet: anyone under them is having a very bad day
    if (this.loco === 'ground' || b.velocity.y > 0) {
      for (const c of this.d.crowd.inRect(b.x + 2, b.bottom - 5, b.width - 4, 6, false)) {
        this.d.crowd.squish(c);
      }
    }

    // ---- carried civilian follows the hand
    if (this.holding) this.positionHeld();

    this.updateAnimation(ax, ay);

    // ---- squash & stretch spring
    const k = Math.min(1, dt * 12);
    this.sx += (1 - this.sx) * k;
    this.sy += (1 - this.sy) * k;
    this.setScale(Math.abs(this.sx - 1) < 0.01 ? 1 : this.sx, Math.abs(this.sy - 1) < 0.01 ? 1 : this.sy);
    this.setFlipX(this.facing < 0);

    this.lastBottom = b.bottom;
    this.lastVy = b.velocity.y;
  }

  // ----------------------------------------------------------------- movement

  private resolveRoofs() {
    const b = this.body;
    const surface = this.d.destruction.surfaceUnder(b.x + 4, b.right - 4);
    if (surface !== null && surface < GROUND_Y && b.velocity.y >= 0 && this.lastBottom <= surface + 3 && b.bottom >= surface) {
      b.y = surface - b.height;
      b.velocity.y = 0;
      this.onRoof = true;
    } else {
      this.onRoof = false;
    }
  }

  private onLand() {
    this.loco = 'ground';
    const impact = this.lastVy;
    if (impact < 120) return;
    const heavy = impact > 260;
    this.landTime = heavy ? 0.22 : 0.12;
    this.squash(1.35, 0.7);
    this.d.cam.shake(heavy ? 0.4 : 0.18);
    this.d.fx.dustWave(this.x, this.y, 20, heavy ? 22 : 10);
    if (heavy) {
      this.d.hitStop.trigger(2);
      this.d.events.emitT('quake', this.x, this.y, 160);
      // stomping a roof hurts it
      if (this.onRoof) this.d.destruction.hitRect(this.body.x + 2, this.y, BODY_W - 4, 6, 2, 0);
      // shockwave knocks the nearest people flat
      for (const c of this.d.crowd.inRect(this.x - 26, this.y - 10, 52, 12, false)) this.d.crowd.squish(c);
    }
  }

  /** Is there facade to cling to around this point? Samples a small grid so a single hole doesn't drop you. */
  private canClimbAt(x: number, y: number): boolean {
    const d = this.d.destruction;
    for (const dy of [0, 8, 16]) for (const dx of [-6, 0, 6]) if (d.tileAt(x + dx, y + dy)) return true;
    return false;
  }

  private startClimb() {
    this.loco = 'climb';
    this.onRoof = false;
    this.body.setAllowGravity(false);
    this.body.setVelocity(0, 0);
  }

  private stopClimb(next: Locomotion) {
    this.loco = next;
    this.body.setAllowGravity(true);
  }

  private updateClimb(ax: number, ay: number) {
    const b = this.body;
    const { destruction, input } = this.d;
    const busy = this.action !== 'none';
    b.setVelocity(busy ? 0 : ax * T.climbSpeed * 0.7, busy ? 0 : ay * T.climbSpeed);

    if (input.pressed('jump')) {
      this.stopClimb('air');
      b.setVelocity(ax * T.walkSpeed, T.jumpVelocity * 0.8);
      this.squash(0.8, 1.2);
      return;
    }
    if (b.blocked.down && ay > 0) {
      this.stopClimb('ground');
      return;
    }

    const chestY = b.y + 10;
    if (!this.canClimbAt(this.x, chestY)) {
      // Head poked above the roofline? Mantle up onto it.
      const surface = destruction.surfaceUnder(b.x + 4, b.right - 4);
      if (surface !== null && surface > b.y - 4 && surface < b.bottom) {
        b.y = surface - b.height;
        this.lastBottom = b.bottom;
        this.onRoof = true;
        this.stopClimb('ground');
        b.setVelocity(0, 0);
        this.squash(1.2, 0.85);
        this.d.fx.dust(this.x, surface, 6, 10, 10);
      } else {
        // Nothing left to hold on to.
        this.stopClimb('air');
      }
    }
  }

  // ----------------------------------------------------------------- actions

  private startPunch(downward: boolean) {
    this.action = 'punch';
    this.actionTime = 0;
    this.punchLanded = false;
    this.punchCooldown = T.punchCooldownMs / 1000;
    this.play('monster_punch', true);
    this.squash(1.12, 0.92);
    this.punchDown = downward;
  }

  private startReach() {
    this.action = 'reach';
    this.actionTime = 0;
    const b = this.body;
    const reachX = this.facing > 0 ? b.right - 6 : b.x - 18;
    const target = this.d.crowd.nearestInRect(reachX, b.y + 4, 24, b.height + 6, this.x);
    if (target) {
      this.d.crowd.grab(target);
      this.holding = target;
      this.squash(1.1, 0.9);
    }
  }

  private startEat() {
    this.action = 'eat';
    this.actionTime = 0;
    this.eatDone = false;
    this.play('monster_eat', true);
  }

  private throwHeld() {
    const c = this.holding;
    if (!c) return;
    this.holding = null;
    this.punchCooldown = T.punchCooldownMs / 1000;
    this.d.crowd.throw(c, this.facing * 250, -150);
    this.action = 'punch';
    this.actionTime = 0;
    this.punchLanded = true; // throwing doesn't also punch
    this.play('monster_punch', true);
    this.squash(1.2, 0.9);
  }

  private updateAction() {
    const t = this.actionTime;
    switch (this.action) {
      case 'punch':
        if (!this.punchLanded && t >= 0.06) {
          this.punchLanded = true;
          this.resolvePunch(this.punchDown);
        }
        if (t >= 0.2) this.action = 'none';
        break;
      case 'reach':
        if (t >= 0.18) this.action = 'none';
        break;
      case 'eat':
        if (!this.eatDone && t >= 0.17) {
          this.eatDone = true;
          this.chomp();
        }
        if (t >= 0.5) this.action = 'none';
        break;
    }
  }

  private resolvePunch(downward: boolean) {
    const b = this.body;
    const f = this.facing;
    let rx: number, ry: number, rw: number, rh: number;
    if (downward) {
      rx = b.x + 2;
      ry = b.bottom;
      rw = b.width - 4;
      rh = 8;
    } else {
      rw = 20;
      rh = 16;
      rx = f > 0 ? b.right - 6 : b.x - rw + 6;
      ry = b.y + 6;
    }
    // People standing in building holes: an empty hand snatches one instead of punching
    // (queried BEFORE the tiles break, so people revealed by this punch aren't grabbed yet).
    const insiders = this.d.crowd.insidersInRect(rx, ry - 8, rw, rh + 18);
    let snatched = false;
    if (insiders.length && !this.holding) {
      insiders.sort((a, c) => Math.abs(a.x - this.x) - Math.abs(c.x - this.x));
      const c = insiders.shift()!;
      this.d.crowd.grab(c);
      this.holding = c;
      snatched = true;
      this.d.popups.word('grab', c.x, c.y - 14, P.yellow);
    }
    // ...anyone else in there gets mashed into the wallpaper
    for (const c of insiders) {
      this.d.crowd.splat(c, f, 160);
      this.d.events.emitT('score', Score.squish, c.x, c.y - 20);
    }

    const tiles = this.d.destruction.hitRect(rx, ry, rw, rh, T.punchDamage, downward ? 0 : f);

    // people get punched into next week (and the punch reaches lower to hit them)
    const people = this.d.crowd.inRect(rx, ry, rw, downward ? rh : b.bottom - ry, true, false);
    if (snatched) this.squash(1.1, 0.92);
    for (const c of people) {
      this.d.crowd.splat(c, f, 220);
      this.d.events.emitT('score', Score.squish, c.x, c.y - 20);
    }

    const fistX = f > 0 ? rx + rw - 4 : rx + 4;
    const fistY = ry + rh / 2;
    if (tiles > 0 || people.length > 0) {
      this.d.hitStop.trigger(tiles > 1 ? 4 : 3);
      this.d.cam.shake(0.22);
      this.d.fx.sparks(fistX, fistY, 8);
      if (Math.random() < 0.35) this.d.popups.word('punch', fistX, fistY - 10);
      this.squash(1.18, 0.88);
    } else {
      this.d.fx.dust(fistX, fistY, 2, 2, 6);
    }
  }

  private chomp() {
    const c = this.holding;
    if (!c) return;
    this.holding = null;
    const mx = this.x + this.facing * (MOUTH.x - 24);
    const my = this.y - (48 - MOUTH.y);
    this.d.crowd.kill(c);
    this.d.fx.blood(mx, my, 60, 120, this.facing * 0.4);
    this.d.fx.bloodFountain(mx, my, 300);
    this.d.fx.spitBones(mx, my, this.facing);
    this.heal(T.eatHeal);
    this.d.popups.word('eat', mx, my - 14, P.yellow);
    this.d.popups.text(`+${T.eatHeal} HP`, this.x, this.y - 56, P.monsterLight);
    this.d.events.emitT('score', Score.eat, mx, my - 24);
    this.d.hitStop.trigger(3);
    this.d.cam.shake(0.15);
    this.squash(1.15, 0.9);
  }

  private positionHeld() {
    const c = this.holding!;
    const walking = this.loco === 'ground' && Math.abs(this.body.velocity.x) > 1;
    const hand = this.action === 'eat' ? MOUTH : walking ? WALK_HAND : HOLD_HAND;
    c.setPosition(Math.round(this.x + this.facing * (hand.x - 24)), Math.round(this.y - (48 - hand.y) + 5));
    c.setFlipX(this.facing > 0);
    c.setDepth(Depth.held);
  }

  // ----------------------------------------------------------------- anim

  private updateAnimation(ax: number, ay: number) {
    const play = (key: string) => {
      if (this.anims.currentAnim?.key !== key || !this.anims.isPlaying) this.play(key, true);
    };
    if (this.action === 'eat' || this.action === 'punch') return; // one-shots already playing
    if (this.action === 'reach') return play('monster_reach');
    if (this.hurtTime > 0.3) return play('monster_hurt');
    if (this.loco === 'climb') {
      play('monster_climb');
      if (ax === 0 && ay === 0) this.anims.pause();
      else if (this.anims.isPaused) this.anims.resume();
      return;
    }
    if (this.anims.isPaused) this.anims.resume();
    if (this.loco === 'air') return play(this.holding ? 'monster_hold' : this.body.velocity.y < 0 ? 'monster_jump' : 'monster_fall');
    if (this.landTime > 0) return play('monster_land');
    if (Math.abs(this.body.velocity.x) > 1) return play('monster_walk');
    play(this.holding ? 'monster_hold' : 'monster_idle');
  }

  private die() {
    this.dead = true;
    this.hp = 0;
    if (this.holding) {
      this.d.crowd.throw(this.holding, 0, -60);
      this.holding = null;
    }
    this.body.setAllowGravity(true);
    this.body.setVelocity(0, -80);
    this.play('monster_hurt');
    this.d.cam.shake(0.7);
    this.d.popups.text('BLEURGH...', this.x, this.y - 60, P.white, 2, 10);
    // keel over (origin is at the feet, so lift by half the frame to lie on the street)
    this.body.setEnable(false);
    this.scene.tweens.add({ targets: this, angle: -90 * this.facing, y: this.y - 14, duration: 600, ease: 'Bounce.easeOut' });
  }
}
