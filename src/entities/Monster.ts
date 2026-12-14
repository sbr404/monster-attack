import * as Phaser from 'phaser';
import type { CharacterDef, FramePoint, ReachBox, SayKind } from '../config/characters';
import { Depth, GROUND_Y, Score } from '../config/game';
import { Palette as P } from '../config/palette';
import type { CameraFx } from '../systems/CameraFx';
import type { CrowdSystem } from '../systems/CrowdSystem';
import type { DestructionSystem } from '../systems/destruction/DestructionSystem';
import type { GameEvents } from '../systems/GameEvents';
import type { HitStop } from '../systems/HitStop';
import type { InputMap } from '../systems/Input';
import type { Effects } from '../systems/particles/Effects';
import type { Popups } from '../systems/Popups';
import type { TrafficSystem } from '../systems/TrafficSystem';
import { Civilian } from './Civilian';
import { Vehicle } from './Vehicle';

export interface MonsterDeps {
  input: InputMap;
  destruction: DestructionSystem;
  crowd: CrowdSystem;
  traffic: TrafficSystem;
  fx: Effects;
  cam: CameraFx;
  hitStop: HitStop;
  popups: Popups;
  events: GameEvents;
}

type Locomotion = 'ground' | 'air' | 'climb';
type Action = 'none' | 'punch' | 'smash' | 'reach' | 'pickup' | 'eat' | 'squeeze' | 'drink' | 'super';
type Holdable = Civilian | Vehicle;

/**
 * The player: a giant (see config/characters.ts for the per-character data).
 * Origin is at the feet. The Arcade body handles gravity & the street; rooftops
 * and wall-climbing are resolved against the building tile grids each frame.
 */
