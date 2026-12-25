import type { StreetDamage } from '../systems/StreetDamage';
import * as Phaser from 'phaser';
import type { CharacterDef, FramePoint, QuirkKind, ReachBox, SayKind } from '../config/characters';
import { quirkLines } from '../config/characters';
import { ArmyTuning, Depth, FlopTuning, HeavyTuning, StepTuning, GROUND_Y, World, LabTuning, PropTuning, QuirkTuning, Score, SprintTuning, StompTuning, StreetTuning, SwatTuning, ThrowTuning, TILE } from '../config/game';
import { announce } from '../systems/ComboSystem';
import { GOO } from '../systems/particles/Effects';
import { Barrel } from './Barrel';
import { STYLE_DEBRIS, isHouse } from '../assets/art/tiles';
import { Assets } from '../assets/AssetLoader';
import type { Building } from './Building';
import { Palette as P } from '../config/palette';
import type { CameraFx } from '../systems/CameraFx';
import type { CrowdSystem } from '../systems/CrowdSystem';
import type { DestructionSystem } from '../systems/destruction/DestructionSystem';
import type { ActKind, GameEvents } from '../systems/GameEvents';
import type { HitStop } from '../systems/HitStop';
import type { InputMap } from '../systems/Input';
import type { Effects } from '../systems/particles/Effects';
import type { Popups } from '../systems/Popups';
import type { PropSystem } from '../systems/PropSystem';
import type { TrafficSystem } from '../systems/TrafficSystem';
import { Civilian } from './Civilian';
import { Vehicle } from './Vehicle';
import { News } from '../systems/News';

export interface MonsterDeps {
  input: InputMap;
  destruction: DestructionSystem;
  crowd: CrowdSystem;
  traffic: TrafficSystem;
  props: PropSystem;
  fx: Effects;
  cam: CameraFx;
  hitStop: HitStop;
  popups: Popups;
  events: GameEvents;
  /** Radioactive barrels lying about (science lab). */
  barrels: Barrel[];
  street: StreetDamage;
}

type Locomotion = 'ground' | 'air' | 'climb';
/** Dev: set to always do this quirk (when the character has it) instead of rolling for it. */
export const quirkDebug: { force: QuirkKind | null } = { force: null };