export class Monster extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  readonly def: CharacterDef;
  hp: number;
  facing = 1;
  loco: Locomotion = 'air';
  action: Action = 'none';
  holding: Holdable | null = null;
  dead = false;
  /** Kills banked towards the super attack. */
  superCharge = 0;
  /** Overall size multiplier (growth). Hands, reach and body all scale with it. */
  size = 1;

  private actionTime = 0;
  private actionFired = false;
  private punchCooldown = 0;
  private roofSmash = false;
  private pickupTarget: Holdable | null = null;
  private landTime = 0;
  private hurtTime = 0;
  private lastBottom = 0;
  private lastVy = 0;
  private onRoof = false;
  private heldScream = 0;
  private superLock = 0;
  private drinkFx: Phaser.Time.TimerEvent | null = null;
  private drinkCount = 0;
  private sx = 1;
  private sy = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, def: CharacterDef, private d: MonsterDeps) {
    super(scene, x, y, def.portrait.key, def.portrait.frame);
    this.def = def;
    this.hp = def.tuning.maxHp;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(def.centerX / def.frameWidth, def.feetY / def.frameHeight).setDepth(Depth.monster);
    this.body.setSize(def.body.w, def.body.h).setOffset(def.centerX - def.body.w / 2, def.feetY - def.body.h);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(420);
    this.lastBottom = this.body.bottom;
    this.playAnim('idle');
  }

  private get T() {
    return this.def.tuning;
  }

  private playAnim(name: string, restart = false) {
    const key = `${this.def.anim}_${name}`;
    if (restart || this.anims.currentAnim?.key !== key || !this.anims.isPlaying) this.play(key, true);
  }

  /** Frame-space point → world (respects facing). */
  private world(p: FramePoint): { x: number; y: number } {
    return {
      x: Math.round(this.x + this.facing * (p.x - this.def.centerX) * this.size),
      y: Math.round(this.y - (this.def.feetY - p.y) * this.size),
    };
  }

  /** A ReachBox in front of the body → world rect. */
  private box(r: ReachBox): { x: number; y: number; w: number; h: number } {
    const k = this.size;
    const feet = this.body.bottom;
    const x = this.facing > 0 ? this.x + r.dx * k : this.x - (r.dx + r.w) * k;
    return { x, y: feet - r.high * k, w: r.w * k, h: (r.high - r.low) * k };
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
    this.d.popups.text(`-${amount}`, this.x, this.body.y - 6, P.bloodLight);
  }

  heal(amount: number) {
    this.hp = Math.min(this.T.maxHp, this.hp + amount);
  }

  /** Say one of the character's lines in a speech bubble. */
  say(kind: SayKind) {
    const lines = this.def.lines[kind];
    this.sayText(lines[(Math.random() * lines.length) | 0]);
  }

  sayText(msg: string, ms?: number) {
    this.d.popups.say(msg, () => ({ ...this.world(this.def.hands.mouth), dir: this.facing }), ms);
  }

  /** Bank kills towards the super attack. */
  addCharge(kills: number) {
    if (this.dead || this.superLock > 0) return;
    const need = this.def.superAttack.kills;
    const was = this.superCharge >= need;
    this.superCharge = Math.min(need, this.superCharge + kills);
    if (!was && this.superCharge >= need) {
      this.d.popups.text('SUPER READY! (Q)', this.x, this.body.y - 14, P.yellow, 1, 18);
    }
  }

  get superReady(): boolean {
    return this.superCharge >= this.def.superAttack.kills;
  }

  /** Grow (or shrink) to a new size multiplier. Hook for future growth mechanics. */
  grow(to: number) {
    this.size = Phaser.Math.Clamp(to, 0.5, 2);
    this.d.cam.shake(0.3);
  }

  // ----------------------------------------------------------------- update

  update(dt: number) {
    if (this.dead) return;
    const { input } = this.d;
    const b = this.body;
    const T = this.T;

    this.hp -= T.hungerPerSecond * dt;
    if (this.hp <= 0) {
      this.die();
      return;
    }

    this.punchCooldown -= dt;
    this.superLock -= dt;
    this.landTime -= dt;
    this.hurtTime -= dt;
    this.actionTime += dt;

    const ax = input.axisX();
    const ay = input.axisY();
    const rooted = this.action !== 'none' && this.action !== 'punch';

    // ---- rooftops (only when falling / standing, never while climbing)
    if (this.loco !== 'climb') this.resolveRoofs();
    const grounded = b.blocked.down || this.onRoof;

    if (this.loco !== 'climb') {
      if (grounded && this.loco === 'air') this.onLand();
      else if (!grounded && this.loco === 'ground') this.loco = 'air';
    }

    // ---- facing
    if (ax !== 0 && this.action === 'none') this.facing = ax;

    // ---- locomotion
    if (this.loco === 'climb') this.updateClimb(ax, ay);
    else {
      const speed = rooted ? 0 : this.action === 'punch' ? T.walkSpeed * 0.35 : T.walkSpeed;
      b.setVelocityX(ax * speed * (this.loco === 'air' ? 0.9 : 1));

      if (input.pressed('jump') && grounded && !rooted) {
        b.setVelocityY(T.jumpVelocity);
        this.loco = 'air';
        this.onRoof = false;
        this.squash(0.8, 1.22);
        this.d.fx.dust(this.x, this.y, 8, 10, 10);
      }
      // variable jump height
      if (this.loco === 'air' && b.velocity.y < 0 && !input.down('jump')) b.velocity.y *= 0.88;

      // climbers jump at a facade and keep holding Up to cling on
      if (this.def.canClimb && this.loco === 'air' && ay < 0 && !rooted && this.canClimbAt(this.x, b.y + 10)) this.startClimb();
    }

    // ---- actions
    if (this.action === 'none') {
      if (input.pressed('super') && this.superReady && grounded) {
        this.startSuper();
      } else if (input.pressed('eat')) {
        if (this.holding instanceof Vehicle && this.holding.isBus && this.holding.passengers > 0) this.startDrink();
        else if (this.holding instanceof Vehicle) this.startAction('squeeze');
        else if (this.holding) this.startAction('eat');
        else this.startGrab();
      } else if (input.pressed('throw') && this.holding && this.punchCooldown <= 0) {
        this.throwHeld();
      } else if (input.pressed('punch') && this.punchCooldown <= 0) {
        if (ay > 0 && grounded && this.def.lowSmash) this.startAction('smash');
        else this.startPunch(ay > 0 && this.onRoof);
      }
    } else if (input.pressed('super') && !this.superReady) {
      this.d.popups.text(`${this.superCharge}/${this.def.superAttack.kills}`, this.x, this.body.y - 14, P.silver);
    }
    this.updateAction();

    // ---- feet: anything she WALKS (or falls) onto is having a very bad day.
    // Standing still, people and cars just bump into her toes and turn around.
    {
      const fx = b.x + 2;
      const fw = b.width - 4;
      const walking = this.loco === 'ground' && Math.abs(b.velocity.x) > 1;
      const falling = this.loco === 'air' && b.velocity.y > 0;
      const people = this.d.crowd.inRect(fx, b.bottom - 5, fw, 6, false);
      const cars = this.d.traffic.inRect(fx, b.bottom - 6, fw, 7, ['drive', 'wreck']);
      if (walking || falling) {
        for (const c of people) this.d.crowd.squish(c);
        if (this.action !== 'pickup') for (const v of cars) this.d.traffic.stomp(v, fx, fx + fw);
      } else if (this.loco === 'ground') {
        for (const c of people) c.panic(this.x);
        for (const v of cars) this.d.traffic.bump(v, Math.sign(v.x - this.x) || 1);
      }
    }

    if (this.holding) {
      this.positionHeld();
      this.updateHeldScreams(dt);
    }

    this.updateAnimation(ax, ay);

    // ---- squash & stretch spring
    const k = Math.min(1, dt * 12);
    this.sx += (1 - this.sx) * k;
    this.sy += (1 - this.sy) * k;
    this.setScale((Math.abs(this.sx - 1) < 0.01 ? 1 : this.sx) * this.size, (Math.abs(this.sy - 1) < 0.01 ? 1 : this.sy) * this.size);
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
    const heavy = impact > 220;
    this.landTime = heavy ? 0.22 : 0.12;
    this.squash(1.25, 0.8);
    this.d.cam.shake(heavy ? 0.5 : 0.3);
    this.d.hitStop.trigger(heavy ? 3 : 2);
    this.d.fx.dustWave(this.x, this.y, this.def.body.w * this.size, heavy ? 30 : 16);
    this.d.events.emitT('quake', this.x, this.y, heavy ? 200 : 140);
    // Every jump lands as a stomp: squish & flatten everything close, crack the buildings around.
    const r = Math.round((this.def.body.w / 2 + this.T.landRadius) * this.size);
    const x0 = this.x - r;
    const feet = this.body.bottom;
    for (const c of this.d.crowd.inRect(x0, feet - 12, r * 2, 14, false)) this.d.crowd.squish(c);
    for (const v of this.d.traffic.inRect(x0, feet - 14, r * 2, 16, ['drive', 'wreck'])) this.d.traffic.stomp(v, x0, x0 + r * 2);
    const dmg = this.T.landDamage + (heavy ? 1 : 0);
    if (this.onRoof) this.d.destruction.hitRect(this.body.x, feet, this.body.width, 8, dmg, 0);
    this.d.destruction.hitRect(x0, feet - 24, r * 2, 24, dmg, 0);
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
    b.setVelocity(busy ? 0 : ax * this.T.climbSpeed * 0.7, busy ? 0 : ay * this.T.climbSpeed);

    if (input.pressed('leap')) {
      this.stopClimb('air');
      b.setVelocity(ax * this.T.walkSpeed, this.T.jumpVelocity * 0.8);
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
        this.stopClimb('air');
      }
    }
  }

  // ----------------------------------------------------------------- actions

  private startAction(a: Action, anim: string = a) {
    this.action = a;
    this.actionTime = 0;
    this.actionFired = false;
    this.playAnim(anim, true);
  }

  private startPunch(roofSmash: boolean) {
    this.punchCooldown = this.T.punchCooldownMs / 1000;
    this.roofSmash = roofSmash;
    this.startAction('punch');
    this.squash(1.1, 0.94);
  }

  /** L with empty hands: bend down for something on the ground, or snatch from a hole. */
  private startGrab() {
    const g = this.box(this.def.grabGround);
    const car = this.d.traffic.nearestPickable(g.x, g.y, g.w, g.h, this.x);
    const person = this.d.crowd.inRect(g.x, g.y, g.w, g.h, false, false).sort((a, c) => Math.abs(a.x - this.x) - Math.abs(c.x - this.x))[0];
    const ground: Holdable | null = car ?? person ?? null;

    if (ground && this.def.hasPickup) {
      this.pickupTarget = ground;
      this.startAction('pickup');
      return;
    }
    if (ground) {
      this.take(ground);
      this.startAction('reach');
      return;
    }
    // nothing at our feet: try someone at hand height (holes, mid-air)
    const r = this.box(this.def.punch);
    const high = this.d.crowd.inRect(r.x, r.y - 8, r.w, r.h + 16).sort((a, c) => Math.abs(a.x - this.x) - Math.abs(c.x - this.x))[0];
    if (high) this.take(high);
    if (high || !this.def.hasPickup) this.startAction('reach');
    else {
      this.pickupTarget = null; // bend down anyway, grab whatever turns up
      this.startAction('pickup');
    }
  }

  private take(t: Holdable) {
    if (t instanceof Vehicle) this.d.traffic.grab(t);
    else this.d.crowd.grab(t);
    this.holding = t;
    this.heldScream = 0.4;
    this.squash(1.08, 0.94);
    this.say(t instanceof Vehicle ? (t.isBus ? 'grabBus' : 'grabCar') : 'grab');
  }

  /** Whoever is in her hand never stops screaming (cars: only while someone's still inside). */
  private updateHeldScreams(dt: number) {
    const h = this.holding!;
    if (h instanceof Vehicle && h.passengers <= 0) return;
    this.heldScream -= dt;
    if (this.heldScream > 0) return;
    this.heldScream = 0.55 + Math.random() * 0.6;
    this.d.popups.word('held', h.x + (Math.random() - 0.5) * 10, h.y - (h instanceof Vehicle ? 16 : 14), P.white);
  }

  private throwHeld() {
    const h = this.holding;
    if (!h) return;
    this.holding = null;
    this.punchCooldown = this.T.punchCooldownMs / 1000;
    const vx = this.facing * (h instanceof Vehicle ? 270 : 260);
    if (h instanceof Vehicle) this.d.traffic.throw(h, vx, -150);
    else this.d.crowd.throw(h, vx, -150);
    this.say('throw');
    this.startAction('punch');
    this.actionFired = true; // a throw doesn't also punch
    this.squash(1.18, 0.9);
  }

  private updateAction() {
    const t = this.actionTime;
    const fire = (at: number) => {
      if (this.actionFired || t < at) return false;
      this.actionFired = true;
      return true;
    };
    switch (this.action) {
      case 'punch':
        if (fire(0.06)) this.resolveHit(this.roofSmash ? null : this.def.punch);
        if (t >= 0.2) this.action = 'none';
        break;
      case 'smash':
        if (fire(0.1)) this.resolveHit(this.def.lowSmash);
        if (t >= 0.26) this.action = 'none';
        break;
      case 'reach':
        if (t >= 0.18) this.action = 'none';
        break;
      case 'pickup':
        if (fire(this.def.pickupGrabAt)) this.finishPickup();
        if (t >= 0.5) this.action = 'none';
        break;
      case 'eat':
        if (fire(0.17)) this.chomp();
        if (t >= 0.5) this.action = 'none';
        break;
      case 'squeeze':
        if (fire(0.18)) this.crushHeld();
        if (t >= 0.45) this.action = 'none';
        break;
      case 'drink':
        if (fire(0.3)) this.beginPour();
        if (t >= this.T.drinkTime) this.finishDrink();
        break;
      case 'super':
        if (fire(0.25)) this.unleashSuper();
        if (t >= 0.7) this.action = 'none';
        break;
    }
  }

  private finishPickup() {
    const g = this.box(this.def.grabGround);
    const t = this.pickupTarget;
    this.pickupTarget = null;
    const stillThere =
      t &&
      ((t instanceof Vehicle && (t.mode === 'drive' || t.mode === 'wreck')) ||
        (t instanceof Civilian && t.mode !== 'dead' && t.mode !== 'held')) &&
      Math.abs(t.x - (g.x + g.w / 2)) < g.w;
    if (stillThere) return this.take(t!);
    // whatever is at hand now
    const car = this.d.traffic.nearestPickable(g.x, g.y, g.w, g.h, this.x);
    const person = this.d.crowd.inRect(g.x, g.y, g.w, g.h, false, false)[0];
    const other = car ?? person;
    if (other) this.take(other);
  }

  /**
   * A punch (or low smash) lands. `r` null = smash straight down into the roof below.
   */
  private resolveHit(r: ReachBox | null) {
    const b = this.body;
    const f = this.facing;
    const rect = r ? this.box(r) : { x: b.x + 2, y: b.bottom, w: b.width - 4, h: 8 };
    const { x: rx, y: ry, w: rw, h: rh } = rect;

    // People standing in building holes: an empty hand snatches one instead of punching
    // (queried BEFORE the tiles break, so people revealed by this punch aren't grabbed yet).
    const insiders = this.d.crowd.insidersInRect(rx, ry - 8, rw, rh + 18);
    if (insiders.length && !this.holding) {
      insiders.sort((a, c) => Math.abs(a.x - this.x) - Math.abs(c.x - this.x));
      const c = insiders.shift()!;
      this.take(c);
      this.d.popups.word('snatch', c.x, c.y - 14, P.yellow);
    }
    // ...anyone else in there gets mashed into the wallpaper
    for (const c of insiders) {
      this.d.crowd.splat(c, f, 160);
      this.d.events.emitT('score', Score.squish, c.x, c.y - 20);
    }

    const tiles = this.d.destruction.hitRect(rx, ry, rw, rh, this.T.punchDamage, r ? f : 0);

    const people = this.d.crowd.inRect(rx, ry, rw, rh, true, false);
    for (const c of people) {
      this.d.crowd.splat(c, f, 220);
      this.d.events.emitT('score', Score.squish, c.x, c.y - 20);
    }
    const cars = this.d.traffic.inRect(rx, ry, rw, rh, ['drive', 'wreck']);
    const fistX = f > 0 ? rx + rw - 4 : rx + 4;
    for (const v of cars) this.d.traffic.punch(v, f, fistX);

    const fistY = ry + rh / 2;
    if (tiles > 0 || people.length > 0 || cars.length > 0) {
      this.d.hitStop.trigger(tiles > 1 ? 4 : 3);
      this.d.cam.shake(0.24);
      this.d.fx.sparks(fistX, fistY, 8);
      if (Math.random() < 0.35) this.d.popups.word('punch', fistX, fistY - 10);
      this.squash(1.14, 0.9);
    } else {
      this.d.fx.dust(fistX, fistY, 2, 2, 6);
    }
  }

  private chomp() {
    const c = this.holding;
    if (!(c instanceof Civilian)) return;
    this.holding = null;
    const { x: mx, y: my } = this.world(this.def.hands.mouth);
    this.d.crowd.kill(c);
    this.d.fx.blood(mx, my, 60, 120, this.facing * 0.4);
    this.d.fx.bloodFountain(mx, my, 300);
    this.d.fx.spitBones(mx, my, this.facing);
    this.heal(this.T.eatHeal);
    this.d.popups.word('eat', mx, my - 14, P.yellow);
    if (Math.random() < 0.6) this.say('eat');
    this.d.popups.text(`+${this.T.eatHeal} HP`, this.x, this.body.y - 10, P.monsterLight);
    this.d.events.emitT('score', Score.eat, mx, my - 24);
    this.d.events.emitT('kill', 1, true);
    this.d.hitStop.trigger(3);
    this.d.cam.shake(0.15);
    this.squash(1.1, 0.93);
  }

  /** Squeeze the held car into a ball. Juice runs down the fist. */
  private crushHeld() {
    const v = this.holding;
    if (!(v instanceof Vehicle)) return;
    const h = this.world(this.def.hands.squeeze);
    const juiced = v.passengers;
    if (!v.crumpled || v.passengers > 0) this.d.traffic.squeeze(v, h.x, h.y);
    if (juiced > 0) {
      // fresh-pressed commuter juice is very nutritious
      const hp = juiced * this.T.squeezeHealPerPassenger;
      this.heal(hp);
      this.d.popups.text(`+${hp} HP`, this.x, this.body.y - 10, P.monsterLight);
      this.say('squeeze');
    }
    else this.d.fx.metal(h.x, h.y, [P.gray, P.steel], 4, 60, 0); // already scrap: a token crunch
    this.squash(1.06, 0.96);
  }

  private positionHeld() {
    const h = this.holding!;
    const hands = this.def.hands;
    let p: FramePoint;
    if (this.action === 'eat') p = hands.mouth;
    else if (this.action === 'squeeze' || this.action === 'drink') p = hands.squeeze;
    else if (this.action === 'pickup') {
      // rise from the ground to the holding position with the animation
      const k = Phaser.Math.Clamp((this.actionTime - this.def.pickupGrabAt) / (0.5 - this.def.pickupGrabAt), 0, 1);
      p = { x: Phaser.Math.Linear(hands.ground.x, hands.hold.x, k), y: Phaser.Math.Linear(hands.ground.y, hands.hold.y, k) };
    } else if (this.loco === 'ground' && Math.abs(this.body.velocity.x) > 1) p = hands.walk;
    else p = hands.hold;
    const w = this.world(p);
    if (h instanceof Vehicle) {
      h.setPosition(w.x, w.y + (h.crumpled ? 6 : 8));
      h.setFlipX(this.facing < 0);
    } else {
      // wriggling in the fist
      h.setPosition(w.x + (Math.random() < 0.15 ? (Math.random() < 0.5 ? -1 : 1) : 0), w.y + 5);
      h.setFlipX(this.facing > 0);
      h.setDepth(Depth.held);
    }
  }

  // ----------------------------------------------------------------- anim

  private updateAnimation(ax: number, ay: number) {
    if (this.action !== 'none' && this.action !== 'reach') return; // one-shots already playing
    if (this.action === 'reach') return this.playAnim('reach');
    if (this.hurtTime > 0.3) return this.playAnim('hurt');
    if (this.loco === 'climb') {
      this.playAnim('climb');
      if (ax === 0 && ay === 0) this.anims.pause();
      else if (this.anims.isPaused) this.anims.resume();
      return;
    }
    if (this.anims.isPaused) this.anims.resume();
    if (this.loco === 'air') return this.playAnim(this.holding ? 'hold' : this.body.velocity.y < 0 ? 'jump' : 'fall');
    if (this.landTime > 0) return this.playAnim('land');
    if (Math.abs(this.body.velocity.x) > 1) return this.playAnim('walk');
    this.playAnim(this.holding ? 'hold' : 'idle');
  }

  // ----------------------------------------------------------------- bus juice

  /** Holding a part-squished bus: wring it out over her mouth like a juice box. */
  private startDrink() {
    this.startAction('drink');
    this.squash(1.05, 0.97);
  }

  private beginPour() {
    const v = this.holding;
    if (!(v instanceof Vehicle)) return;
    const h = this.world(this.def.hands.squeeze);
    this.drinkCount = this.d.traffic.wringBus(v, h.x, h.y);
    const fist = () => ({ x: this.holding ? this.holding.x : h.x, y: (this.holding ? this.holding.y : h.y) - 10 });
    const mouth = () => this.world(this.def.hands.mouth);
    this.drinkFx = this.d.fx.pourInto(fist, mouth, (this.T.drinkTime - 0.5) * 1000);
    this.d.fx.juice(h.x, h.y - 6, (this.T.drinkTime - 0.4) * 1000);
    // glugging noises while it goes down
    this.scene.time.addEvent({
      delay: 420,
      repeat: 3,
      callback: () => {
        if (this.action !== 'drink') return;
        const m = this.world(this.def.hands.mouth);
        this.d.popups.word('glug', m.x - this.facing * 14, m.y - 6, P.bloodLight);
        this.d.cam.shake(0.08);
      },
    });
  }

  private finishDrink() {
    this.action = 'none';
    this.drinkFx?.remove();
    this.drinkFx = null;
    const n = this.drinkCount;
    this.drinkCount = 0;
    if (n > 0) {
      const m = this.world(this.def.hands.mouth);
      const hp = this.T.eatHeal * this.T.busDrinkPeople;
      this.heal(hp);
      this.d.events.emitT('kill', n, true);
      this.d.events.emitT('score', Score.eat * n, m.x, m.y - 30);
      this.d.popups.text(`${n} SLURPED!`, this.x, this.body.y - 22, P.yellow, 2, 20);
      this.d.popups.text('HP FULL!', this.x, this.body.y - 8, P.monsterLight, 1, 18);
      this.d.fx.spitBones(m.x, m.y, this.facing);
      this.d.hitStop.trigger(4);
      this.d.cam.shake(0.4);
      this.squash(1.15, 0.9);
      this.say('drink');
    }
  }

  // ----------------------------------------------------------------- super

  private startSuper() {
    this.superCharge = 0;
    this.superLock = this.T.superLockTime;
    this.sayText(this.def.superAttack.name, 1600);
    this.startAction('super', this.def.superAttack.anim);
    this.squash(0.85, 1.2);
    this.d.cam.shake(0.3);
  }

  /** Level the nearest building in front (or around) and squish everything close. */
  private unleashSuper() {
    const sa = this.def.superAttack;
    const reach = sa.reach * this.size;
    const ahead = (bx: number, br: number) => (this.facing > 0 ? bx - this.x : this.x - br);
    const target = this.d.destruction.buildings
      .filter((b) => b.floors.length && ahead(b.x, b.right) < reach && ahead(b.x, b.right) > -b.width)
      .sort((a, c) => Math.abs(a.x + a.width / 2 - this.x) - Math.abs(c.x + c.width / 2 - this.x))[0];
    this.squash(1.35, 0.75);
    this.d.cam.shake(1);
    this.d.hitStop.trigger(5);
    this.d.fx.dustWave(this.x, this.y, 120, 60);
    this.d.events.emitT('quake', this.x, this.y, 300);
    const r = reach;
    for (const c of this.d.crowd.inRect(this.x - r, this.y - 16, r * 2, 18, false)) this.d.crowd.squish(c);
    for (const v of this.d.traffic.inRect(this.x - r, this.y - 20, r * 2, 22, ['drive', 'wreck'])) this.d.traffic.stomp(v);
    if (target) this.d.destruction.levelBuilding(target);
    else this.d.popups.text('...NOTHING TO SMASH?', this.x, this.body.y - 20, P.silver);
  }

  private die() {
    this.dead = true;
    this.hp = 0;
    const h = this.holding;
    this.holding = null;
    if (h instanceof Vehicle) this.d.traffic.throw(h, 0, -60);
    else if (h) this.d.crowd.throw(h, 0, -60);
    this.body.setVelocity(0, 0);
    this.playAnim('hurt');
    this.d.cam.shake(0.7);
    this.say('die');
    // keel over (origin is at the feet, so lift a little to lie on the street)
    this.body.setEnable(false);
    this.scene.tweens.add({ targets: this, angle: -90 * this.facing, y: this.y - this.def.deathLift, duration: 600, ease: 'Bounce.easeOut' });
  }
}