type Action = 'none' | 'punch' | 'smash' | 'reach' | 'pickup' | 'eat' | 'squeeze' | 'drink' | 'chug' | 'stomp' | 'super' | 'pose' | 'pop' | 'shake' | 'tear' | 'bubble' | 'tug';
type Holdable = Civilian | Vehicle | Barrel;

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
  /** Mega mutation (lab barrel): seconds left, and the growth level to go back to. */
  mega = 0;
  private megaFrom = 1;
  /** Giga (second barrel while Mega): seconds left, and the time to the next footfall. */
  giga = 0;
  private gigaStepIn = 0;
  private megaFlash = 0;
  private chugFx: Phaser.Time.TimerEvent | null = null;
  /** Body slam: when it landed (action time). */
  private slamAt = 0;
  /** Heavy giants: the walk frame last seen (a footfall fires on entering a plant frame) and steps taken. */
  private lastWalkFrame = -1;
  private steps = 0;
  /** The belly flop's glint at the top has played. */
  private flopGleam = false;
  /** Where she stood when the belly flop began: she's held there (no gravity) while the art lifts her. */
  private flopY = 0;
  /** The belly flop's close-up is on. */
  private flopCam = false;
  /** Seconds standing idle, and when the next fidget plays. */
  private idleFor = 0;
  private fidgetAt = 4;
  /** Dev cheat: no damage, no hunger. */
  god = false;
  /** Sandbox mode: hits still knock her about, but HP never drops (no hunger either). */
  sandbox = false;
  /** Overall size multiplier (growth). Hands, reach and body all scale with it. */
  size = 1;
  /** Growth level 1..10 (G + 1..9, G + 0 = 10: twice her size). */
  growth = 1;
  /** A mini-game has the controls: no input, no hunger. */
  locked = false;
  /** Cutscenes: while locked, walk this way (-1 / 1; 0 = stand). */
  scriptAx = 0;

  private actionTime = 0;
  private actionFired = false;
  private punchCooldown = 0;
  private roofSmash = false;
  private pickupTarget: Holdable | null = null;
  private landTime = 0;
  /** The landing's minimum (heavy or light) and how long ago she landed. */
  private landBeat = 0;
  private landFor = 0;
  private hurtTime = 0;
  private lastBottom = 0;
  private lastVy = 0;
  private onRoof = false;
  private heldScream = 0;
  /** The quirk this eat turns into (decided when E is pressed), the people squeezed into a handful, the quirk cooldown. */
  private quirk: QuirkKind | null = null;
  private bundle: Civilian[] = [];
  private pendingBundle: Civilian[] = [];
  private quirkCooldown = 0;
  /** Shaking a riot van's crew out: when the last one fell. */
  private shakeAt = 0;
  /** Pop quirk under way: the tiny in her fist, its puffed-up head, squeezes done, its variant (for the gibs). */
  private popper: { s: Phaser.GameObjects.Sprite; head: Phaser.GameObjects.Image; n: number; variant: number } | null = null;
  /** The bubble quirk's bubble at her lips: the frame showing, chews done, the tiny's variant (for the gibs). */
  private bubbler: { img: Phaser.GameObjects.Image; variant: number; frame: number; chews: number } | null = null;
  /** The tug quirk's tiny: bitten, pulled at until it rips (`phase` 0 bite, 1 tugging, 2 the bottom half in her fist). */
  private tugger: { s: Phaser.GameObjects.Sprite; variant: number; phase: number; ripAt: number; jet: number } | null = null;
  /** The tear quirk's tiny, held in both hands until it tears. */
  private tearer: { s: Phaser.GameObjects.Sprite; variant: number } | null = null;
  private superLock = 0;
  /** Running (Shift). */
  private sprinting = false;
  /** Holding S on the ground: down in a crouch (she doesn't walk). */
  private crouching = false;
  /** Running build-up: seconds run without a break (and which way), 0..1 how far into the sprint, px since the last tread. */
  private runTime = 0;
  private runDir = 0;
  boost = 0;
  private strideAcc = 0;
  /** Sideways speed of the current leap (Space + direction), 0 for a straight jump. */
  leapVx = 0;
  private climbTime = 0;
  /** Super attack in progress: dash (Maxine) or blast wind-up (Jasiri). */
  /** The dash super under way: direction, distance left, buildings it has already hit. */
  private dash: { dir: number; left: number; hit: Set<object>; spin?: boolean; t?: number } | null = null;
  private blastTimer = -1;
  /** Inhale super (Ruòqiáng): people in flight to her mouth, the tally, the gust clock. */
  private inhale: { flying: Map<Civilian, Phaser.Tweens.Tween>; count: number; gust: number; peel: number; emptied: boolean; chewing: boolean; bite: number; bites: number; swallowed: boolean } | null = null;
  private growTween: Phaser.Tweens.Tween | null = null;
  private passTimer = 0;
  private lastDt = 0;
  private drinkFx: Phaser.Time.TimerEvent | null = null;
  private drinkCount = 0;
  private sx = 1;
  private sy = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, def: CharacterDef, private d: MonsterDeps) {
    super(scene, x, y, def.portrait.key, def.portrait.frame);
    this.def = def;
    this.hp = def.tuning.maxHp;
    // squished treats (the ice cream truck) feed her too
    d.events.onT('treat', (hp) => {
      if (this.dead) return;
      this.heal(hp);
      this.d.popups.text(`+${hp} HP`, this.x, this.body.y - 10, P.monsterLight);
    });
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(def.centerX / def.frameWidth, def.feetY / def.frameHeight).setDepth(Depth.monster);
    this.body.setSize(def.body.w, def.body.h).setOffset(def.centerX - def.body.w / 2, def.feetY - def.body.h);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(420);
    this.lastBottom = this.body.bottom;
    this.playAnim('idle');
  }

  private get sfx() {
    return this.d.fx.sfx;
  }

  private get T() {
    return this.def.tuning;
  }

  /**
   * A sheet wider than her frame (a punch's reach) keeps her centred: the extra width is split evenly on both sides.
   * Phaser mirrors a flipped sprite around its frame's middle, not its origin: facing left, the origin moves to her
   * mirrored centre line, so she turns on the spot and her frame points (`world`) land on the art.
   */
  override updateDisplayOrigin() {
    const d = this.def;
    if (d && this.frame) {
      const pad = (this.frame.width - d.frameWidth) / 2;
      const cx = this.flipX ? this.frame.width - (d.centerX + pad) : d.centerX + pad;
      this.originX = cx / this.frame.width;
      this.body?.setOffset(cx - d.body.w / 2, d.feetY - d.body.h);
    }
    return super.updateDisplayOrigin();
  }

  override setFlipX(value: boolean) {
    const turned = value !== this.flipX;
    super.setFlipX(value);
    if (turned) this.updateDisplayOrigin();
    return this;
  }

  private playAnim(name: string, restart = false) {
    const key = `${this.def.anim}_${name}`;
    const cur = this.anims.currentAnim;
    // (a finished one-shot holds its last frame: only a looping anim that stopped is started again)
    if (restart || cur?.key !== key || (!this.anims.isPlaying && cur.repeat !== 0)) this.play(key, true);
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
    if (this.dead || this.hurtTime > 0 || this.god || this.mega > 0) return;
    if (!this.sandbox) this.hp = Math.max(0, this.hp - amount);
    this.hurtTime = 0.5;
    this.d.events.emitT('hurt', amount);
    this.d.cam.shake(0.3);
    this.d.hitStop.trigger(3);
    if (this.loco !== 'climb') this.body.setVelocity(Math.sign(this.x - fromX || 1) * 80, -90);
    if (!this.sandbox) this.d.popups.text(`-${amount}`, this.x, this.body.y - 6, P.bloodLight);
  }

  /** Small arms fire: chips off HP without knocking her about (no stagger, no invulnerable spell). */
  sting(amount: number, x: number, y: number) {
    // (nothing gets through while she's in a mini-game or cutscene)
    if (this.dead || this.god || this.mega > 0 || this.locked) return;
    this.d.fx.sparks(x, y, 3);
    if (this.sandbox) return;
    this.hp = Math.max(0, this.hp - amount);
    this.d.popups.text(`-${amount}`, x, y - 6, P.bloodLight);
    this.d.events.emitT('hurt', amount);
  }

  heal(amount: number) {
    this.hp = Math.min(this.T.maxHp, this.hp + amount);
  }

  /** Say one of the character's lines in a speech bubble. */
  say(kind: SayKind) {
    const lines = this.def.lines[kind];
    this.sayText(lines[(Math.random() * lines.length) | 0]);
  }

  /** Her line for this quirk (`[id.quirk.<kind>]`, else `[id.quirk]`). */
  private sayQuirk(kind: QuirkKind) {
    const lines = quirkLines(this.def, kind);
    this.sayText(lines[(Math.random() * lines.length) | 0]);
  }

  sayText(msg: string, ms?: number) {
    this.d.popups.say(msg, () => ({ ...this.world(this.def.speech ?? this.def.hands.mouth), dir: this.facing }), ms);
  }

  /** Bank kills towards the super attack. */
  addCharge(kills: number) {
    if (this.dead || this.superLock > 0) return;
    const need = this.def.superAttack.kills;
    const was = this.superCharge >= need;
    this.superCharge = Math.min(need, this.superCharge + kills);
    if (!was && this.superCharge >= need) {
      this.d.popups.comment('SUPER READY!', this.x, this.body.y - 14);
    }
  }

  /** Back to full health and a full super meter (a won mini-game's reward). */
  refill() {
    if (this.dead) return;
    this.heal(this.T.maxHp);
    this.addCharge(this.def.superAttack.kills);
  }

  get superReady(): boolean {
    return this.superCharge >= this.def.superAttack.kills;
  }

  /** Grow (or shrink) to a new size multiplier. Hook for future growth mechanics. */
  grow(to: number) {
    this.growTween?.stop();
    const from = this.size;
    to = Phaser.Math.Clamp(to, 0.5, this.giga > 0 ? 100 : 6);
    if (Math.abs(to - from) < 0.01) return;
    // grow in a few visible spurts rather than a smooth slide
    this.growTween = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 500,
      ease: 'Stepped',
      easeParams: [5],
      onUpdate: (tw) => (this.size = Phaser.Math.Linear(from, to, tw.getValue() ?? 1)),
    });
    this.d.cam.shake(to > from ? 0.5 : 0.2);
    this.d.hitStop.trigger(3);
    this.d.fx.dustWave(this.x, this.y, this.def.body.w * to, 30);
    this.d.events.emitT('quake', this.x, this.y, 200);
  }

  /** Growth level 1..9: 1 = normal, 9 = as tall as fits on screen (GROW_MAX_HEIGHT). */
  growLevel(level: number) {
    const n = Phaser.Math.Clamp(level, 1, this.T.growLevels);
    if (n >= 5 && n > this.growth) News.breaking(this.scene.registry, 'growth');
    if (this.mega > 0) {
      // mid-mutation: this is the size she shrinks back to
      this.megaFrom = n;
      return;
    }
    this.growth = n;
    this.grow(this.sizeAt(n));
    this.d.popups.comment(n === 1 ? 'BACK TO NORMAL' : `GROWTH SPURT! ${n}`, this.x, this.body.y - 14);
  }

  /** Size multiplier of a growth level (1 = 1x … top level = growMaxScale). */
  private sizeAt(level: number): number {
    return 1 + ((level - 1) / (this.T.growLevels - 1)) * (this.T.growMaxScale - 1);
  }

  private get speedMul(): number {
    const load = this.holding instanceof Vehicle && this.holding.isTank && this.mega <= 0 ? ArmyTuning.carrySpeed : 1;
    return (this.giga > 0 ? LabTuning.gigaSpeed : this.mega > 0 ? LabTuning.megaSpeed : 1) * load;
  }

  // ----------------------------------------------------------------- mega mutation

  /** Tip the barrel up: radioactive slush pours into her mouth. */
  private beginChug() {
    const b = this.holding;
    if (!(b instanceof Barrel)) return;
    const lip = () => {
      const a = Phaser.Math.DegToRad(b.angle);
      return { x: b.x + Math.sin(a) * LabTuning.chugLip, y: b.y - Math.cos(a) * LabTuning.chugLip };
    };
    const mouth = () => this.world(this.def.hands.mouth);
    this.chugFx = this.d.fx.pourInto(lip, mouth, (LabTuning.chugTime - 0.4) * 1000, GOO);
    this.sfx?.play('inhale', { x: this.x, rate: 1.6, vol: 0.5 });
    this.scene.time.addEvent({
      delay: 380,
      repeat: 2,
      callback: () => {
        if (this.action !== 'chug') return;
        const m = this.world(this.def.hands.mouth);
        this.d.popups.word('glug', m.x - this.facing * 14, m.y - 6);
        this.d.cam.shake(0.1);
      },
    });
  }

  private finishChug() {
    this.action = 'none';
    this.chugFx?.remove();
    this.chugFx = null;
    const b = this.holding;
    if (!(b instanceof Barrel)) return;
    this.holding = null;
    b.empty();
    // the isotopes: no growing, straight to the outro
    if (b.isotope) return this.d.events.emitT('isotopes', this.x);
    if (this.mega > 0) this.startGiga();
    else this.startMega();
  }

  /** Twice the size, faster, and nothing can hurt her: for a little while. */
  startMega() {
    if (this.mega <= 0) this.megaFrom = this.growth;
    this.mega = LabTuning.megaTime;
    this.growth = LabTuning.megaLevel;
    this.grow(this.sizeAt(LabTuning.megaLevel));
    this.hp = this.T.maxHp;
    this.sfx?.play('mutate', { x: this.x });
    this.d.cam.shake(1);
    this.d.cam.lensHit(1);
    this.d.hitStop.trigger(6);
    this.d.fx.goo(this.x, this.y - 40 * this.size, 60, 220);
    this.d.events.emitT('quake', this.x, this.y, 500);
    announce(this.scene.registry, 'MEGA MUTATION!', 1, true);
    News.breaking(this.scene.registry, 'lab-mega');
    this.say('mega');
    this.d.events.emitT('comicCue', 'mega');
  }

  /** Easter egg: a second barrel while Mega. Eight times bigger, slow motion, every step flattens the screen. */
  startGiga() {
    this.giga = LabTuning.gigaTime;
    this.gigaStepIn = LabTuning.gigaStep * 0.5;
    this.mega = Math.max(this.mega, 1);
    this.hp = this.T.maxHp;
    this.boost = 0;
    this.runTime = 0;
    // she outgrows the world's ceiling: let her through, and stand her on the street herself
    this.scene.physics.world.setBounds(0, -20000, World.width, GROUND_Y + 20000);
    this.grow(this.sizeAt(LabTuning.megaLevel) * LabTuning.gigaScale);
    this.sfx?.play('mutate', { x: this.x, rate: 0.5 });
    this.sfx?.play('boom', { x: this.x });
    this.d.cam.shake(1);
    this.d.cam.lensHit(1);
    this.d.hitStop.trigger(8);
    this.d.fx.goo(this.x, this.y - 60, 80, 260);
    this.d.events.emitT('quake', this.x, this.y, 900);
    announce(this.scene.registry, 'GIGA!', 1, true);
    News.breaking(this.scene.registry, 'lab-giga');
    this.say('giga');
  }

  private updateGiga(dt: number) {
    if (this.giga <= 0) return;
    this.giga -= dt;
    const b = this.body;
    if (Math.abs(b.velocity.x) > 1) {
      this.gigaStepIn -= dt;
      if (this.gigaStepIn <= 0) {
        this.gigaStepIn = LabTuning.gigaStep;
        this.gigaStep();
      }
    }
    if (this.giga > 0) return;
    this.giga = 0;
    this.scene.physics.world.setBounds(0, -400, World.width, GROUND_Y + 400);
    this.mega = 0.001; // wears off at once: straight back to her normal size
  }

  /** One Giga footfall: everything on screen is flattened. */
  private gigaStep() {
    const v = this.scene.cameras.main.worldView;
    const x0 = v.x - 40;
    const x1 = v.right + 40;
    const feet = this.body.bottom;
    this.sfx?.play('boom', { x: this.x });
    this.sfx?.play('stomp', { x: this.x });
    this.d.cam.shake(1);
    this.d.cam.wobble(0.03 * (Math.random() < 0.5 ? -1 : 1));
    this.d.hitStop.trigger(4);
    this.d.fx.dustWave(this.x, feet, x1 - x0, 60);
    this.d.fx.shockRing(this.x, feet - 4, 600, (x1 - x0) / 2);
    this.d.street.crater(this.x, 1, 3);
    this.d.popups.word('stomp', this.x, feet - 30);
    this.d.events.emitT('quake', this.x, feet, 600);
    // people: the first few splat properly, the rest are simply gone
    let gore = 0;
    let quiet = 0;
    for (const c of this.d.crowd.inRect(x0, -2000, x1 - x0, GROUND_Y + 2010, true, true)) {
      if (gore < LabTuning.gigaGore && c.mode !== 'inside') this.d.crowd.squish(c), gore++;
      else this.d.crowd.kill(c), quiet++;
    }
    if (quiet > 0) {
      this.d.events.emitT('kill', quiet, false);
      this.d.events.emitT('score', Score.squish * quiet, this.x, feet - 40);
    }
    for (const car of this.d.traffic.inRect(x0, -2000, x1 - x0, GROUND_Y + 2010, ['drive', 'thrown', 'wreck']))
      this.d.traffic.stomp(car, car.x - 40, car.x + 40, 'stomp', true);
    this.d.props.hitRange(x0, x1, this.x);
    for (const bld of this.d.destruction.buildings)
      if (bld.floors.length && !bld.doomed && bld.right > x0 && bld.x < x1) this.d.destruction.superHit(bld, 60, Math.sign(bld.x - this.x));
  }

  private updateMega(dt: number) {
    if (this.mega <= 0) return;
    if (this.giga > 0) {
      // no glow at Giga size: just her
      if (this.isTinted) this.clearTint();
      return;
    }
    this.mega -= dt;
    // radioactive glow: pulses green, flickers fast as it wears off
    this.megaFlash -= dt;
    if (this.megaFlash <= 0) {
      this.megaFlash = this.mega < 2 ? 0.08 : 0.2;
      if (this.isTinted) this.clearTint();
      else this.setTint(P.monsterLight).setTintMode(Phaser.TintModes.MULTIPLY);
    }
    if (Math.random() < dt * 6) {
      const bx = this.x + (Math.random() - 0.5) * this.def.body.w * this.size;
      this.d.fx.goo(bx, this.y - Math.random() * this.def.body.h * this.size, 2, 40, 0, 0.3);
    }
    if (this.mega > 0) return;
    this.mega = 0;
    this.clearTint();
    this.growth = this.megaFrom;
    this.grow(this.sizeAt(this.megaFrom));
    this.d.popups.comment('MUTATION WORE OFF', this.x, this.body.y - 14);
  }

  // ----------------------------------------------------------------- update

  update(dt: number) {
    if (this.dead) return;
    const { input } = this.d;
    const b = this.body;
    const T = this.T;

    if (this.god || this.sandbox) this.hp = T.maxHp;
    else if (!this.locked && this.mega <= 0) this.hp -= T.hungerPerSecond * dt;
    this.updateGiga(dt);
    this.updateMega(dt);
    if (this.hp <= 0) {
      this.die();
      return;
    }

    this.punchCooldown -= dt;
    this.superLock -= dt;
    this.landTime -= dt;
    this.landFor += dt;
    this.hurtTime -= dt;
    this.actionTime += dt;
    this.lastDt = dt;

    const ax = this.locked ? this.scriptAx : input.axisX();
    const ay = this.locked ? 0 : input.axisY();
    const rooted = this.action !== 'none' && this.action !== 'punch';

    // ---- rooftops (only when falling / standing, never while climbing)
    if (this.loco !== 'climb' && !this.leaping && this.giga <= 0) this.resolveRoofs();
    const grounded = b.blocked.down || this.onRoof;

    if (this.loco !== 'climb') {
      if (grounded && this.loco === 'air') this.onLand();
      else if (!grounded && this.loco === 'ground') this.loco = 'air';
    }

    // ---- facing
    if (ax !== 0 && this.action === 'none') this.facing = ax;

    // ---- crouch: S on the ground, standing still (giants with a `<anim>_crouch` anim)
    this.crouching = !this.locked && ay > 0 && this.loco === 'ground' && grounded && this.action === 'none' && !this.holding && !this.dash && this.scene.anims.exists(`${this.def.anim}_crouch`);

    // ---- locomotion
    this.sprinting = false;
    if (this.loco === 'climb') this.updateClimb(ax, ay, dt);
    else if (this.dash) this.updateDash(dt);
    else {
      const sprint = input.down('sprint') && ax !== 0 && !rooted;
      // keep running and she shifts up into a sprint (any break, turn or jump drops her back)
      const was = this.boost;
      if (sprint && this.loco === 'ground' && ax === this.runDir && this.action === 'none') this.runTime += dt;
      else this.runTime = 0;
      this.runDir = sprint ? ax : 0;
      this.boost = Phaser.Math.Clamp((this.runTime - SprintTuning.after) / SprintTuning.ramp, 0, 1);
      if (was === 0 && this.boost > 0) {
        this.sfx?.play('woosh', { x: this.x });
        this.d.popups.word('woosh', this.x, this.body.y - 6);
        this.d.events.emitT('act', 'sprint');
      }
      const base = T.walkSpeed * this.speedMul * (sprint ? T.sprintMul : 1) * (1 + (SprintTuning.topMul - 1) * this.boost);
      const speed = rooted ? 0 : this.action === 'punch' ? base * 0.35 : base;
      if (this.loco === 'air') {
        // a leap keeps its sideways speed (with a little steering); a straight jump drifts
        b.setVelocityX(this.leapVx !== 0 ? this.leapVx + ax * 12 : ax * T.walkSpeed * this.speedMul * 0.6);
      } else {
        b.setVelocityX(this.crouching ? 0 : ax * speed);
        this.sprinting = sprint && !this.crouching;
        if (ax !== 0 && !this.locked && speed > 0) this.act(sprint ? 'run' : 'walk');
        // treads: a sprint (or a big giant's walk) pounds the street
        if ((this.boost > 0 || this.growth >= StreetTuning.printGrowth) && grounded && !this.onRoof && Math.abs(b.velocity.x) > 1) {
          this.strideAcc += Math.abs(b.velocity.x) * dt;
          if (this.strideAcc >= SprintTuning.stride * this.size) {
            this.strideAcc = 0;
            this.tread();
          }
        }
      }

      if (!this.locked && this.giga <= 0 && input.pressed('jump') && grounded && !rooted) {
        this.sfx?.play('jump', { x: this.x });
        b.setVelocityY(T.jumpVelocity);
        this.leapVx = ax !== 0 ? ax * Math.max(T.leapSpeed, Math.abs(b.velocity.x)) : 0;
        this.act(this.leapVx !== 0 ? 'leap' : 'jump');
        this.loco = 'air';
        this.onRoof = false;
        this.squash(0.8, 1.22);
        this.d.fx.dust(this.x, this.y, 8, 10, 10);
      }
      // variable jump height
      if (this.loco === 'air' && b.velocity.y < 0 && !input.down('jump') && !this.slamming) b.velocity.y *= 0.88;

      // Down in mid-air: slam straight down
      if (!this.locked && this.loco === 'air' && !this.slamming && !rooted && input.pressed('down')) this.startSlam();
      if (this.slamming) {
        b.setVelocityX(0);
        b.setVelocityY(T.slamSpeed);
      }

      // W / Up in front of a facade: grab on and climb (from the street or mid-jump)
      if (this.T.climb && this.def.canClimb && this.giga <= 0 && ay < 0 && !rooted && !this.holding && this.canClimbAt(this.x, this.chestY())) {
        this.startClimb();
        this.act('climb');
      }
    }

    // ---- a bunker (an army defense line) stops her; she smashes it, or jumps over (Mega and Giga go straight through)
    if (this.loco !== 'climb') {
      const w = this.d.props.wall(b.x - 1, b.right + 1, b.bottom);
      if (w) {
        const side = Math.sign(w.x - this.x) || 1;
        if (this.mega > 0 || this.giga > 0) this.d.props.smash(w, side);
        else {
          const half = this.d.props.halfWidth(w);
          if (side > 0 && b.right > w.x - half) b.x = w.x - half - b.width;
          if (side < 0 && b.x < w.x + half) b.x = w.x + half;
          if (Math.sign(b.velocity.x) === side) b.setVelocityX(0);
          if (Math.sign(this.leapVx) === side) this.leapVx = 0;
        }
      }
    }

    // ---- actions
    if (this.locked || this.giga > 0) {
      // a mini-game drives the giant (Giga: she can only walk)
    } else if (this.action === 'none') {
      if (input.pressed('stomp') && grounded && this.loco === 'ground') {
        this.startStomp();
        this.act('stomp');
      } else if (input.pressed('super') && this.superReady && grounded && this.loco !== 'climb') {
        this.startSuper();
        this.act('super');
      } else if (input.pressed('eat')) {
        const v = this.holding instanceof Vehicle ? this.holding : null;
        if (this.holding instanceof Barrel) this.startAction('chug', 'drink');
        else if (v?.treat) (this.quirk = null), this.startAction('eat'), this.act('treat');
        else if (v?.armored) {
          // armoured: no squeezing it, but the crew can be shaken out of it into her mouth
          if (v.passengers > 0) (this.shakeAt = -SwatTuning.shakeEvery), this.startAction('shake', 'eat'), this.act('eat');
        } else if (v && v.isBus && v.passengers > 0) this.startDrink(), this.act('crushCar');
        else if (v && (v.crumpled || v.wrung) && v.passengers === 0) this.dropHeld();
        else if (v) this.startAction('squeeze'), this.act('crushCar');
        else if (this.holding) {
          this.act('eat');
          this.quirk = this.holding instanceof Civilian && !this.bundle.length ? this.rollQuirk(false) : null;
          // the hand quirks use their own anim if she has one (`<anim>_<quirk>`), else her squeezing anim; the mouth ones her eating anim
          const own = this.quirk && this.scene.anims.exists(`${this.def.anim}_${this.quirk}`);
          this.startAction('eat', own ? this.quirk! : this.quirk && this.quirk !== 'juggle' ? 'squeeze' : 'eat');
        }
        else this.startGrab();
      } else if (input.pressed('throw') && this.holding && this.punchCooldown <= 0) {
        this.act(this.holding instanceof Vehicle ? 'throwCar' : 'throw');
        this.throwHeld(input.down('down'));
      } else if (input.pressed('punch') && this.punchCooldown <= 0) {
        this.act('punch');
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
        // (SWAT just get stepped around: it takes a real attack)
        for (const c of people) {
          if (c.armored && walking && this.mega <= 0) c.x = c.x < this.x ? fx - 3 : fx + fw + 3;
          else this.d.crowd.squish(c);
        }
        if (this.action !== 'pickup') for (const v of cars) this.d.traffic.stomp(v, fx, fx + fw, 'walk', this.mega > 0);
        if (b.bottom > GROUND_Y - 4) this.d.props.hitRange(fx, fx + fw, this.x, undefined, walking);
      } else if (this.loco === 'ground') {
        for (const c of people) c.panic(this.x);
        for (const v of cars) this.d.traffic.bump(v, Math.sign(v.x - this.x) || 1);
      }
    }

    this.growthTrample(dt);

    this.quirkCooldown -= dt;
    if (this.holding) {
      this.positionHeld();
      this.updateHeldScreams(dt);
    }

    this.updateAnimation(ax, ay);
    this.checkFootfall();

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

  private slamming = false;

  /** Tell the tutorial (and anyone listening) what she just did. */
  private act(kind: ActKind) {
    this.d.events.emitT('act', kind);
  }

  private startSlam() {
    this.slamming = true;
    this.act('slam');
    this.leapVx = 0;
    this.squash(0.8, 1.25);
    this.sfx?.play('woosh', { x: this.x, rate: 0.8 });
    this.d.popups.word('woosh', this.x, this.body.y - 6);
    this.d.cam.shake(0.1);
  }

  /** One sprinting footfall: a thump, a cracked footprint, and whatever she brushes past takes a knock. */
  /** Heavy giants: a footfall when her walk reaches a frame where a foot plants. */
  private checkFootfall() {
    const h = this.def.heavy;
    const plant = h?.frames ?? this.def.steps;
    if (!plant) return;
    const walking = this.anims.currentAnim?.key === `${this.def.anim}_walk` && this.anims.isPlaying;
    const f = walking ? Number(this.frame.name) : -1;
    if (f !== this.lastWalkFrame && walking && plant.includes(f) && this.body.blocked.down && Math.abs(this.body.velocity.x) > 1) {
      if (h && !this.onRoof) this.footfall();
      else this.step();
    }
    this.lastWalkFrame = f;
  }

  /** A footstep: a thump, louder (and a jolt, a puff of dust) the bigger she is (`StepTuning`). */
  private step() {
    const S = StepTuning;
    const s = this.size * (this.sprinting ? S.sprintMul : 1);
    this.sfx?.play('stomp', { x: this.x, vol: Math.min(S.volMax, S.vol * s), rate: S.rate * (0.9 + Math.random() * 0.2) / Math.sqrt(this.size) });
    if (this.size >= S.shakeAt) this.d.cam.shake(S.shake * this.size);
    if (!this.onRoof) this.d.fx.dust(this.x + this.facing * 4 * this.size, this.body.bottom, 2, 6, 4);
  }

  /** One heavy step: thump, print (now and then a crack), squish under the foot, knock the rest over, rattle the buildings. */
  private footfall() {
    const H = HeavyTuning;
    const s = this.size;
    const x = this.x;
    const feet = this.body.bottom;
    const k = this.sprinting ? H.sprintMul : 1;
    this.d.cam.shake(H.shake * k * s);
    this.sfx?.play('stomp', { x, vol: 0.45 * k, rate: 0.75 });
    this.d.fx.dust(x + this.facing * 6, feet, 6, 10, 8);
    this.steps++;
    this.d.street.mark(this.steps % H.crackEvery === 0 ? (this.steps % 2 ? 'crack0' : 'crack1') : 'print', x, s);
    const r = H.footR * s;
    for (const c of this.d.crowd.inRect(x - r, feet - 12, r * 2, 14, false)) if (!c.armored) this.d.crowd.squish(c);
    const kr = H.knockR * s * k;
    for (const c of this.d.crowd.inRect(x - kr, feet - 14, kr * 2, 16, false)) this.d.crowd.knock(c, x);
    const cr = H.carR * s * k;
    for (const v of this.d.traffic.inRect(x - cr, feet - 20, cr * 2, 22, ['drive'])) this.d.traffic.hop(v, Math.sign(v.x - x) || 1);
    this.d.props.hitRange(x - cr, x + cr, x);
    const b = this.body;
    this.d.destruction.rattle(b.x - H.rattleR * s, b.right + H.rattleR * s, GROUND_Y - H.rattleH * s * k, H.glass * k, H.chip * k);
  }

  private tread() {
    const feet = this.body.bottom;
    const k = Math.max(this.boost, 0.4);
    this.d.cam.shake(SprintTuning.shake * k * this.size);
    this.sfx?.play('stomp', { x: this.x, vol: 0.25 * k });
    this.d.fx.dust(this.x - this.facing * 4, feet, 4, 8, 6);
    this.d.street.mark('print', this.x, this.size);
    if (this.boost <= 0) return;
    const b = this.body;
    this.d.destruction.hitRect(b.x - 4, b.y, b.width + 8, b.height, SprintTuning.damage, this.facing);
    this.d.props.hitRange(b.x, b.right, this.x - this.facing * 10);
  }

  private onLand() {
    this.loco = 'ground';
    this.leapVx = 0;
    const slam = this.slamming;
    this.slamming = false;
    const impact = this.lastVy;
    if (impact < 120) return;
    if (slam) this.slamImpact();
    this.sfx?.play('land', { x: this.x, vol: Math.min(1, impact / 250) });
    const heavy = impact > 220;
    // the landing anim plays out (walking off cuts it short after the first beat)
    const land = this.scene.anims.get(`${this.def.anim}_land`);
    this.landBeat = heavy ? 0.22 : 0.12;
    this.landTime = Math.max(this.landBeat, (land?.duration ?? 0) / 1000);
    this.landFor = 0;
    this.squash(1.25, 0.8);
    this.d.cam.shake(heavy ? 0.5 : 0.3);
    this.d.hitStop.trigger(heavy ? 3 : 2);
    this.d.fx.dustWave(this.x, this.y, this.def.body.w * this.size, heavy ? 30 : 16);
    this.d.events.emitT('quake', this.x, this.y, heavy ? 200 : 140);
    if (!this.onRoof && this.body.bottom > GROUND_Y - 6) this.d.street.crater(this.x, (impact - 120) / 160 + (slam ? 1 : 0), this.size);
    // Every jump lands as a stomp: squish & flatten everything close, crack the buildings around.
    const r = Math.round((this.def.body.w / 2 + this.T.landRadius) * this.size * (slam ? this.T.slamRadiusMul : 1));
    const x0 = this.x - r;
    const feet = this.body.bottom;
    for (const c of this.d.crowd.inRect(x0, feet - 12, r * 2, 14, false)) this.d.crowd.squish(c);
    for (const v of this.d.traffic.inRect(x0, feet - 14, r * 2, 16, ['drive', 'wreck'])) this.d.traffic.stomp(v, x0, x0 + r * 2, slam ? 'stomp' : 'land', this.mega > 0);
    if (feet > GROUND_Y - 4) this.d.props.hitRange(x0, x0 + r * 2, this.x);
    const dmg = this.T.landDamage + (heavy ? 1 : 0) + (slam ? this.T.slamDamage : 0);
    if (this.onRoof) {
      this.d.destruction.hitRect(this.body.x, feet, this.body.width, 8, dmg, 0);
      // a giant dropping onto a roof caves the top storeys in (and falls through)
      const bld = this.d.destruction.buildingAt(this.x);
      if (bld && impact > this.T.roofCaveSpeed) {
        const n = (impact > this.T.heavyLand ? 2 : 1) + (this.size >= 1.5 ? 1 : 0) + (slam ? 1 : 0);
        for (let i = 0; i < n; i++) {
          this.scene.time.delayedCall(i * 110, () => {
            if (bld.floors.length) this.d.destruction.collapseFloor(bld, bld.floors.length - 1);
          });
        }
        this.onRoof = false;
      }
    }
    this.d.destruction.hitRect(x0, feet - 24, r * 2, 24, dmg, 0);
  }

  /** The extra punch of a ground slam, on top of the normal landing stomp. */
  private slamImpact() {
    const k = this.size;
    const feet = this.body.bottom;
    const squishR = (this.def.body.w / 2 + this.T.landRadius) * k * this.T.slamRadiusMul;
    const flingR = squishR + this.T.slamFling * k;
    this.squash(1.4, 0.7);
    this.sfx?.play('stomp', { x: this.x });
    this.sfx?.play('boom', { x: this.x, vol: 0.7 });
    this.d.cam.shake(0.85);
    this.d.cam.lensHit(0.5);
    this.d.hitStop.trigger(4);
    this.d.popups.word('stomp', this.x, feet - 26 * k);
    this.d.fx.dustWave(this.x, feet, flingR * 1.5, 44);
    this.d.events.emitT('stomp', this.x, feet, squishR);
    // everyone just outside the crater is thrown clear
    for (const c of this.d.crowd.inRect(this.x - flingR, feet - 40, flingR * 2, 42, false)) {
      const dx = c.x - this.x;
      if (Math.abs(dx) > squishR) this.d.crowd.throw(c, Math.sign(dx || 1) * (140 + Math.random() * 120), -160 - Math.random() * 120);
    }
    for (const v of this.d.traffic.inRect(this.x - flingR, feet - 16, flingR * 2, 18, ['drive', 'wreck'])) {
      if (!v.isBus && Math.abs(v.x - this.x) > squishR) this.d.traffic.punch(v, Math.sign(v.x - this.x) || 1, this.x);
    }
  }

  /** Is there facade to cling to around this point? Samples a small grid so a single hole doesn't drop you. */
  private canClimbAt(x: number, y: number): boolean {
    const d = this.d.destruction;
    for (const dy of [0, 8, 16]) for (const dx of [-6, 0, 6]) if (d.tileAt(x + dx, y + dy)) return true;
    return false;
  }

  /** Where the hands grip a facade while climbing. */
  private chestY(): number {
    return this.body.y + Math.min(14, this.body.height * 0.3);
  }

  private startClimb() {
    this.loco = 'climb';
    this.leapVx = 0;
    this.climbTime = 0;
    this.onRoof = false;
    this.body.setAllowGravity(false);
    this.body.setVelocity(0, 0);
  }

  private stopClimb(next: Locomotion) {
    this.loco = next;
    this.angle = 0;
    this.body.setAllowGravity(true);
  }

  private updateClimb(ax: number, ay: number, dt: number) {
    const b = this.body;
    const { destruction, input } = this.d;
    const busy = this.action !== 'none';
    b.setVelocity(busy ? 0 : ax * this.T.climbSpeed * 0.7, busy ? 0 : ay * this.T.climbSpeed);

    // no climbing sheet yet: wriggle up the wall
    const moving = !busy && (ax !== 0 || ay !== 0);
    if (moving) this.climbTime += dt;
    this.angle = moving ? Math.round(Math.sin(this.climbTime * 16) * 5) : 0;

    if (input.pressed('jump')) {
      this.stopClimb('air');
      b.setVelocity(ax * this.T.walkSpeed, this.T.jumpVelocity * 0.8);
      this.leapVx = ax * this.T.leapSpeed;
      this.squash(0.8, 1.2);
      return;
    }
    if (b.blocked.down && ay > 0) {
      this.stopClimb('ground');
      return;
    }

    if (!this.canClimbAt(this.x, this.chestY())) {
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
    this.sfx?.play('swing', { x: this.x });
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
    const barrel = this.barrelIn(g);
    // a statue on its plinth: rip it off (the plinth crumbles) and take it
    const statue = !barrel && !car ? this.d.props.statueIn(g.x, g.x + g.w) : null;
    const ripped = statue ? this.d.props.rip(statue, this.facing) : null;
    const ground: Holdable | null = barrel ?? car ?? ripped ?? person ?? null;
    this.pendingBundle = [];
    if (person && !barrel && !car && !ripped && this.rollQuirk(true) === 'handful') {
      // not one person: everyone within reach
      const R = QuirkTuning.handfulReach;
      const wide = this.d.crowd
        .inRect(this.facing > 0 ? g.x : g.x - R, g.y, g.w + R, g.h, false, false)
        .filter((c) => c !== person)
        .sort((a, c) => Math.abs(a.x - this.x) - Math.abs(c.x - this.x))
        .slice(0, QuirkTuning.handful - 1);
      if (wide.length + 1 >= QuirkTuning.handfulMin) {
        this.pendingBundle = wide;
        this.sayQuirk('handful');
      } else this.quirkCooldown = 0; // not enough people: try again next time
    }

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

  /** A free barrel lying in the grab box. */
  private barrelIn(g: { x: number; y: number; w: number; h: number }): Barrel | null {
    return this.d.barrels.find((b) => b.active && b.free && b.x > g.x - 4 && b.x < g.x + g.w + 4 && b.y > g.y - 4 && b.y - 14 < g.y + g.h) ?? null;
  }

  private take(t: Holdable) {
    if (t instanceof Barrel) t.grab();
    else if (t instanceof Vehicle) this.d.traffic.grab(t);
    else this.d.crowd.grab(t);
    this.holding = t;
    this.act(t instanceof Vehicle ? 'grabCar' : 'grab');
    this.bundle = t instanceof Civilian ? this.pendingBundle : [];
    this.pendingBundle = [];
    for (const c of this.bundle) this.d.crowd.grab(c);
    this.heldScream = 0.4;
    this.squash(1.08, 0.94);
    this.say(t instanceof Barrel ? 'barrel' : t instanceof Vehicle ? (t.isBus ? 'grabBus' : 'grabCar') : 'grab');
  }

  /** Whoever is in her hand never stops screaming (cars: only while someone's still inside). */
  private updateHeldScreams(dt: number) {
    const h = this.holding!;
    if (h instanceof Barrel || (h instanceof Vehicle && h.passengers <= 0)) return;
    this.heldScream -= dt;
    if (this.heldScream > 0) return;
    this.heldScream = 0.55 + Math.random() * 0.6;
    const src = this.bundle.length && Math.random() < 0.7 ? this.bundle[(Math.random() * this.bundle.length) | 0] : h;
    this.d.popups.word('held', src.x + (Math.random() - 0.5) * 10, src.y - (h instanceof Vehicle ? 16 : 14));
  }

  /** Drop whatever she's holding (a mini-game is starting): it falls at her feet. */
  letGo() {
    const h = this.holding;
    this.holding = null;
    if (h instanceof Barrel) h.drop();
    else if (h instanceof Vehicle) this.d.traffic.throw(h, this.facing * 30, 40);
    else if (h) this.d.crowd.throw(h, this.facing * 30, 40);
    for (const c of this.bundle) this.d.crowd.throw(c, (Math.random() - 0.5) * 60, 40);
    this.bundle = [];
  }

  /** Let go of a squeezed-out wreck: it just falls from her hand. */
  private dropHeld() {
    const h = this.holding;
    if (!(h instanceof Vehicle)) return;
    this.holding = null;
    this.d.traffic.throw(h, this.facing * 30, 40);
    this.sfx?.play('woosh', { x: this.x, rate: 1.5, vol: 0.4 });
    this.squash(1.04, 0.97);
  }

  /** `down` (S held): thrown `ThrowTuning.downAngle` degrees down into the street, at the same speed. */
  private throwHeld(down = false) {
    const h = this.holding;
    if (!h) return;
    this.holding = null;
    this.punchCooldown = this.T.punchCooldownMs / 1000;
    // a tank is heavy: a short, low heave
    const heavy = h instanceof Vehicle && h.isTank && this.mega <= 0 ? ArmyTuning.throwSpeed : 1;
    let vx = this.facing * (h instanceof Vehicle ? 270 : 260) * heavy;
    let vy = -150 * (heavy < 1 ? 0.7 : 1);
    if (down) {
      const speed = Math.hypot(vx, vy);
      const a = (ThrowTuning.downAngle * Math.PI) / 180;
      vx = this.facing * speed * Math.cos(a);
      vy = speed * Math.sin(a);
    }
    if (h instanceof Barrel) h.throw(vx, vy);
    else if (h instanceof Vehicle) this.d.traffic.throw(h, vx, vy);
    else this.d.crowd.throw(h, vx, vy);
    for (const c of this.bundle) this.d.crowd.throw(c, vx * (0.6 + Math.random() * 0.7), vy - (down ? 0 : Math.random() * 70));
    this.bundle = [];
    this.say('throw');
    this.sfx?.play('woosh', { x: this.x });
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
    // the pop was cut short (hurt, grabbed, a mini-game): it goes off right away
    if (this.popper && this.action !== 'pop') this.popBurst();
    if (this.tearer && this.action !== 'tear') this.tearApart();
    if (this.tugger && this.action !== 'tug') this.tugEnd();
    if (this.bubbler && this.action !== 'bubble') this.bubblePop();
    switch (this.action) {
      case 'pop': {
        const p = this.popper;
        if (!p) {
          this.action = 'none';
          break;
        }
        const N = QuirkTuning.popSqueezes;
        if (p.n < N && t >= p.n * QuirkTuning.popEvery) {
          // squeeze: the head puffs up purple, head0 then head1 (and goes back, until the last one)
          p.head.setFrame(Assets.frame('bighead', 'head0')).setVisible(true);
          p.n++;
          this.playAnim(this.popAnim(), true);
          this.sfx?.play('puff', { x: this.x });
          this.d.popups.word('held', p.s.x, p.s.y - 22);
          this.squash(1.05, 0.96);
          this.d.cam.shake(0.05);
        }
        const since = t - (p.n - 1) * QuirkTuning.popEvery;
        if (p.n > 0 && since >= QuirkTuning.popPuff / 2) p.head.setFrame(Assets.frame('bighead', 'head1'));
        if (p.n < N && since >= QuirkTuning.popPuff) p.head.setVisible(false);
        this.trackPop();
        if (t >= N * QuirkTuning.popEvery) this.popBurst();
        break;
      }
      case 'tug': {
        this.updateTug(t);
        break;
      }
      case 'tear': {
        // both hands on the tiny, it stretches wider and wider... (see `tearApart`)
        const p = this.tearer;
        if (p && this.def.tear) {
          const g = this.world(this.def.tear.grip);
          const k = Phaser.Math.Clamp((t - 0.4) / (QuirkTuning.tearAt - 0.4), 0, 1);
          const wob = k > 0 ? (Math.floor(t * 30) % 2 ? 1 : -1) * Math.round(k) : 0;
          p.s.setPosition(g.x + wob, g.y - 2).setScale(1 + k * QuirkTuning.tearStretch, 1).setFlipX(this.facing < 0);
          if (k > 0 && Math.random() < 0.15) this.d.cam.shake(0.03);
          if (t >= QuirkTuning.tearAt) this.tearApart();
        }
        if (t >= QuirkTuning.tearEnd) this.action = 'none';
        break;
      }
      case 'bubble': {
        // chew, chew... then the bubble swells from her lips (see `bubblePop`)
        const b = this.bubbler;
        const Q = QuirkTuning;
        const grown = Q.bubbleChew + 4 * Q.bubbleGrow;
        const burst = grown + 4 * Q.bubbleWobble;
        if (b && this.def.bubble) {
          const i = t < Q.bubbleChew ? -1 : t < grown ? Math.floor((t - Q.bubbleChew) / Q.bubbleGrow) : Math.min(7, 4 + Math.floor((t - grown) / Q.bubbleWobble));
          // the bite is the eat anim; then a chew or two with her mouth (no hand)
          if (b.chews < 2 && t >= b.chews * (Q.bubbleChew / 2) + 0.15) (b.chews++, this.squash(1.04, 0.97), this.sfx?.play('chew', { x: this.x }));
          // some blow it from their idle pose (the hand down once the bite's in)
          if (this.def.bubble.idle && t >= 0.15) this.playAnim('idle');
          const m = this.world(this.def.bubble.mouth);
          const flip = this.facing < 0;
          b.img.setPosition(Math.round(m.x), Math.round(m.y)).setFlipX(flip).setOrigin(flip ? 46 / 48 : 2 / 48, 40 / 48).setScale(this.size * QuirkTuning.bubbleScale);
          if (i >= 0) {
            if (b.frame !== i) (b.frame = i), b.img.setFrame(Assets.frame('fernanda_bubble', `f${i}`)).setVisible(true), i < 4 && this.sfx?.play('puff', { x: m.x });
          }
          if (t >= burst) this.bubblePop();
        }
        if (t >= burst + Q.bubbleBurst + 0.2) this.action = 'none';
        break;
      }
      case 'punch':
        if (fire(0.06)) this.resolveHit(this.roofSmash ? null : this.def.punch);
        if (t >= 0.2) this.action = 'none';
        break;
      case 'smash':
        if (fire(this.def.lowHit?.at ?? 0.1)) this.resolveHit(this.def.lowSmash);
        if (t >= (this.def.lowHit?.end ?? 0.26)) this.action = 'none';
        break;
      case 'reach':
        if (t >= 0.18) this.action = 'none';
        break;
      case 'pickup':
        if (fire(this.def.pickupGrabAt)) this.finishPickup();
        if (t >= 0.5) this.action = 'none';
        break;
      case 'eat':
        if (fire(0.17)) this.quirk ? this.runQuirk() : this.chomp();
        if (t >= 0.5) (this.action = 'none'), (this.quirk = null);
        break;
      case 'shake': {
        // tip the riot van over her mouth: one crew member drops in every `shakeEvery`
        const v = this.holding instanceof Vehicle ? this.holding : null;
        if (!v) {
          this.action = 'none';
          break;
        }
        v.angle = this.facing * (-50 + Math.sin(t * 40) * 12);
        if (v.passengers > 0 && t >= 0.15 && this.actionTime - this.shakeAt >= SwatTuning.shakeEvery) {
          this.shakeAt = this.actionTime;
          this.shakeOut(v);
        }
        if (v.passengers <= 0 && this.actionTime - this.shakeAt >= 0.3) {
          v.angle = 0;
          this.action = 'none';
        }
        break;
      }
      case 'squeeze':
        if (fire(0.18)) this.crushHeld();
        if (t >= 0.45) this.action = 'none';
        break;
      case 'drink':
        if (fire(0.3)) this.beginPour();
        if (t >= this.T.drinkTime) this.finishDrink();
        break;
      case 'chug':
        if (fire(0.25)) this.beginChug();
        if (t >= LabTuning.chugTime) this.finishChug();
        break;
      case 'pose':
        if (t >= this.poseTime) this.action = 'none';
        break;
      case 'stomp':
        const hitAt = this.def.stompHit?.at ?? 0.22;
        const wooshAt = Math.max(0.06, hitAt - 0.16);
        if (t >= wooshAt && t - this.lastDt < wooshAt && !this.locked) {
          this.sfx?.play('woosh', { x: this.x, rate: 1.2 });
          const f = this.stompFoot();
          this.d.popups.word('woosh', f.x - this.facing * 8, f.y - 30 * this.size);
        }
        if (fire(hitAt)) this.stompImpact();
        if (t >= (this.def.stompHit?.end ?? 0.45)) this.action = 'none';
        break;
      case 'super': {
        const kind = this.def.superAttack.kind;
        if (kind === 'stomp') {
          // body slam: up she goes... and down she comes, belly first
          if (!this.actionFired) {
            if (this.body.velocity.y > 0) this.playAnim('fall');
            if ((t > 0.2 && this.body.blocked.down) || t > 1.8) {
              this.actionFired = true;
              this.slamAt = t;
              this.playAnim('land', true);
              this.unleashSuper();
            }
          } else if (t >= this.slamAt + 0.5) this.action = 'none';
        } else if (kind === 'flop') {
          this.updateFlop(t);
        } else if (kind === 'blast') {
          this.updateBlastWindup(t);
        } else if (kind === 'inhale') {
          this.updateInhale(t, this.lastDt);
        }
        // dash: ends in updateDash
        break;
      }
    }
  }

  private finishPickup() {
    const g = this.box(this.def.grabGround);
    const t = this.pickupTarget;
    this.pickupTarget = null;
    const stillThere =
      t &&
      ((t instanceof Barrel && t.active && t.free) ||
        (t instanceof Vehicle && (t.mode === 'drive' || t.mode === 'wreck')) ||
        (t instanceof Civilian && t.mode !== 'dead' && t.mode !== 'held')) &&
      Math.abs(t.x - (g.x + g.w / 2)) < g.w;
    if (stillThere) return this.take(t!);
    // whatever is at hand now
    const car = this.d.traffic.nearestPickable(g.x, g.y, g.w, g.h, this.x);
    const person = this.d.crowd.inRect(g.x, g.y, g.w, g.h, false, false)[0];
    const other = this.barrelIn(g) ?? car ?? person;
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
      this.d.popups.word('snatch', c.x, c.y - 14);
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
    const props = this.d.props.hitRect(rx, ry, rw, rh, this.x);

    const fistY = ry + rh / 2;
    if (tiles > 0 || people.length > 0 || cars.length > 0 || props > 0) {
      this.d.hitStop.trigger(tiles > 1 ? 4 : 3);
      this.sfx?.play('punch', { x: fistX });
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
    if (c instanceof Vehicle && c.treat) return this.eatCart(c);
    if (!(c instanceof Civilian)) return;
    if (this.bundle.length) return this.chompHandful(c);
    this.holding = null;
    const { x: mx, y: my } = this.world(this.def.hands.mouth);
    this.d.crowd.kill(c);
    this.d.fx.blood(mx, my, 60, 120, this.facing * 0.4);
    this.d.fx.bloodFountain(mx, my, 300);
    this.d.fx.spitBones(mx, my, this.facing);
    this.heal(this.T.eatHeal);
    this.d.popups.word('eat', mx, my - 14);
    if (Math.random() < 0.6) this.say('eat');
    this.d.popups.text(`+${this.T.eatHeal} HP`, this.x, this.body.y - 10, P.monsterLight);
    this.d.events.emitT('score', Score.eat, mx, my - 24);
    this.d.events.emitT('kill', 1, true);
    this.d.events.emitT('comicCue', 'eat');
    this.d.hitStop.trigger(3);
    this.d.cam.shake(0.15);
    this.squash(1.1, 0.93);
  }

  /** One of the riot van's crew falls out of it into her mouth. */
  private shakeOut(v: Vehicle) {
    v.passengers--;
    const { x: mx, y: my } = this.world(this.def.hands.mouth);
    const s = this.scene.add.sprite(v.x, v.y - 10, `civ${v.crewVariant}`).setOrigin(0.5, 1).setDepth(Depth.held + 0.1);
    s.play(`civ${v.crewVariant}_held`);
    this.d.popups.word('held', v.x, v.y - 20);
    this.scene.tweens.add({
      targets: s,
      x: mx,
      y: my + 6,
      duration: 140,
      ease: 'Quad.easeIn',
      onComplete: () => {
        s.destroy();
        this.d.fx.blood(mx, my, 40, 110, this.facing * 0.4);
        this.d.fx.spitBones(mx, my, this.facing);
        this.d.popups.word(Math.random() < 0.5 ? 'crunch' : 'eat', mx, my - 14);
        this.sfx?.play('crunch', { x: mx });
        this.d.hitStop.trigger(2);
        this.squash(1.06, 0.95);
        this.feed(1, mx, my);
      },
    });
  }

  /** A whole hot dog cart (umbrella and all) or ice cream truck. The truck takes two bites: the first crumples it
   * into a cone in her fist (`PropTuning.icecreamBite` of its heal), the second eats the cone. */
  private eatCart(v: Vehicle) {
    const { x: mx, y: my } = this.world(this.def.hands.mouth);
    const ice = v.treat === 'icecream';
    const whole = Math.round(this.T.eatHeal * (ice ? PropTuning.icecreamHeal : PropTuning.hotdogHeal));
    const bite = Math.round(whole * PropTuning.icecreamBite);
    if (ice && !v.crumpled) {
      v.crumpled = true;
      v.bitten = true;
      v.setFrameName('crumpled');
      this.d.fx.icecream(mx, my, 50, 110, this.facing * 0.4);
      this.d.fx.metal(mx, my, [P.white, P.pink], 6, 80, this.facing * 0.4);
      this.heal(bite);
      this.d.popups.word('crunch', mx, my - 14);
      this.d.popups.text(`+${bite} HP`, this.x, this.body.y - 10, P.monsterLight);
      this.d.hitStop.trigger(3);
      this.d.cam.shake(0.15);
      this.squash(1.08, 0.95);
      return;
    }
    this.holding = null;
    this.d.traffic.consume(v);
    const hp = ice ? whole - (v.bitten ? bite : 0) : whole;
    if (ice) this.d.fx.icecream(mx, my, 70, 130, this.facing * 0.4);
    else this.d.fx.condiments(mx, my, 50, this.facing * 0.4);
    this.d.fx.debris(mx, my, [P.silver, P.gray, P.steel], 6, 100, this.facing * 0.5);
    this.heal(hp);
    this.d.popups.word(ice ? 'icecream' : 'mustard', mx, my - 14);
    this.d.popups.text(`+${hp} HP`, this.x, this.body.y - 10, P.monsterLight);
    this.say(ice ? 'icecream' : 'hotdog');
    this.d.events.emitT('score', ice ? Score.icecream : Score.hotdog, mx, my - 24);
    this.d.hitStop.trigger(4);
    this.d.cam.shake(0.2);
    this.squash(1.12, 0.92);
    this.scene.time.delayedCall(800, () => {
      if (this.dead) return;
      const m = this.world(this.def.hands.mouth);
      this.d.popups.word('burp', m.x, m.y - 10);
      this.sfx?.play('burp', { x: this.x });
    });
  }

  // ----------------------------------------------------------------- signature quirks

  /** Roll for this giant's signature quirk (`handful` only when grabbing, the rest only when eating). */
  private rollQuirk(grabbing: boolean): QuirkKind | null {
    const pool = this.def.quirks.filter((q) => (q === 'handful') === grabbing);
    if (!pool.length) return null;
    const forced = quirkDebug.force && pool.includes(quirkDebug.force) ? quirkDebug.force : null;
    if (!forced && (this.quirkCooldown > 0 || Math.random() > QuirkTuning.chance)) return null;
    this.quirkCooldown = QuirkTuning.cooldown;
    return forced ?? pool[(Math.random() * pool.length) | 0];
  }

  /** What eating is worth, quirk or not: HP, score and the HUD's eaten count. */
  private feed(n: number, x: number, y: number, hp = this.T.eatHeal * n) {
    this.heal(hp);
    this.d.popups.text(`+${Math.round(hp)} HP`, this.x, this.body.y - 10, P.monsterLight);
    this.d.events.emitT('score', Score.eat * n, x, y - 24);
    this.d.events.emitT('kill', n, true);
  }

  /** The held tiny, as a free sprite we can fly around (the civilian itself is gone). */
  private decoy(c: Civilian): Phaser.GameObjects.Sprite {
    const s = this.scene.add.sprite(c.x, c.y, c.texture.key).setOrigin(0.5, 1).setDepth(Depth.held).setFlipX(c.flipX);
    s.play(`civ${c.variant}_held`);
    this.d.crowd.kill(c);
    return s;
  }

  /** The pop quirk's squeeze anim: her own `<anim>_pop` if she has one, else the squeeze. */
  private popAnim(): string {
    return this.scene.anims.exists(`${this.def.anim}_pop`) ? 'pop' : 'squeeze';
  }

  /** Where her fist is now: the frame's hand point, else (idle and the like) her holding hand. */
  private heldHand(): FramePoint {
    return this.def.handFrames?.[this.texture.key]?.[Number(this.frame.name)] ?? this.def.hands.hold;
  }

  /** Keep the popping tiny in her fist, its head on its shoulders. */
  private trackPop() {
    const p = this.popper;
    if (!p) return;
    const h = this.world(this.fistPoint());
    const dy = QuirkTuning.popHoldDy;
    p.s.setPosition(Math.round(h.x), Math.round(h.y + dy)).setFlipX(this.facing < 0);
    p.head.setPosition(Math.round(h.x), Math.round(h.y + dy - 11));
  }

  /** POP: the head bursts, then the fist gushes gore for `popFountain` s (following her hand). */
  private popBurst() {
    const p = this.popper;
    if (!p) return;
    this.popper = null;
    if (this.action === 'pop') this.action = 'none';
    const { fx, popups, cam, hitStop } = this.d;
    const x = p.head.x;
    const y = p.head.y;
    p.head.destroy();
    // the headless body stays in her fist while it gushes, then she eats it
    const body = p.s;
    body.stop().setFrame(Assets.frame(`civ${p.variant}`, 'headless'));
    this.sfx?.play('squish', { x });
    fx.blood(x, y, 60, 150, 0, 1.4);
    fx.gibs(x, y, p.variant, this.facing, 90);
    popups.word('pop', x, y - 12);
    hitStop.trigger(4);
    cam.shake(0.2);
    this.squash(1.1, 0.9);
    this.feed(1, x, y);
    // her own pop pose (`<anim>_pophold`) is held while it gushes
    if (this.scene.anims.exists(`${this.def.anim}_pophold`)) this.scriptPose('pophold', QuirkTuning.popFountain);
    const jets = Math.floor((QuirkTuning.popFountain * 1000) / 40);
    this.scene.time.addEvent({
      delay: 40,
      repeat: jets,
      callback: () => {
        if (!this.active) return body.destroy();
        const h = this.world(this.heldHand());
        if (body.active) body.setPosition(Math.round(h.x), Math.round(h.y + QuirkTuning.popHoldDy)).setFlipX(this.facing < 0);
        fx.bloodJet(h.x + this.facing * QuirkTuning.popJetDx, h.y - 2 + QuirkTuning.popJetDy, QuirkTuning.popJet, QuirkTuning.popJetPower, this.facing * QuirkTuning.popJetLean, QuirkTuning.popJetSpread);
      },
    });
    this.scene.time.delayedCall(QuirkTuning.popFountain * 1000 + 120, () => body.active && this.gulpBody(body));
  }

  /** Seconds into the tug quirk at which pull `i` starts (each a little quicker than the last). */
  private tugStart(i: number): number {
    const Q = QuirkTuning;
    let at = Q.tugBite;
    for (let j = 0; j < i; j++) at += Q.tugSlow + ((Q.tugFast - Q.tugSlow) * j) / Math.max(1, Q.tugs - 1);
    return at;
  }

  /** Monika's tug-of-war: bite, pull, pull... RRRIP, the rest gushing in her fist, then in it goes. */
  private updateTug(t: number) {
    const p = this.tugger;
    const g = this.def.tug;
    if (!p || !g) {
      this.action = 'none';
      return;
    }
    const Q = QuirkTuning;
    const show = (name: string) => {
      this.anims.stop();
      this.setTexture(g.sheet, Assets.frame(g.sheet, name));
    };
    if (p.phase === 0) {
      // up to the mouth, the tiny in her fist; on the last frame she bites down
      const i = Math.min(g.bite.length - 1, Math.floor((t / Q.tugBite) * g.bite.length));
      show(g.bite[i]);
      const h = this.world(this.fistPoint());
      p.s.setPosition(h.x, h.y + 5).setFlipX(this.facing < 0); // as held (`positionHeld`)
      if (t >= Q.tugBite) {
        p.phase = 1;
        const m = this.world(g.mouth);
        this.sfx?.play('chomp', { x: m.x });
        this.d.popups.word('eat', m.x, m.y - 12);
        this.d.fx.blood(m.x, m.y, 10, 60, this.facing * 0.4, 0.6);
        this.squash(1.04, 0.97);
      }
      return;
    }
    if (p.phase === 1) {
      // which pull, and how far into it; the first half of each pulls away (far), the second snaps back (near)
      let i = 0;
      while (i < Q.tugs - 1 && t >= this.tugStart(i + 1)) i++;
      const len = this.tugStart(i + 1) - this.tugStart(i);
      const u = (t - this.tugStart(i)) / len;
      const far = u < 0.5;
      show(far ? g.far : g.near);
      const k = (i + (far ? 1 : 0.4)) / Q.tugs; // how stretched by now
      const m = this.world(g.mouth);
      const f = this.world(far ? g.farFist : g.nearFist);
      const dx = f.x - m.x;
      const dy = f.y - m.y;
      const reach = Math.hypot(dx, dy);
      const h = p.s.height * 0.8;
      const sy = Math.max(1 + k * Q.tugStretch * (far ? 1 : 0.35), reach / h);
      p.s.setOrigin(0.5, 0.15).setPosition(m.x, m.y).setRotation(Math.atan2(dy, dx) - Math.PI / 2).setScale(1 - k * 0.25, sy).setFlipX(this.facing < 0);
      if (far && u < 0.08) {
        // each pull: a strain, a squeal, a drop or two
        if (Math.random() < 0.6) this.d.popups.word('held', f.x, f.y - 14);
        this.d.fx.blood((m.x + f.x) / 2, (m.y + f.y) / 2, 3 + i, 50, this.facing * 0.2, 0.4);
        this.d.cam.shake(0.03 + k * 0.05);
        this.squash(1.02, 0.99);
      }
      if (t >= this.tugStart(Q.tugs) - len / 2) this.tugRip();
      return;
    }
    // phase 2: the bottom half gushing in her fist, then up and in, then the hand comes down
    const since = t - p.ripAt;
    if (since < Q.tugHold) {
      show(g.far);
      const f = this.world(g.farFist);
      p.s.setPosition(f.x, f.y + 4);
      if (since >= p.jet) {
        p.jet += 0.04;
        this.d.fx.bloodJet(f.x + this.facing * 2, f.y - 6, 10, 170, this.facing * 0.3, 0.12);
      }
      return;
    }
    const back = [g.near, ...g.after];
    const i = Math.floor((since - Q.tugHold) / Q.tugAfter);
    if (i === 0 && p.s.active) {
      const m = this.world(g.mouth);
      p.s.destroy();
      this.sfx?.play('chomp', { x: m.x });
      this.d.popups.word('eat', m.x, m.y - 12);
      this.d.fx.blood(m.x, m.y, 14, 80, this.facing * 0.3, 0.8);
      this.squash(1.06, 0.95);
    }
    if (i < back.length) show(back[i]);
    else this.tugEnd();
  }

  /** RRRIP: the tiny gives way; the top half stays in her teeth, the bottom half in her fist. */
  private tugRip() {
    const p = this.tugger;
    const g = this.def.tug;
    if (!p || !g || p.phase !== 1) return;
    p.phase = 2;
    p.ripAt = this.actionTime;
    p.jet = 0;
    const { fx, popups, cam, hitStop } = this.d;
    const m = this.world(g.mouth);
    const f = this.world(g.farFist);
    p.s.stop().setRotation(0).setScale(1).setOrigin(0.5, 1).setFrame(Assets.frame(`civ${p.variant}`, 'headless')).setPosition(f.x, f.y + 4);
    fx.blood(m.x, m.y, 45, 150, this.facing * 0.6, 1);
    fx.blood((m.x + f.x) / 2, (m.y + f.y) / 2, 35, 130, 0, 1.2);
    fx.gibs((m.x + f.x) / 2, (m.y + f.y) / 2, p.variant, this.facing, 90);
    popups.word('tear', (m.x + f.x) / 2, m.y - 16);
    this.sfx?.play('squish', { x: m.x });
    hitStop.trigger(4);
    cam.shake(0.22);
    this.squash(1.08, 0.94);
    this.feed(1, m.x, m.y);
  }

  /** The tug ends (or is cut short): whatever is left of the tiny goes. */
  private tugEnd() {
    const p = this.tugger;
    if (!p) return;
    this.tugger = null;
    if (p.phase < 2) {
      this.tugger = p;
      this.tugRip();
      this.tugger = null;
    }
    if (p.s.active) p.s.destroy();
    if (this.action === 'tug') {
      this.action = 'none';
      this.playAnim('idle', true);
    }
  }

  /** SPLOORT: the tiny tears in two, a half flung out of each fist. */
  private tearApart() {
    const p = this.tearer;
    if (!p) return;
    this.tearer = null;
    p.s.destroy();
    const { fx, popups, cam, hitStop } = this.d;
    const tear = this.def.tear;
    const l = tear ? this.world(tear.left) : { x: p.s.x, y: p.s.y };
    const r = tear ? this.world(tear.right) : { x: p.s.x, y: p.s.y };
    const mid = { x: Math.round((l.x + r.x) / 2), y: Math.round((l.y + r.y) / 2) };
    fx.gibs(l.x, l.y, p.variant, -1, 110);
    fx.gibs(r.x, r.y, p.variant, 1, 110);
    fx.blood(l.x, l.y, 45, 160, -0.9, 0.9);
    fx.blood(r.x, r.y, 45, 160, 0.9, 0.9);
    fx.blood(mid.x, mid.y, 30, 120, 0, 1.3);
    popups.word('tear', mid.x, mid.y - 16);
    this.sfx?.play('squish', { x: mid.x });
    hitStop.trigger(4);
    cam.shake(0.25);
    this.squash(1.08, 0.94);
    this.feed(1, mid.x, mid.y);
  }

  /** BLORP: the bubble bursts (f8) and showers the street with what she chewed. */
  private bubblePop() {
    const b = this.bubbler;
    if (!b) return;
    this.bubbler = null;
    const { fx, popups, cam, hitStop } = this.d;
    const img = b.img.setVisible(true).setFrame(Assets.frame('fernanda_bubble', 'f8'));
    const k = this.size * QuirkTuning.bubbleScale;
    const r = 22 * k * Math.min(1, (b.frame + 1) / 4);
    const x = Math.round(img.x + (img.flipX ? -1 : 1) * r);
    const y = Math.round(img.y + 8 * k - r);
    const g = QuirkTuning.bubbleGore;
    fx.blood(x, y, Math.round(70 * g), 170, 0, 1.2);
    fx.blood(x, y, Math.round(40 * g), 180, -1, 0.7);
    fx.blood(x, y, Math.round(40 * g), 180, 1, 0.7);
    fx.gibs(x, y, b.variant, -1, 120);
    fx.gibs(x, y, b.variant, 1, 120);
    fx.spitBones(x, y, this.facing);
    popups.word('bubble', x, y - 14);
    this.sfx?.play('squish', { x });
    hitStop.trigger(4);
    cam.shake(0.25);
    this.squash(1.08, 0.94);
    this.feed(1, x, y);
    this.scene.time.delayedCall(QuirkTuning.bubbleBurst * 1000, () => img.destroy());
  }

  /** The pop's headless body, gulped down once the fountain has run dry. */
  private gulpBody(body: Phaser.GameObjects.Sprite) {
    const { x, y } = this.world(this.def.hands.mouth);
    body.destroy();
    if (this.dead) return;
    if (this.action === 'none' && !this.holding) this.playAnim('eat', true);
    this.d.fx.blood(x, y, 14, 80, this.facing * 0.3, 0.8);
    this.d.popups.word('eat', x, y - 12);
    this.sfx?.play('chomp', { x });
    this.squash(1.06, 0.95);
  }

  /** A tiny flies a path (0..1) with a per-frame callback, then `done`. */
  private fly(s: Phaser.GameObjects.Sprite, ms: number, at: (k: number) => { x: number; y: number }, each: (k: number) => void, done: () => void) {
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 0;
        const p = at(k);
        s.setPosition(p.x, p.y).setAngle(k * 720 * this.facing);
        each(k);
      },
      onComplete: () => {
        s.destroy();
        done();
      },
    });
  }

  private runQuirk() {
    const c = this.holding;
    const kind = this.quirk;
    this.quirk = null;
    if (!(c instanceof Civilian) || !kind) return;
    this.holding = null;
    const { fx, popups, cam, hitStop } = this.d;
    const f = this.facing;
    const hand = this.world(this.fistPoint());
    this.sayQuirk(kind);
    switch (kind) {
      case 'squish': {
        // crushed in her fist for fun: a pop, a squirt of juice down her wrist, the rest on the street
        this.d.crowd.kill(c);
        this.sfx?.play('squish', { x: hand.x });
        fx.blood(hand.x, hand.y, 50, 100, f * 0.3, 0.6);
        fx.gibs(hand.x, hand.y, 0, f, 70);
        fx.bloodFountain(hand.x, hand.y + 4, 250);
        popups.word('squish', hand.x, hand.y - 12);
        this.d.events.emitT('comicCue', 'squish');
        hitStop.trigger(3);
        cam.shake(0.14);
        this.squash(1.08, 0.92);
        this.feed(1, hand.x, hand.y);
        break;
      }
      case 'tear': {
        // Maxine: both hands on it, pulled apart (see the 'tear' action and `tearApart`)
        const variant = c.variant;
        const s = this.decoy(c);
        this.tearer = { s, variant };
        this.startAction('tear', this.scene.anims.exists(`${this.def.anim}_tear`) ? 'tear' : 'squeeze');
        this.d.popups.word('held', s.x, s.y - 16);
        break;
      }
      case 'tug': {
        // Monika: bitten, then a tug-of-war between her teeth and her fist (see the 'tug' action and `updateTug`)
        const s = this.decoy(c);
        this.tugger = { s, variant: c.variant, phase: 0, ripAt: 0, jet: 0 };
        this.startAction('tug', 'eat');
        break;
      }
      case 'bubble': {
        // Fernanda: chewed like gum, blown into a bubble that bursts (see the 'bubble' action and `bubblePop`)
        const variant = c.variant;
        this.decoy(c).destroy();
        const { x, y } = this.world(this.def.hands.mouth);
        popups.word('eat', x, y - 12);
        fx.blood(x, y, 10, 60, f * 0.3, 0.6);
        const img = this.scene.add.image(x, y, 'fernanda_bubble', Assets.frame('fernanda_bubble', 'f0')).setDepth(Depth.held + 0.1).setVisible(false);
        this.bubbler = { img, variant, frame: -1, chews: 0 };
        // the eat anim carries on (the hand's at her mouth): only the action changes
        this.action = 'bubble';
        this.actionTime = 0;
        this.actionFired = false;
        break;
      }
      case 'pop': {
        // Fernanda: squeezed (popSqueezes times, the head puffing up purple), then it pops and gushes (see `popBurst`)
        const variant = c.variant;
        const s = this.decoy(c);
        const head = this.scene.add.image(s.x, s.y, 'bighead', Assets.frame('bighead', 'head0')).setDepth(Depth.held + 0.1).setVisible(false);
        this.popper = { s, head, n: 0, variant };
        this.startAction('pop', this.popAnim());
        this.trackPop();
        break;
      }
      case 'zap': {
        // static: flicker white/black like an X-ray, then a puff of ash and bones
        const flick = (n: number) => {
          if (n >= 6) {
            this.d.crowd.kill(c);
            fx.dust(hand.x, hand.y, 8, 4, 16);
            fx.spitBones(hand.x, hand.y, f);
            return;
          }
          c.setTint(n % 2 ? P.ink : P.white).setTintMode(Phaser.TintModes.FILL);
          fx.sparks(c.x, c.y - 6, 10);
          this.scene.time.delayedCall(70, () => flick(n + 1));
        };
        c.mode = 'held';
        flick(0);
        this.sfx?.play('zap', { x: hand.x });
        popups.word('zap', hand.x, hand.y - 12);
        cam.shake(0.12);
        this.squash(1.06, 0.95);
        this.feed(1, hand.x, hand.y);
        break;
      }
      case 'juggle': {
        // flicked straight up out of the fist, and down into the open mouth
        const s = this.decoy(c);
        const x0 = hand.x;
        const y0 = hand.y;
        this.sfx?.play('woosh', { x: this.x, rate: 1.3, vol: 0.5 });
        popups.word('throw', x0, y0 - 20);
        this.squash(1.12, 0.9);
        this.fly(
          s,
          QuirkTuning.juggleTime * 1000,
          (k) => {
            const m = this.world(this.def.hands.mouth);
            return { x: Phaser.Math.Linear(x0, m.x, k), y: Phaser.Math.Linear(y0, m.y + 6, k) - Math.sin(k * Math.PI) * QuirkTuning.juggleHeight };
          },
          () => {},
          () => {
            if (this.dead) return;
            const m = this.world(this.def.hands.mouth);
            this.sfx?.play('chomp', { x: this.x });
            fx.blood(m.x, m.y, 50, 110, f * 0.4);
            fx.spitBones(m.x, m.y, f);
            popups.word('eat', m.x, m.y - 14);
            hitStop.trigger(3);
            this.squash(1.1, 0.93);
            this.feed(1, m.x, m.y);
          }
        );
        break;
      }
      case 'flick': {
        // a finger-flick: off into the sky on a trail of blood, pops somewhere up there
        const s = this.decoy(c);
        const x0 = hand.x;
        const y0 = hand.y;
        this.sfx?.play('woosh', { x: this.x, rate: 1.1 });
        this.sfx?.play('flick', { x: x0 });
        this.squash(1.14, 0.9);
        let px = x0;
        let py = y0;
        this.fly(
          s,
          QuirkTuning.flickTime * 1000,
          (k) => ({ x: x0 + f * QuirkTuning.flickDist * k, y: y0 - QuirkTuning.flickHeight * Math.sin(k * Math.PI * 0.5) }),
          () => {
            fx.blood(s.x, s.y, 2, 25, 0, 0.3);
            px = s.x;
            py = s.y;
          },
          () => {
            fx.blood(px, py, 45, 140, 0, 1);
            fx.sparks(px, py, 10);
            fx.gibs(px, py, 0, f, 90);
            popups.soundWord('*PING*', px, py - 8);
            this.sfx?.play('splat', { x: px, vol: 0.4 });
            this.feed(1, px, py);
          }
        );
        break;
      }
      case 'spike': {
        // overhand slam into the street, volleyball style
        const s = this.decoy(c);
        const gx = this.x + f * 26;
        const y0 = hand.y - 14;
        this.sfx?.play('woosh', { x: this.x, rate: 1.6, vol: 0.5 });
        this.squash(0.9, 1.14);
        this.fly(
          s,
          140,
          (k) => ({ x: Phaser.Math.Linear(hand.x, gx, k), y: Phaser.Math.Linear(y0, this.y, k * k) }),
          () => {},
          () => {
            fx.squish(gx, this.y);
            fx.dust(gx, this.y, 8, 6, 14);
            popups.word('squish', gx, this.y - 22);
            hitStop.trigger(4);
            cam.shake(0.3);
            this.squash(1.12, 0.9);
            this.feed(1, gx, this.y);
          }
        );
        break;
      }
      default:
        break;
    }
  }

  /** The whole handful goes in at once: blood explosion, a few big chews, one huge gulp. */
  private chompHandful(first: Civilian) {
    const all = [first, ...this.bundle];
    this.bundle = [];
    this.holding = null;
    const n = all.length;
    const m = this.world(this.def.hands.mouth);
    const f = this.facing;
    for (const c of all) this.d.crowd.kill(c);
    this.d.fx.blood(m.x, m.y, 60 + n * 8, 150, f * 0.4);
    this.d.fx.bloodFountain(m.x, m.y, 300 + n * 60);
    this.d.fx.gibs(m.x, m.y, 0, f, 130);
    this.d.fx.spitBones(m.x, m.y, f);
    this.sfx?.play('chomp', { x: this.x });
    this.d.popups.word('eat', m.x, m.y - 14);
    this.d.hitStop.trigger(5);
    this.d.cam.shake(0.4);
    this.squash(1.2, 0.86);
    this.feed(n, m.x, m.y, QuirkTuning.handfulHeal * n);
    this.d.popups.comment(`${n} AT ONCE!`, this.x, this.body.y - 40);
    const bites = 5;
    for (let k = 1; k <= bites; k++) this.scene.time.delayedCall(180 + k * 200, () => !this.dead && this.munch(k));
    this.scene.time.delayedCall(180 + (bites + 1) * 200, () => {
      if (this.dead) return;
      this.sfx?.play('swallow', { x: this.x });
      this.squash(1.3, 0.8);
      this.d.cam.shake(0.3);
      this.d.popups.soundWord('GULP!', m.x, m.y - 18);
    });
  }

  /** Squeeze the held car into a ball. Juice runs down the fist. */
  private crushHeld() {
    const v = this.holding;
    if (!(v instanceof Vehicle)) return;
    const h = this.world(this.fistPoint());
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

  /** The squeezing fist in the current frame (`handFrames`), else the character's squeeze point. */
  private fistPoint(): FramePoint {
    return this.def.handFrames?.[this.texture.key]?.[Number(this.frame.name)] ?? this.def.hands.squeeze;
  }

  private positionHeld() {
    const h = this.holding!;
    const hands = this.def.hands;
    let p: FramePoint;
    if ((this.action === 'eat' && !this.quirk) || this.action === 'shake') p = hands.mouth;
    else if (this.action === 'eat' || this.action === 'squeeze' || this.action === 'drink' || this.action === 'chug' || this.action === 'pop') p = this.fistPoint();
    else if (this.action === 'pickup') {
      // rise from the ground to the holding position with the animation
      const k = Phaser.Math.Clamp((this.actionTime - this.def.pickupGrabAt) / (0.5 - this.def.pickupGrabAt), 0, 1);
      p = { x: Phaser.Math.Linear(hands.ground.x, hands.hold.x, k), y: Phaser.Math.Linear(hands.ground.y, hands.hold.y, k) };
    } else if (this.loco === 'ground' && Math.abs(this.body.velocity.x) > 1) p = hands.walk;
    else p = hands.hold;
    // ...but where the fist really is in this frame wins (except on the way to her mouth)
    const toMouth = (this.action === 'eat' && !this.quirk) || this.action === 'shake';
    const fp = toMouth ? null : this.def.handFrames?.[this.texture.key]?.[Number(this.frame.name)];
    if (fp) p = fp;
    const w = this.world(p);
    if (h instanceof Barrel) {
      // chugging: tipped up to her lips; otherwise carried upright like a soda can
      if (this.action === 'chug') {
        // its lip on her lips, the bottom tipped up out in front of her face
        const lip = this.world(this.def.chug ?? hands.mouth);
        const a = Phaser.Math.DegToRad(-this.facing * LabTuning.chugTilt);
        h.setPosition(Math.round(lip.x - Math.sin(a) * LabTuning.chugLip), Math.round(lip.y + Math.cos(a) * LabTuning.chugLip)).setAngle(-this.facing * LabTuning.chugTilt);
      } else h.setPosition(w.x, w.y + 7).setAngle(0);
      h.setDepth(Depth.held);
    } else if (h instanceof Vehicle && h.wrung && this.action === 'drink') {
      // drinking: the bus's lower (bloody) corner sits right on her mouth, like a carton
      const m = this.world(hands.mouth);
      h.setPosition(m.x + this.facing * Math.round(h.width / 2 - 1), m.y + 2);
      h.setFlipX(this.facing < 0);
    } else if (h instanceof Vehicle && this.action === 'shake') {
      // a riot van tipped up over her open mouth, back doors first
      h.setPosition(w.x + this.facing * 12, w.y - 4);
      h.setFlipX(this.facing < 0);
    } else if (h instanceof Vehicle) {
      h.setPosition(w.x, w.y + h.holdDrop);
      h.setFlipX(this.facing < 0);
    } else {
      // wriggling in the fist
      h.setPosition(w.x + (Math.random() < 0.15 ? (Math.random() < 0.5 ? -1 : 1) : 0), w.y + 5);
      h.setFlipX(this.facing > 0);
      h.setDepth(Depth.held);
      // a handful: the rest squirm around the same fist
      this.bundle.forEach((c, i) => {
        c.setPosition(w.x + ((i % 4) - 1.5) * 3 + (Math.random() < 0.2 ? 1 : 0), w.y + 5 - ((i / 4) | 0) * 4 + (i % 2));
        c.setFlipX((i % 2 === 0) === this.facing > 0);
        c.setDepth(Depth.held + (i % 2 ? 0.1 : -0.1));
      });
    }
  }

  // ----------------------------------------------------------------- anim

  private updateAnimation(ax: number, ay: number) {
    this.anims.timeScale = (this.sprinting ? this.T.sprintMul * (this.dash ? 1.6 : 1) * (1 + this.boost * 0.5) : 1) * this.speedMul;
    if (this.dash) return this.playAnim(this.dash.spin ? 'spin' : 'walk');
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
    if (this.landTime > 0 && !(Math.abs(this.body.velocity.x) > 1 && this.landFor > this.landBeat)) return this.playAnim('land');
    if (this.crouching) {
      this.idleFor = 0;
      return this.playAnim('crouch');
    }
    if (Math.abs(this.body.velocity.x) > 1) {
      this.idleFor = 0;
      // her own running anim if she has one (it carries its own pace: only the sprint's boost speeds it up)
      if (this.sprinting && !this.holding && this.scene.anims.exists(`${this.def.anim}_run`)) {
        this.anims.timeScale = (1 + this.boost * 0.5) * this.speedMul;
        return this.playAnim('run');
      }
      return this.playAnim('walk');
    }
    if (this.holding) {
      this.idleFor = 0;
      return this.playAnim('hold');
    }
    // standing about: now and then a fidget (if the character has one)
    const fidget = `${this.def.anim}_fidget`;
    if (this.anims.currentAnim?.key === fidget && this.anims.isPlaying) return;
    this.idleFor += this.scene.game.loop.delta / 1000;
    if (this.idleFor > this.fidgetAt && this.scene.anims.exists(fidget)) {
      this.idleFor = 0;
      this.fidgetAt = 4 + Math.random() * 4;
      return this.playAnim('fidget', true);
    }
    this.playAnim('idle');
  }

  // ----------------------------------------------------------------- stomp

  private startStomp() {
    this.startAction('stomp');
    this.squash(0.9, 1.12); // leg up...
  }

  /** Where the stomping foot comes down. */
  private stompFoot(): { x: number; y: number } {
    return { x: Math.round(this.x + this.facing * (this.def.stompFoot ?? 6) * this.size), y: this.body.bottom };
  }

  private poseTime = 0;

  /** Where a stomp would land right now and how wide it squishes (for "stomp here" prompts). */
  stompReach(): { x: number; r: number } {
    return { x: this.stompFoot().x, r: this.T.stompSquish * this.size };
  }

  /** Free to start a stomp (on the street, not busy, not driven by a mini-game). */
  get canStomp(): boolean {
    return !this.locked && !this.dead && this.action === 'none' && this.loco === 'ground' && this.body.blocked.down;
  }

  /** A quick victory pose (mini-game and level wins): her `winPose` (default victory), a line, a little bounce. */
  victoryPose(seconds = 1.6) {
    this.poseTime = seconds;
    const win = this.def.winPose ?? 'victory';
    this.startAction('pose', this.scene.anims.exists(`${this.def.anim}_${win}`) ? win : 'victory');
    this.squash(0.92, 1.12);
    this.say('win');
  }

  /** A lost mini-game: the `<anim>_facepalm` anim, if the character has one. Returns its length in seconds (0 = none). */
  defeatPose(): number {
    const anim = this.scene.anims.get(`${this.def.anim}_facepalm`);
    if (!anim || this.dead) return 0;
    const seconds = anim.frames.length / anim.frameRate;
    this.poseTime = seconds;
    this.startAction('pose', 'facepalm');
    return seconds;
  }

  /** Mini-game scripting (while locked): hold an animation for `seconds`. */
  scriptPose(anim: string, seconds: number) {
    this.poseTime = seconds;
    this.startAction('pose', anim);
  }

  /** A cutscene laugh: her laugh anim (`cutLaugh`, else `<anim>_laugh`), else bouncing on the spot; with a laugh line. */
  cutLaugh(seconds: number, quiet = false) {
    const anim = this.def.cutLaugh ?? 'laugh';
    if (this.scene.anims.exists(`${this.def.anim}_${anim}`)) this.scriptPose(anim, seconds);
    else {
      this.scriptPose('idle', seconds);
      const n = Math.max(1, Math.floor(seconds / 0.2));
      this.scene.time.addEvent({ delay: 200, repeat: n - 1, callback: () => this.squash(1.06, 0.92) });
    }
    if (!quiet) this.say('laugh');
  }

  /** World position of one of her hand / mouth points in the current pose. */
  point(kind: keyof CharacterDef['hands']): { x: number; y: number } {
    return this.world(this.def.hands[kind]);
  }

  /** A scripted mini-game leap is under way (no rooftops catch her). */
  private leaping = false;

  /** Mini-game slam: a scripted leap straight up (`height` px), a beat in the air, then down hard; `impact` on landing. */
  minigameSlam(height: number, rise: number, hang: number, drop: number, impact: () => void) {
    const b = this.body as Phaser.Physics.Arcade.Body;
    const y0 = this.y;
    // the body rides the tweens (physics off for the leap)
    b.setVelocity(0, 0);
    b.moves = false;
    this.leaping = true;
    this.scriptPose('jump', rise + hang + drop + 1);
    this.squash(0.85, 1.2);
    this.sfx?.play('jump', { x: this.x, rate: 0.8 });
    this.d.fx.dustWave(this.x, y0, 50, 18);
    this.scene.tweens.add({
      targets: this,
      y: y0 - height,
      duration: rise * 1000,
      ease: 'Quad.Out',
      onComplete: () => {
        this.playAnim('fall', true);
        this.scene.tweens.add({
          targets: this,
          y: y0,
          delay: hang * 1000,
          duration: drop * 1000,
          ease: 'Quad.In',
          onComplete: () => {
            b.moves = true;
            this.leaping = false;
            b.reset(this.x, y0);
            this.scriptPose('land', 0.5);
            this.d.fx.dustWave(this.x, y0, 90, 40);
            this.d.street.crater(this.x, 2, this.size);
            impact();
          },
        });
      },
    });
  }

  /** Turn to face world x. */
  faceToward(x: number) {
    this.facing = x < this.x ? -1 : 1;
  }

  /** Visual-only stomp for mini-games: anim, squash, sound, shake. Returns the foot position. */
  minigameStomp(power = 1): { x: number; y: number } {
    // a `<anim>_stomp_quick` anim, if defined, starts with the foot already coming down (in time with the key)
    this.startAction('stomp', this.scene.anims.exists(`${this.def.anim}_stomp_quick`) ? 'stomp_quick' : 'stomp');
    this.actionFired = true; // the mini-game resolves the hit itself
    this.squash(1.2, 0.85);
    this.d.cam.shake(0.15 + 0.2 * power);
    this.sfx?.play('stomp', { x: this.x, vol: 0.5 + 0.5 * power });
    return this.stompFoot();
  }

  /** F: the foot comes down. Squishes what's under it, flings everyone near, rattles the street. */
  private stompImpact() {
    const f = this.stompFoot();
    const k = this.size;
    const squishR = this.T.stompSquish * k;
    const flingR = this.T.stompFling * k;
    this.squash(1.3, 0.78);
    this.sfx?.play('stomp', { x: f.x });
    this.d.cam.shake(0.6);
    this.d.hitStop.trigger(3);
    this.d.popups.word('stomp', f.x, f.y - 22 * k);
    this.d.fx.dustWave(f.x, f.y, flingR * 1.4, 34);
    this.d.events.emitT('quake', f.x, f.y, 260);
    this.d.events.emitT('stomp', f.x, f.y, squishR);
    let crushed = 0;
    for (const c of this.d.crowd.inRect(f.x - flingR, f.y - 40, flingR * 2, 42, false)) {
      const dx = c.x - f.x;
      if (Math.abs(dx) <= squishR) this.d.crowd.squish(c), crushed++;
      else {
        // flung away by the shock: the further, the gentler (they still land hard)
        const fall = 1 - Math.abs(dx) / flingR;
        this.d.crowd.throw(c, Math.sign(dx) * (90 + 170 * fall), -(120 + 160 * fall));
      }
    }
    if (crushed) this.d.events.emitT('comicCue', 'crush');
    for (const v of this.d.traffic.inRect(f.x - flingR, f.y - 30, flingR * 2, 32, ['drive', 'wreck'])) {
      if (Math.abs(v.x - f.x) <= squishR + v.width / 2) this.d.traffic.stomp(v, f.x - squishR, f.x + squishR);
      else if (!v.isBus) this.d.traffic.punch(v, Math.sign(v.x - f.x) || 1, v.x);
    }
    // the lowest storeys of the building next to her foot cave in...
    const reach = squishR * StompTuning.widthMul;
    // (street props within the shock go over, barricades in front of her take a hit, and a set piece she's at too)
    const propR = Math.max(reach, flingR);
    this.d.props.hitRange(f.x - propR, f.x + propR, f.x);
    this.d.destruction.hitRect(f.x - reach, GROUND_Y - StompTuning.height * k, reach * 2, StompTuning.height * k, StompTuning.damage * this.def.tuning.stompMul, 0);
    // ...and a flimsy suburb house doesn't survive many of these
    for (const bld of this.d.destruction.buildings) {
      if (!isHouse(bld.style) || bld.doomed || !bld.floors.length || bld.right < f.x - reach || bld.x > f.x + reach) continue;
      if (++bld.stomps >= StompTuning.houseStomps) {
        bld.doomed = true;
        this.d.destruction.levelBuilding(bld, 90);
        this.d.popups.word('collapse', bld.x + bld.width / 2, GROUND_Y - 40);
      } else this.d.cam.shake(0.3);
    }
  }

  /** Growth 5+: buildings crack as she shoulders past; 8+: they come down. */
  private growthTrample(dt: number) {
    if (this.growth < this.T.growDamageLevel) return;
    const b = this.body;
    const moving = Math.abs(b.velocity.x) > 1 || Math.abs(b.velocity.y) > 1;
    if (!moving) return;
    this.passTimer -= dt;
    if (this.passTimer > 0) return;
    this.passTimer = 0.12;
    if (this.growth >= this.T.growLevelLevel) {
      for (const bld of this.d.destruction.buildings) {
        if (bld.floors.length && !bld.doomed && bld.right > b.x && bld.x < b.right) {
          bld.doomed = true;
          this.d.destruction.levelBuilding(bld, 90);
        }
      }
      return;
    }
    const hits = this.d.destruction.hitRect(b.x, b.y, b.width, b.height, this.growth - 3, this.facing);
    if (hits > 0) this.d.cam.shake(0.05);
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
    const h = this.world(this.fistPoint());
    this.drinkCount = this.d.traffic.wringBus(v, h.x, h.y);
    // the jet runs from the squeezed top of the bus down its length into her mouth
    const fist = () =>
      this.holding ? { x: this.holding.x + this.facing * 6, y: this.holding.y - 17 } : { x: h.x, y: h.y - 10 };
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
        this.d.popups.word('glug', m.x - this.facing * 14, m.y - 6);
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
      this.d.popups.comment(`${n} SLURPED!`, this.x, this.body.y - 22);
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
    this.flopGleam = false;
    this.flopY = this.y;
    this.superLock = this.T.superLockTime;
    const sl = this.def.lines.super;
    this.sayText(sl[(Math.random() * sl.length) | 0], 1600);
    this.startAction('super', this.def.superAttack.anim);
    this.squash(0.85, 1.2);
    // cinematic camera: dutch angle + lens fringing for the whole attack
    this.d.cam.mood(this.facing * -this.T.superTilt, 1, this.T.superMoodTime);
    News.breaking(this.scene.registry, 'super');
    this.d.cam.shake(0.3);
    this.sfx?.play('power', { x: this.x });
    if (this.def.superAttack.kind === 'dash') {
      this.sfx?.play('woosh', { x: this.x, rate: 0.7 });
      this.dash = { dir: this.facing, left: this.T.dashDistance, hit: new Set() };
      this.d.hitStop.trigger(3);
    }
    if (this.def.superAttack.kind === 'spin') {
      // the twister: `spinTurns` turns of her spin anim, at its own (slower) pace
      this.sfx?.play('woosh', { x: this.x, rate: 0.5 });
      const turn = (this.scene.anims.get(`${this.def.anim}_${this.def.superAttack.anim}`)?.duration ?? 1280) / 1000;
      this.dash = { dir: this.facing, left: this.T.spinTurns * turn * this.T.spinSpeed, hit: new Set(), spin: true };
      this.d.hitStop.trigger(3);
    }
    if (this.def.superAttack.kind === 'blast') this.blastTimer = 0;
    if (this.def.superAttack.kind === 'stomp') {
      // the body slam: a huge leap first
      this.body.setVelocityY(this.T.jumpVelocity * 1.35);
      this.sfx?.play('jump', { x: this.x, rate: 0.7 });
      this.d.fx.dustWave(this.x, this.y, 60, 20);
    }
    if (this.def.superAttack.kind === 'inhale') {
      this.inhale = { flying: new Map(), count: 0, gust: 0, peel: 0, emptied: false, chewing: false, bite: 0, bites: 0, swallowed: false };
      this.sfx?.play('inhale', { x: this.x });
      // the whole breath gets the cinematic camera
      this.d.cam.mood(this.facing * -this.T.superTilt, 1, this.T.inhaleTime + this.T.inhaleChew + 1.2);
    }
  }

  /**
   * Ruòqiáng's deep breath: everybody on screen (and some out of the windows) is pulled
   * into her mouth, the wind tears up the facades and flings the traffic; then one gulp.
   */
  private updateInhale(t: number, dt: number) {
    const st = this.inhale;
    if (!st) return;
    const T = this.T;
    const mouth = this.world(this.def.hands.mouth);
    const view = this.scene.cameras.main.worldView;
    if (t < T.inhaleTime) {
      const k = Math.min(1, t / T.inhaleRamp);
      // chest swells, she leans into it
      const swell = 1 + 0.12 * k + Math.sin(t * 30) * 0.015 * k;
      this.squash(1 / Math.sqrt(swell), swell);
      this.d.cam.shake(0.08 + 0.22 * k);
      this.d.fx.wind(mouth.x, mouth.y, { x: view.x, y: view.y, w: view.width, h: view.height }, Math.round(3 + 9 * k), 330);
      if (Math.random() < dt * 1.2) this.d.popups.word('woosh', view.x + Math.random() * view.width, view.y + 30 + Math.random() * (view.height - 60));

      // people: caught at random, faster as the pull builds; everyone left goes near the end
      const sweep = t > T.inhaleTime - 0.7;
      for (const c of this.d.crowd.inRect(view.x - 8, view.y - 40, view.width + 16, view.height + 60, true)) {
        if (c.mode === 'held' || st.flying.has(c)) continue;
        if (sweep || Math.random() < dt * T.inhaleRate * k) this.suckIn(c, mouth);
      }
      // gusts: windows burst, walls peel, a few people come out with them
      st.gust -= dt;
      if (k > 0.3 && st.gust <= 0) {
        st.gust = T.inhaleGust;
        this.gust(mouth, view);
        this.gust(mouth, view);
      }
      // the wind strips the facades off the buildings around her: the rooms show, the people inside come out
      st.peel -= dt;
      if (k >= 0.5 && st.peel <= 0) {
        st.peel = T.inhalePeel;
        this.peelPatch(mouth, view);
      }
      // the last big pull: everyone still inside the buildings on screen comes out
      if (sweep && !st.emptied) {
        st.emptied = true;
        this.emptyBuildings(mouth, view);
      }
      // cars and buses go flying
      for (const v of this.d.traffic.inRect(view.x - 10, view.y, view.width + 20, view.height + 40, ['drive', 'wreck'])) {
        if (Math.random() > dt * 1.4 * k) continue;
        const dir = Math.sign(this.x - v.x) || 1;
        this.d.traffic.throw(v, dir * (160 + Math.random() * 120), -(160 + Math.random() * 140));
      }
      return;
    }
    // mouth full: chew it all over (crunch, munch, the odd bone)...
    if (!st.chewing) {
      st.chewing = true;
      this.collectInhaled();
      if (this.scene.anims.exists(`${this.def.anim}_chew`)) this.playAnim('chew', true);
    }
    if (t < T.inhaleTime + T.inhaleChew) {
      st.bite -= this.lastDt;
      if (st.bite <= 0) this.chewBite(mouth);
      return;
    }
    // ...then one enormous swallow
    if (!st.swallowed) {
      st.swallowed = true;
      this.playAnim('idle', true);
      this.swallowInhaled(mouth);
    }
    if (t >= T.inhaleTime + T.inhaleChew + 0.8) {
      this.action = 'none';
      this.inhale = null;
    }
  }

  /** One person yanked off their feet (or out of a building) and into her mouth. */
  private suckIn(c: Civilian, mouth: { x: number; y: number }) {
    const st = this.inhale!;
    const inside = c.mode === 'inside';
    this.d.crowd.grab(c);
    c.setDepth(Depth.held);
    if (inside) this.d.fx.glass(c.x, c.y - 4, 6);
    const d = Math.hypot(mouth.x - c.x, mouth.y - c.y);
    const tw = this.scene.tweens.add({
      targets: c,
      x: mouth.x,
      y: mouth.y + 4,
      angle: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 360),
      scale: 0.6,
      duration: Math.max(180, (d / this.T.inhaleSpeed) * 1000),
      ease: 'Quad.In',
      onComplete: () => this.gulpOne(c),
    });
    st.flying.set(c, tw);
  }

  private gulpOne(c: Civilian) {
    const st = this.inhale;
    if (!st || !st.flying.has(c)) return;
    st.flying.delete(c);
    st.count++;
    this.d.crowd.kill(c);
    if (Math.random() < 0.25) this.sfx?.play('scream', { x: this.x, rate: 1.3 });
  }

  /** A gust rips a window (or a bit of wall) out of a building on screen. */
  private gust(mouth: { x: number; y: number }, view: Phaser.Geom.Rectangle) {
    const st = this.inhale!;
    const blds = this.d.destruction.buildings.filter((b) => b.floors.length && b.right > view.x && b.x < view.right);
    if (!blds.length) return;
    const b = blds[(Math.random() * blds.length) | 0];
    const x = Phaser.Math.Between(Math.max(b.x, view.x) + 2, Math.min(b.right, view.right) - 2);
    const y = Phaser.Math.Between(Math.max(b.topY(), view.y) + 2, GROUND_Y - 4);
    const hit = this.d.destruction.tileAt(x, y);
    if (!hit) return;
    const dir = Math.sign(this.x - x) || 1;
    const glass = hit.tile.type === 'window' || hit.tile.type === 'windowLit';
    this.d.destruction.damageTile(hit, glass ? 99 : 2, dir);
    // the bits fly to her too
    for (let i = 0; i < 4; i++) this.d.fx.suck(hit.cx, hit.cy, mouth.x, mouth.y, Math.random() < 0.5 ? 'px2' : 'chunk3', undefined, this.T.inhaleSpeed * 1.3, true);
    if (glass && Math.random() < 0.6) {
      const n = 1 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        this.d.fx.suck(hit.cx + Phaser.Math.Between(-3, 3), hit.cy, mouth.x, mouth.y, `tiny${(Math.random() * 5) | 0}` as 'tiny0', undefined, this.T.inhaleSpeed * (0.9 + Math.random() * 0.3), true);
      }
      st.count += n;
      if (Math.random() < 0.3) this.d.popups.word('scream', hit.cx, hit.cy - 8);
    }
  }

  /** People pulled out of a building straight into her mouth (tiny particles; they count for the gulp). */
  private suckOccupants(b: Building, n: number, x: number, y: number, mouth: { x: number; y: number }, spread = 0) {
    n = Math.min(n, b.occupants);
    if (n <= 0) return;
    b.occupants -= n;
    this.inhale!.count += n;
    const shown = Math.min(n, 24);
    for (let i = 0; i < shown; i++) {
      const go = () => {
        const px = spread ? b.x + 4 + Math.random() * (b.width - 8) : x + Phaser.Math.Between(-3, 3);
        const py = spread ? Math.max(b.topY(), y) + Math.random() * (GROUND_Y - Math.max(b.topY(), y) - 4) : y;
        this.d.fx.suck(px, py, mouth.x, mouth.y, `tiny${(Math.random() * 5) | 0}` as 'tiny0', undefined, this.T.inhaleSpeed * (0.9 + Math.random() * 0.3), true);
      };
      if (spread) this.scene.time.delayedCall(Math.random() * 500, go);
      else go();
    }
    if (Math.random() < 0.4) this.d.popups.word('scream', x, y - 8);
  }

  /** The wind tears a patch of facade off a building on screen (nearest most often), column by column. */
  private peelPatch(mouth: { x: number; y: number }, view: Phaser.Geom.Rectangle) {
    const blds = this.d.destruction.buildings
      .filter((b) => b.floors.length && !b.doomed && b.right > view.x && b.x < view.right)
      .sort((a, b) => Math.abs(a.x + a.width / 2 - this.x) - Math.abs(b.x + b.width / 2 - this.x));
    const b = blds[Math.random() < 0.6 ? 0 : (Math.random() * blds.length) | 0];
    if (!b) return;
    const colors = STYLE_DEBRIS[b.style];
    const dir = Math.sign(this.x - (b.x + b.width / 2)) || 1;
    // a ragged patch: a few columns, a few tile rows, anywhere up the face
    const cols = Math.min(b.cols, 2 + ((Math.random() * 3) | 0));
    const c0 = (Math.random() * (b.cols - cols + 1)) | 0;
    const top = Math.max(b.topY(), view.y);
    const rows = 2 + ((Math.random() * 4) | 0);
    const y0 = top + Math.random() * Math.max(1, GROUND_Y - top - rows * TILE);
    let peeled = 0;
    for (let ci = 0; ci < cols; ci++) {
      // the edge nearest her goes first
      const c = dir > 0 ? c0 + cols - 1 - ci : c0 + ci;
      this.scene.time.delayedCall(ci * 40, () => {
        for (let r = 0; r < rows; r++) {
          const x = b.x + c * TILE + TILE / 2;
          const y = y0 + r * TILE + TILE / 2;
          const hit = this.d.destruction.tileAt(x, y);
          if (!hit || hit.building !== b) continue;
          if (Math.random() < this.T.inhaleBreak) {
            this.d.destruction.damageTile(hit, 99, dir);
            continue;
          }
          if (!b.peel(hit.tile)) continue;
          peeled++;
          this.d.events.emitT('score', Score.tileDamaged, hit.cx, hit.cy);
          for (let i = 0; i < 2; i++) {
            this.d.fx.suck(hit.cx + Phaser.Math.Between(-3, 3), hit.cy + Phaser.Math.Between(-3, 3), mouth.x, mouth.y, Math.random() < 0.5 ? 'chunk3' : 'chunk4', colors[(Math.random() * colors.length) | 0], this.T.inhaleSpeed * (1 + Math.random() * 0.5), true);
          }
          if (hit.tile.type === 'window' || hit.tile.type === 'windowLit') this.d.fx.glass(hit.cx, hit.cy, 4, dir);
        }
        if (ci === cols - 1 && peeled && Math.random() < 0.7) this.suckOccupants(b, 1 + ((Math.random() * 2) | 0), b.x + c * TILE + 4, y0 + (rows * TILE) / 2, mouth);
      });
    }
    if (Math.random() < 0.15) this.d.popups.word('crunch', b.x + c0 * TILE + 8, y0 - 4);
  }

  /** Every building on screen gives up the people still inside. */
  private emptyBuildings(mouth: { x: number; y: number }, view: Phaser.Geom.Rectangle) {
    for (const b of this.d.destruction.buildings) {
      if (!b.floors.length || b.right < view.x || b.x > view.right) continue;
      this.suckOccupants(b, b.occupants, b.x + b.width / 2, Math.max(b.topY(), view.y), mouth, 1);
    }
  }

  /** GULP. Everyone she breathed in, all at once: HP, kills, score. */
  /** The breath ends: stragglers still in the air are close enough, in they go. */
  private collectInhaled() {
    const st = this.inhale!;
    for (const [c, tw] of st.flying) {
      tw.stop();
      st.flying.delete(c);
      st.count++;
      this.d.crowd.kill(c);
    }
  }

  /** One chomp of the big mouthful: the jaw works (squash pulses), wet crunches, a dribble. */
  private chewBite(_mouth: { x: number; y: number }) {
    const st = this.inhale!;
    st.bite = 0.2 + Math.random() * 0.06;
    st.bites++;
    this.munch(st.bites, st.count > 0);
  }

  /**
   * One fake chew (no frames needed): bite `k` of a mouthful bulges the cheeks (odd) or drops
   * the jaw (even), with a wet crunch, a dribble of blood, the odd word and the odd spat bone.
   */
  munch(k: number, bones = true) {
    const mouth = this.world(this.def.hands.mouth);
    const open = k % 2 === 1;
    this.squash(open ? 1.07 : 0.97, open ? 0.95 : 1.04);
    this.sfx?.play('chew', { x: this.x, rate: 0.85 + Math.random() * 0.3 });
    this.d.cam.shake(0.08);
    if (open) this.d.fx.blood(mouth.x + this.facing * 2, mouth.y + 2, 3 + ((Math.random() * 4) | 0), 50, this.facing * 0.3, 0.3);
    if (k % 3 === 0) this.d.popups.word(Math.random() < 0.5 ? 'crunch' : 'eat', mouth.x - this.facing * 16, mouth.y - 10 - Math.random() * 8);
    if (k % 4 === 0 && bones) this.d.fx.spitBones(mouth.x, mouth.y, this.facing);
  }

  /** Scripted munching: her chewing anim if she has one, else a still face (the squash does the work). */
  get chewAnim(): string {
    return this.scene.anims.exists(`${this.def.anim}_chew`) ? 'chew' : 'idle';
  }

  private swallowInhaled(mouth: { x: number; y: number }) {
    const st = this.inhale!;
    this.collectInhaled();
    const n = st.count;
    this.sfx?.play('swallow', { x: this.x });
    this.squash(1.35, 0.75);
    this.d.hitStop.trigger(6);
    this.d.cam.shake(0.7);
    this.d.cam.lensHit(0.8);
    this.d.popups.soundWord('GULP!', mouth.x, mouth.y - 18);
    if (n > 0) {
      const hp = this.T.eatHeal * n;
      this.heal(hp);
      this.d.events.emitT('kill', n, true);
      this.d.events.emitT('score', Score.eat * n, mouth.x, mouth.y - 30);
      this.d.popups.comment(`${n} SWALLOWED!`, this.x, this.body.y - 30);
      this.d.popups.text(`+${hp} HP`, this.x, this.body.y - 10, P.monsterLight);
      this.d.fx.spitBones(mouth.x, mouth.y, this.facing);
      this.say('eat');
    } else {
      this.d.popups.text('...JUST AIR?', this.x, this.body.y - 20, P.silver);
    }
  }

  /** Maxine's stampede: a screen-length sprint that flattens every building she runs through. */
  private updateDash(dt: number) {
    const dash = this.dash!;
    if (dash.spin) return this.updateSpin(dt);
    const b = this.body;
    b.setVelocityX(dash.dir * this.T.dashSpeed);
    dash.left -= this.T.dashSpeed * dt;
    this.sprinting = true;
    const x0 = b.x - 4;
    const x1 = b.right + 4;
    for (const bld of this.d.destruction.buildings) {
      if (bld.floors.length && !bld.doomed && !dash.hit.has(bld) && bld.right > x0 && bld.x < x1) {
        dash.hit.add(bld);
        this.d.destruction.superHit(bld, 70, dash.dir);
        this.d.popups.word('punch', bld.x + bld.width / 2, GROUND_Y - 50);
      }
    }
    for (const c of this.d.crowd.inRect(x0, b.y, x1 - x0, b.height + 2, true)) this.d.crowd.splat(c, dash.dir, 260);
    for (const v of this.d.traffic.inRect(x0, b.y, x1 - x0, b.height + 2, ['drive', 'wreck'])) {
      if (v.isBus) this.d.traffic.stomp(v);
      else this.d.traffic.punch(v, dash.dir, v.x);
    }
    this.d.props.hitRange(x0, x1, this.x);
    if (Math.random() < 0.5) this.d.fx.dust(this.x - dash.dir * 10, this.y, 3, 6, 12);
    this.d.cam.shake(0.25);
    const blocked = (dash.dir < 0 && b.blocked.left) || (dash.dir > 0 && b.blocked.right);
    if (dash.left <= 0 || blocked) {
      this.dash = null;
      this.action = 'none';
      b.setVelocityX(0);
      this.squash(1.2, 0.85);
      this.d.cam.shake(0.6);
      this.d.fx.dustWave(this.x, this.y, 60, 30);
    }
  }

  /** Monika's twister: she spins forward; buildings she touches are blown apart and flung, people and cars whirled off. */
  private updateSpin(dt: number) {
    const dash = this.dash!;
    const b = this.body;
    const T = this.T;
    b.setVelocityX(dash.dir * T.spinSpeed);
    dash.left -= T.spinSpeed * dt;
    const cx = b.center.x;
    const x0 = cx - T.spinReach;
    const x1 = cx + T.spinReach;
    for (const bld of this.d.destruction.buildings) {
      if (bld.floors.length && !bld.doomed && !dash.hit.has(bld) && bld.right > x0 && bld.x < x1) {
        dash.hit.add(bld);
        this.d.destruction.blowAway(bld, dash.dir);
        this.d.popups.word('punch', bld.x + bld.width / 2, GROUND_Y - 50);
      }
    }
    // whirled up and off: away from her middle, mostly the way she's going
    const away = (x: number) => (x < cx - 4 ? -1 : x > cx + 4 ? 1 : dash.dir);
    for (const c of this.d.crowd.inRect(x0, b.y - 20, x1 - x0, b.height + 22, true)) this.d.crowd.splat(c, away(c.x), 320);
    for (const v of this.d.traffic.inRect(x0, b.y, x1 - x0, b.height + 2, ['drive', 'wreck'])) {
      if (v.isBus) this.d.traffic.stomp(v);
      else this.d.traffic.fling(v, away(v.x) * T.spinFling * (0.7 + Math.random() * 0.6), -T.spinLift * (0.7 + Math.random() * 0.6));
    }
    this.d.props.hitRange(x0, x1, cx);
    dash.t = (dash.t ?? 0) + dt;
    this.d.fx.swirl(cx, b.y, b.height, T.spinReach, T.spinSwirl, dash.t);
    if (Math.random() < 0.4) this.d.fx.dust(cx + (Math.random() - 0.5) * 30, this.y, 2, 10, 14);
    this.d.cam.shake(0.2);
    const blocked = (dash.dir < 0 && b.blocked.left) || (dash.dir > 0 && b.blocked.right);
    if (dash.left <= 0 || blocked) {
      this.dash = null;
      this.action = 'none';
      b.setVelocityX(0);
      this.squash(1.2, 0.85);
      this.d.cam.shake(0.5);
      this.d.fx.dustWave(this.x, this.y, 60, 30);
    }
  }

  /** Jasiri's power surge: laugh while swelling up, then a shock wave levels the screen. */
  /** Kabira's belly flop: frames by hand from `superAttack.seq`; the impact on frame `impact`, then up again. */
  private updateFlop(t: number) {
    const sa = this.def.superAttack;
    const F = FlopTuning;
    // seconds per frame; the peak frame is held at the top of the hop
    const dur = (sa.seq ?? []).map(([, ms], k) => ms / 1000 + (k === sa.peak ? F.peakHold : 0));
    const startOf = (k: number) => dur.slice(0, k).reduce((s, d) => s + d, 0);
    let i = 0;
    while (i < dur.length - 1 && t >= startOf(i + 1)) i++;
    // the lift is the origin's: hold the body where it stood, or gravity pulls her down mid-air (a bounce)
    this.body.setAllowGravity(false).setVelocity(0, 0);
    this.y = this.flopY;
    const [sheet, name] = sa.seq?.[i]?.[0].split(':') ?? [];
    if (sheet) {
      this.anims.stop();
      this.setTexture(sheet, Assets.frame(sheet, name));
    }
    // higher than the art's own hop: eased up to the top, frozen there, then down hard
    const rise = startOf(sa.rise ?? 0);
    const top = startOf(sa.peak ?? 0);
    const hold = top + dur[sa.peak ?? 0];
    const impactAt = startOf(sa.impact ?? 0);
    let lift = 0;
    if (t >= rise && t < top) lift = 1 - (1 - (t - rise) / (top - rise)) ** 2;
    else if (t >= top && t < hold) lift = 1;
    else if (t >= hold && t < impactAt) lift = 1 - ((t - hold) / (impactAt - hold)) ** 2;
    this.setOrigin(this.def.centerX / this.def.frameWidth, (this.def.feetY + lift * F.lift) / this.def.frameHeight);
    // the glint at the top: a flash of white on her and a twinkle of light
    if (t >= top && !this.flopGleam) {
      this.flopGleam = true;
      this.setTint(P.white).setTintMode(Phaser.TintModes.FILL);
      this.scene.time.delayedCall(60, () => this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
      const head = this.y - (this.def.feetY - 40 + lift * F.lift) * this.size;
      this.d.fx.gleam(this.x + this.facing * 14 * this.size, head);
      // a close-up at a Dutch angle while she hangs there
      const mid = this.y - (this.def.feetY - 60 + lift * F.lift) * this.size;
      this.d.cam.focus({ x: Math.round(this.x), y: Math.round(mid), zoom: F.camZoom, tilt: F.camTilt * this.facing, lens: F.camLens });
      this.flopCam = true;
    }
    // down she comes: back to the street view
    if (this.flopCam && t >= hold) (this.flopCam = false), this.d.cam.focus(null);
    if (!this.actionFired && t >= impactAt) {
      this.actionFired = true;
      this.unleashFlop();
    }
    if (t >= startOf(dur.length)) {
      this.action = 'none';
      this.flopGleam = false;
      this.body.setAllowGravity(true);
      this.setOrigin(this.def.centerX / this.def.frameWidth, this.def.feetY / this.def.frameHeight);
      this.playAnim('idle', true);
    }
  }

  /**
   * The belly flop lands: a nuclear-white flash, every window on screen bursts at once, a huge crater, and a
   * shockwave rolls out both ways, vaporising people, flinging cars and levelling each building as it passes.
   */
  private unleashFlop() {
    const F = FlopTuning;
    const view = this.scene.cameras.main.worldView;
    const cx = this.x;
    const y = GROUND_Y;
    const left = view.x - 20;
    const right = view.right + 20;
    this.squash(1.5, 0.6);
    this.d.cam.shake(1);
    this.d.cam.wobble(0.08);
    this.d.cam.lensHit(1);
    this.d.hitStop.trigger(F.hitStop);
    this.sfx?.play('boom', { x: cx, rate: 0.6 });
    this.sfx?.play('boom', { x: cx, rate: 0.9 });
    this.d.fx.nukeFlash(cx, y - 20, F.flashMs);
    this.d.fx.impactCloud(cx, y);
    this.d.street.crater(cx, 2, F.crater);
    this.d.street.mark('crack1', cx - 60, 1.5);
    this.d.street.mark('crack0', cx + 60, 1.5);
    this.d.popups.word('flop', cx, this.y - 40);
    this.d.events.emitT('quake', cx, y, 700);
    const reach = Math.max(cx - left, right - cx);
    this.d.fx.groundWave(cx, -1, F.waveSpeed, reach);
    this.d.fx.groundWave(cx, 1, F.waveSpeed, reach);
    const delay = (x: number) => (Math.abs(x - cx) / F.waveSpeed) * 1000;
    for (const bld of this.d.destruction.buildings) {
      if (!bld.floors.length || bld.doomed || bld.right < left || bld.x > right) continue;
      // the windows go at once...
      this.d.destruction.shatter(bld, cx, F.facade);
      if (!bld.minigame || bld.minigame.spent) bld.doomed = true;
      // ...the rest when the wave gets there
      const near = Phaser.Math.Clamp(cx, bld.x, bld.right);
      this.scene.time.delayedCall(delay(near), () => this.d.destruction.superHit(bld, 50, Math.sign(near - cx)));
    }
    for (const c of this.d.crowd.inRect(left, -200, right - left, 600, true)) {
      this.scene.time.delayedCall(delay(c.x), () => c.mode !== 'dead' && this.d.crowd.splat(c, Math.sign(c.x - cx) || 1, F.splat));
    }
    for (const v of this.d.traffic.inRect(left, -200, right - left, 600, ['drive', 'wreck', 'flat'])) {
      this.scene.time.delayedCall(delay(v.x), () => {
        if (v.mode !== 'drive' && v.mode !== 'wreck') return;
        if (v.isBus) this.d.traffic.stomp(v);
        else if (v.armored) this.d.traffic.flatten(v);
        else this.d.traffic.punch(v, Math.sign(v.x - cx) || 1, v.x);
      });
    }
    this.d.props.hitRange(left, right, cx, (x) => delay(x));
  }

  private updateBlastWindup(t: number) {
    const w = this.T.blastWindup;
    if (t < w) {
      // swelling with power
      const k = t / w;
      // throbbing bigger and bigger, up to blastGrow, with a jitter of raw power on top
      const beat = 0.5 + 0.5 * Math.sin(t * this.T.blastPulse * Math.PI * 2 - Math.PI / 2);
      const pulse = 1 + this.T.blastGrow * k * (0.55 + 0.45 * beat) + Math.sin(t * 40) * 0.01 * k;
      this.squash(pulse, pulse);
      this.d.cam.shake(0.1 + k * 0.25);
      return;
    }
    if (this.blastTimer >= 0) {
      this.blastTimer = -1;
      this.unleashBlast();
    }
    if (t >= w + 0.5) this.action = 'none';
  }

  private unleashBlast() {
    const cam = this.scene.cameras.main;
    const cx = this.x;
    const cy = this.y - (this.def.body.h * this.size) / 2;
    const speed = this.T.blastSpeed;
    const reach = Math.max(cx - cam.worldView.x, cam.worldView.right - cx) + 40;
    this.squash(1.4, 0.7);
    this.d.cam.shake(1);
    this.d.hitStop.trigger(6);
    this.d.fx.shockRing(cx, cy, speed, reach);
    this.d.events.emitT('quake', cx, cy, 600);
    const delay = (x: number, y: number) => (Math.hypot(x - cx, y - cy) / speed) * 1000;
    const left = cam.worldView.x - 20;
    const right = cam.worldView.right + 20;
    for (const bld of this.d.destruction.buildings) {
      if (!bld.floors.length || bld.doomed || bld.right < left || bld.x > right) continue;
      if (!bld.minigame || bld.minigame.spent) bld.doomed = true;
      const near = Phaser.Math.Clamp(cx, bld.x, bld.right);
      this.scene.time.delayedCall(delay(near, GROUND_Y - 20), () => this.d.destruction.superHit(bld, 60, Math.sign(near - cx)));
    }
    for (const c of this.d.crowd.inRect(left, -200, right - left, 600, true)) {
      this.scene.time.delayedCall(delay(c.x, c.y), () => c.mode !== 'dead' && this.d.crowd.splat(c, Math.sign(c.x - cx) || 1, 260));
    }
    for (const v of this.d.traffic.inRect(left, -200, right - left, 600, ['drive', 'wreck', 'flat'])) {
      this.scene.time.delayedCall(delay(v.x, v.y), () => {
        if (v.isBus) this.d.traffic.stomp(v);
        else if (v.mode === 'drive' || v.mode === 'wreck') this.d.traffic.punch(v, Math.sign(v.x - cx) || 1, v.x);
      });
    }
    this.d.props.hitRange(left, right, cx, (x) => delay(x, GROUND_Y - 10));
  }

  /** Dev cheat: a shock ring that splats every person, wrecks every car and blows up every building on screen. */
  cheatNuke() {
    const cam = this.scene.cameras.main;
    const cx = this.x;
    const cy = this.y - (this.def.body.h * this.size) / 2;
    const left = cam.worldView.x - 20;
    const right = cam.worldView.right + 20;
    const speed = this.T.blastSpeed;
    this.d.cam.shake(0.8);
    this.d.fx.shockRing(cx, cy, speed, Math.max(cx - left, right - cx) + 40);
    const delay = (x: number, y: number) => (Math.hypot(x - cx, y - cy) / speed) * 1000;
    for (const c of this.d.crowd.inRect(left, -400, right - left, 800, true)) {
      this.scene.time.delayedCall(delay(c.x, c.y), () => c.mode !== 'dead' && this.d.crowd.splat(c, Math.sign(c.x - cx) || 1, 260));
    }
    for (const v of this.d.traffic.inRect(left, -400, right - left, 800, ['drive', 'wreck', 'flat'])) {
      this.scene.time.delayedCall(delay(v.x, v.y), () => {
        if (v.isBus) this.d.traffic.stomp(v);
        else if (v.mode === 'drive' || v.mode === 'wreck') this.d.traffic.punch(v, Math.sign(v.x - cx) || 1, v.x);
      });
    }
    this.d.props.hitRange(left, right, cx, (x) => delay(x, GROUND_Y - 10));
    // and every building in view blows up as the ring reaches it (mini-game buildings are only battered)
    for (const b of this.d.destruction.buildings) {
      if (!b.floors.length || b.doomed || b.right < left || b.x > right) continue;
      const bx = b.x + b.width / 2;
      this.scene.time.delayedCall(delay(bx, GROUND_Y - 20), () => {
        if (b.doomed || !b.floors.length) return;
        this.d.fx.explosion(bx, b.floors[b.floors.length - 1].y, 1.5);
        this.d.destruction.blowAway(b, Math.sign(bx - cx) || 1);
      });
    }
  }

  /** Level the nearest building in front (or around) and squish everything close. */
  private unleashSuper() {
    const sa = this.def.superAttack;
    const reach = sa.reach * this.size;
    const ahead = (bx: number, br: number) => (this.facing > 0 ? bx - this.x : this.x - br);
    const target = this.d.destruction.buildings
      .filter((b) => b.floors.length && ahead(b.x, b.right) < reach && ahead(b.x, b.right) > -b.width)
      .sort((a, c) => Math.abs(a.x + a.width / 2 - this.x) - Math.abs(c.x + c.width / 2 - this.x))[0];
    this.squash(1.45, 0.65);
    this.d.cam.shake(1);
    this.d.cam.lensHit(0.8);
    this.d.hitStop.trigger(5);
    this.sfx?.play('boom', { x: this.x });
    this.d.fx.dustWave(this.x, this.y, 160, 70);
    this.d.fx.shockRing(this.x, this.y - 6, 380, reach * 1.6);
    this.d.popups.word('stomp', this.x, this.y - 30);
    this.d.events.emitT('quake', this.x, this.y, 400);
    const r = reach;
    for (const c of this.d.crowd.inRect(this.x - r, this.y - 16, r * 2, 18, false)) this.d.crowd.squish(c);
    for (const v of this.d.traffic.inRect(this.x - r, this.y - 20, r * 2, 22, ['drive', 'wreck'])) this.d.traffic.stomp(v);
    if (target) this.d.destruction.superHit(target);
    else this.d.popups.text('...NOTHING TO SMASH?', this.x, this.body.y - 20, P.silver);
  }

  private die() {
    this.dead = true;
    this.body.setAllowGravity(true);
    if (this.flopCam) (this.flopCam = false), this.d.cam.focus(null);
    this.setOrigin(this.def.centerX / this.def.frameWidth, this.def.feetY / this.def.frameHeight);
    this.hp = 0;
    const h = this.holding;
    this.holding = null;
    if (h instanceof Barrel) h.drop();
    else if (h instanceof Vehicle) this.d.traffic.throw(h, 0, -60);
    else if (h) this.d.crowd.throw(h, 0, -60);
    for (const c of this.bundle) this.d.crowd.throw(c, (Math.random() - 0.5) * 80, -60);
    this.bundle = [];
    this.body.setVelocity(0, 0);
    this.d.cam.shake(0.7);
    this.say('die');
    this.squash(1, 1);
    // a real death animation if the character has one; else keel over stiffly
    if (this.scene.anims.exists(`${this.def.anim}_death`)) {
      this.body.setEnable(false);
      this.playAnim('death', true);
      return;
    }
    this.playAnim('hurt');
    // keel over (origin is at the feet, so lift a little to lie on the street)
    this.body.setEnable(false);
    this.scene.tweens.add({ targets: this, angle: -90 * this.facing, y: this.y - this.def.deathLift, duration: 600, ease: 'Bounce.easeOut' });
  }
}
