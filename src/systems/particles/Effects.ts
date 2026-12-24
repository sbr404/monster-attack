import type * as Phaser from 'phaser';
import type { ParticleFrame } from '../../assets/art/particles';
import { civColors } from '../../assets/art/civilian';
import { SIREN_GLOW, makeSirenGlow } from '../../assets/art/police';
import { Depth, GROUND_Y } from '../../config/game';
import { Palette as P } from '../../config/palette';
import type { Sfx } from '../audio/Sfx';
import { Anim, GroundMode, type ParticleSystem } from './ParticleSystem';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(arr: readonly T[]): T => arr[(Math.random() * arr.length) | 0];

const BLOOD = [P.blood, P.blood, P.bloodLight, P.bloodDark];
/** Radioactive slush from the science lab's barrels. */
export const GOO = [P.monsterLight, P.monsterLight, P.monster, P.yellow];
/** Mint, vanilla, chocolate (and a little strawberry). */
const ICE_CREAM = [P.monsterLight, P.monsterLight, P.yellow, P.sand, P.skinDark, P.skinDark, P.pink];
const DUST = [P.silver, P.concrete, P.gray, P.sand];

/**
 * Named effect recipes built on the particle pools. Game code calls these
 * rather than emitting raw particles, so the feel can be tuned in one place.
 */
export class Effects {
  /** Set by the scene: recipes make their own noise. */
  sfx: Sfx | null = null;

  constructor(
    private scene: Phaser.Scene,
    /** Main front layer: debris, blood drops, sparks, dust. */
    readonly fx: ParticleSystem,
    /** Ground layer: splats, rubble at rest, flattened people. */
    readonly decals: ParticleSystem,
  ) {
    fx.splatTarget = decals;
  }

  /** Brick/concrete chunks flying out. `dir` biases horizontal direction (-1..1). */
  debris(x: number, y: number, colors: readonly number[], count: number, power = 120, dir = 0) {
    this.sfx?.play('crumble', { x, vol: Math.min(1, 0.3 + count * 0.05) });
    for (let i = 0; i < count; i++) {
      const frame: ParticleFrame = pick(['px1', 'px2', 'px2', 'chunk3', 'chunk4']);
      this.fx.emit({
        frame,
        x: x + rand(-3, 3),
        y: y + rand(-3, 3),
        vx: rand(-1, 1) * power * 0.7 + dir * power * 0.6,
        vy: rand(-1.1, 0.1) * power,
        gravity: 420,
        bounce: 0.35,
        tint: pick(colors),
        life: rand(2.5, 6),
        ground: GroundMode.Bounce,
        anim: frame === 'chunk3' || frame === 'chunk4' ? Anim.Tumble : Anim.None,
      });
    }
  }

  glass(x: number, y: number, count: number, dir = 0) {
    this.sfx?.play('glass', { x, vol: 0.7 });
    for (let i = 0; i < count; i++) {
      this.fx.emit({
        frame: pick(['px1', 'shard', 'shard']),
        x: x + rand(-3, 3),
        y: y + rand(-2, 2),
        vx: rand(-60, 60) + dir * 80,
        vy: rand(-110, 10),
        gravity: 380,
        bounce: 0.25,
        tint: pick([P.glassLight, P.glass, P.white]),
        life: rand(1, 2.5),
        ground: GroundMode.Bounce,
        anim: Anim.Tumble,
      });
    }
  }

  dust(x: number, y: number, count: number, spreadX = 6, rise = 20) {
    for (let i = 0; i < count; i++) {
      this.fx.emit({
        frame: 'dust3',
        x: x + rand(-spreadX, spreadX),
        y: y + rand(-3, 3),
        vx: rand(-25, 25),
        vy: rand(-rise, -rise * 0.2),
        drag: 1.8,
        gravity: -6,
        tint: pick(DUST),
        life: rand(0.6, 1.4),
        anim: Anim.DustGrow,
        alpha: 0.9,
      });
    }
  }

  /** One puff of a slow ambient smoke plume (the title screen's backdrop): grows, drifts with the wind, fades. Silent. */
  smokePuff(x: number, y: number, dark = true, wind = 6, rise = 10) {
    this.fx.emit({
      frame: 'dust3',
      x: x + rand(-2, 2),
      y: y + rand(-1, 1),
      vx: wind * rand(0.6, 1.4),
      vy: -rise * rand(0.7, 1.3),
      drag: 0.15,
      gravity: 0,
      tint: pick(dark ? [P.ink, P.slate, P.night] : DUST),
      life: rand(3, 5),
      alpha: dark ? 0.85 : 0.7,
      anim: Anim.DustGrow,
    });
  }

  /** A flickering ember floating up from a fire. Silent. */
  ember(x: number, y: number) {
    this.fx.emit({ frame: 'px1', x: x + rand(-3, 3), y, vx: rand(-6, 10), vy: -rand(10, 30), drag: 0.4, gravity: -4, tint: pick([P.yellow, P.orange, P.white]), life: rand(0.8, 1.8), anim: Anim.Flicker });
  }

  /** Low rolling dust wave, e.g. from a landing stomp or a collapsing floor. */
  dustWave(x: number, y: number, width: number, count: number) {
    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.fx.emit({
        frame: 'dust5',
        x: x + rand(-width / 2, width / 2),
        y: y + rand(-4, 2),
        vx: side * rand(30, 110),
        vy: rand(-30, -4),
        drag: 2.2,
        tint: pick(DUST),
        life: rand(0.8, 1.8),
        anim: Anim.DustGrow,
        alpha: 0.85,
      });
    }
  }

  sparks(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      this.fx.emit({
        frame: Math.random() < 0.3 ? 'spark' : 'px1',
        x,
        y,
        vx: rand(-140, 140),
        vy: rand(-140, 60),
        drag: 4,
        gravity: 200,
        tint: pick([P.yellow, P.white, P.orange]),
        life: rand(0.15, 0.4),
        anim: Anim.Flicker,
        fade: false,
      });
    }
  }

  /** A shell, a rocket or a tank going up: a fireball, sparks, scorched bits and a column of smoke. `power` ~1. */
  explosion(x: number, y: number, power = 1) {
    this.sfx?.play('boom', { x, vol: Math.min(1, 0.6 + power * 0.3), rate: 1.2 - power * 0.2 });
    const n = Math.round(16 * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(20, 70) * power;
      this.fx.emit({
        frame: pick(['dust5', 'dust7']),
        x: x + rand(-3, 3),
        y: y + rand(-3, 3),
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s * 0.8 - 20,
        drag: 4,
        gravity: -20,
        tint: pick([P.yellow, P.yellow, P.orange, P.white, P.bloodLight]),
        life: rand(0.15, 0.35),
        anim: Anim.DustGrow,
        alpha: 1,
      });
    }
    for (let i = 0; i < n / 2; i++) {
      this.fx.emit({
        frame: 'dust7',
        x: x + rand(-6, 6) * power,
        y: y + rand(-4, 2),
        vx: rand(-15, 15),
        vy: rand(-40, -12) * power,
        drag: 1.5,
        gravity: -8,
        tint: pick([P.steel, P.gray, P.slate]),
        life: rand(0.6, 1.2),
        anim: Anim.DustGrow,
        alpha: 0.8,
      });
    }
    this.sparks(x, y, Math.round(14 * power));
    this.debris(x, y, [P.ink, P.slate, P.orange, P.concreteDark], Math.round(8 * power), 160 * power);
  }

  /** A tank or APC going up: the blast plus a flash of light, a rolling fireball, flaming junk, embers and a smoke column. */
  fireball(x: number, y: number, power = 1) {
    this.explosion(x, y, power);
    // the flash: the soft glow texture, hot orange, swelling and gone
    const glow = this.scene.add
      .image(x, y - 10, makeSirenGlow(this.scene))
      .setTint(P.orange)
      .setBlendMode('ADD')
      .setDepth(Depth.particles - 2)
      .setScale((0.6 * power) / SIREN_GLOW.res);
    this.scene.tweens.add({ targets: glow, scale: (1.6 * power) / SIREN_GLOW.res, alpha: 0, duration: 520, ease: 'Quad.Out', onComplete: () => glow.destroy() });
    // the fire itself: hot soft blobs swelling and rolling upward, over the spray
    const blobs = Math.round(9 * power);
    for (let i = 0; i < blobs; i++) {
      const hot = i < blobs / 3;
      const b = this.scene.add
        .image(x + rand(-14, 14) * power, y - rand(2, 16) * power, makeSirenGlow(this.scene))
        .setTint(hot ? P.yellow : pick([P.orange, P.orange, P.blood]))
        .setBlendMode('ADD')
        .setDepth(Depth.particles + 1)
        .setScale((rand(0.18, 0.32) * power) / SIREN_GLOW.res);
      this.scene.tweens.add({
        targets: b,
        y: b.y - rand(18, 44) * power,
        x: b.x + rand(-10, 10),
        scale: (rand(0.4, 0.7) * power) / SIREN_GLOW.res,
        alpha: 0,
        delay: i * 25,
        duration: rand(450, 850),
        ease: 'Quad.Out',
        onComplete: () => b.destroy(),
      });
    }
    // the fireball: big puffs, yellow at the heart, rolling up and out
    const n = Math.round(46 * power);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + rand(-1.4, 1.4);
      const s = rand(15, 75) * power;
      const k = Math.random();
      this.fx.emit({
        frame: k < 0.5 ? 'dust9' : 'dust7',
        x: x + rand(-8, 8) * power,
        y: y - rand(0, 10),
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        drag: 3,
        gravity: -70,
        tint: k < 0.3 ? P.yellow : k < 0.55 ? P.white : k < 0.85 ? P.orange : P.blood,
        life: rand(0.35, 0.75),
        anim: Anim.DustGrow,
      });
    }
    // black smoke rising after it
    for (let i = 0; i < Math.round(26 * power); i++) {
      this.fx.emit({
        frame: 'dust9',
        x: x + rand(-10, 10) * power,
        y: y - rand(4, 18),
        vx: rand(-10, 10),
        vy: -rand(25, 60) * power,
        drag: 1,
        gravity: -10,
        tint: pick([P.ink, P.slate, P.steel, P.night]),
        life: rand(1.2, 2.4),
        alpha: 0.75,
        anim: Anim.DustGrow,
      });
    }
    // burning junk and embers
    for (let i = 0; i < Math.round(12 * power); i++) {
      this.fx.emit({ frame: pick(['chunk3', 'chunk4']), x, y: y - 6, vx: rand(-160, 160) * power, vy: -rand(120, 260) * power, gravity: 420, tint: pick([P.orange, P.yellow, P.ink]), life: rand(0.8, 1.4), anim: Anim.Tumble });
    }
    for (let i = 0; i < Math.round(24 * power); i++) {
      this.fx.emit({ frame: 'px1', x: x + rand(-10, 10), y: y - rand(0, 14), vx: rand(-60, 60), vy: -rand(40, 140), drag: 1, gravity: -20, tint: pick([P.yellow, P.orange, P.white]), life: rand(0.6, 1.5), anim: Anim.Flicker });
    }
  }

  /**
   * Looking into the sun: the whole view goes white and fades over `ms`, while a white-hot glow swells from (x, y).
   */
  nukeFlash(x: number, y: number, ms: number) {
    const cam = this.scene.cameras.main;
    cam.flash(ms, (P.white >> 16) & 255, (P.white >> 8) & 255, P.white & 255, true);
    for (const [tint, from, to, dur] of [
      [P.white, 0.6, 5, ms * 1.1],
      [P.yellow, 0.4, 3.2, ms * 1.4],
      [P.orange, 0.3, 2.2, ms * 1.7],
    ] as const) {
      const g = this.scene.add
        .image(x, y, makeSirenGlow(this.scene))
        .setTint(tint)
        .setBlendMode('ADD')
        .setDepth(Depth.particles + 2)
        .setScale(from / SIREN_GLOW.res);
      this.scene.tweens.add({ targets: g, scale: to / SIREN_GLOW.res, alpha: 0, duration: dur, ease: 'Quad.Out', onComplete: () => g.destroy() });
    }
  }

  /** A cartoon glint at (x, y): a four-point star of light that pops open, turns a little and closes. */
  gleam(x: number, y: number, ms = 380) {
    this.sfx?.play('gleam', { x });
    const glow = this.scene.add.image(x, y, makeSirenGlow(this.scene)).setTint(P.white).setBlendMode('ADD').setDepth(Depth.particles + 3).setScale(0.05 / SIREN_GLOW.res);
    const star = this.scene.add.container(x, y).setDepth(Depth.particles + 3).setScale(0.1);
    star.add([this.scene.add.rectangle(0, 0, 34, 2, P.white), this.scene.add.rectangle(0, 0, 2, 34, P.white), this.scene.add.rectangle(0, 0, 14, 1, P.yellow).setAngle(45), this.scene.add.rectangle(0, 0, 14, 1, P.yellow).setAngle(-45)]);
    this.scene.tweens.add({ targets: star, scale: 1, angle: 45, duration: ms / 2, yoyo: true, ease: 'Back.Out', onComplete: () => star.destroy() });
    this.scene.tweens.add({ targets: glow, scale: 0.35 / SIREN_GLOW.res, duration: ms / 2, yoyo: true, ease: 'Quad.Out', onComplete: () => glow.destroy() });
  }

  /**
   * Breaking through a street blockade spanning x0..x1 (`h` px tall, standing on the street): a row of staggered
   * blasts with a flash of light, a dust wave rolling out both ways, a thick cloud of smoke and dust boiling up
   * over it, and smoke and embers still curling off the wreck for `linger` s.
   */
  breach(x0: number, x1: number, h: number, blasts = 3, smoke = 70, linger = 2.5) {
    const cx = (x0 + x1) / 2;
    const w = x1 - x0;
    const glow = this.scene.add
      .image(cx, GROUND_Y - h / 2, makeSirenGlow(this.scene))
      .setTint(P.yellow)
      .setBlendMode('ADD')
      .setDepth(Depth.particles + 2)
      .setScale(0.8 / SIREN_GLOW.res);
    this.scene.tweens.add({ targets: glow, scale: 2.4 / SIREN_GLOW.res, alpha: 0, duration: 600, ease: 'Quad.Out', onComplete: () => glow.destroy() });
    for (let i = 0; i < blasts; i++) {
      const bx = x0 + (w * (i + 0.5)) / blasts + rand(-6, 6);
      const by = GROUND_Y - rand(0.25, 0.75) * h;
      this.scene.time.delayedCall(i * 90, () => this.explosion(bx, by, i === 0 ? 1.4 : 1));
    }
    this.dustWave(cx, GROUND_Y, w + 120, 90);
    for (let i = 0; i < smoke; i++) {
      const k = Math.random();
      this.fx.emit({
        frame: k < 0.55 ? 'dust9' : 'dust7',
        x: x0 + rand(-6, w + 6),
        y: GROUND_Y - rand(0, h),
        vx: rand(-24, 24),
        vy: -rand(20, 90),
        drag: 0.9,
        gravity: -10,
        tint: k < 0.5 ? pick([P.ink, P.slate, P.night, P.steel]) : pick(DUST),
        life: rand(1.8, 3.6),
        alpha: 0.85,
        anim: Anim.DustGrow,
      });
    }
    const every = 70;
    this.scene.time.addEvent({
      delay: every,
      repeat: Math.ceil((linger * 1000) / every),
      callback: () => {
        const sx = x0 + rand(0, w);
        this.smokePuff(sx, GROUND_Y - rand(0, h * 0.4), Math.random() < 0.7, rand(-4, 10), rand(14, 28));
        if (Math.random() < 0.35) this.ember(sx, GROUND_Y - rand(0, h * 0.5));
      },
    });
  }

  /**
   * A belly flop's ground zero: a dust ring rolling out along the street, asphalt chunks thrown up and a thick
   * column of dust and smoke climbing over it.
   */
  impactCloud(x: number, y: number) {
    this.dustWave(x, y, 200, 140);
    for (let i = 0; i < 26; i++) {
      this.fx.emit({ frame: pick(['chunk3', 'chunk4']), x: x + rand(-30, 30), y: y - 2, vx: rand(-200, 200), vy: -rand(160, 340), gravity: 420, tint: pick([P.slate, P.steel, P.gray, P.night]), life: rand(1, 1.8), anim: Anim.Tumble });
    }
    for (let i = 0; i < 90; i++) {
      const k = Math.random();
      this.fx.emit({
        frame: k < 0.6 ? 'dust9' : 'dust7',
        x: x + rand(-26, 26) * (1 - k * 0.5),
        y: y - rand(0, 12),
        vx: rand(-18, 18),
        vy: -rand(30, 120),
        drag: 0.8,
        gravity: -12,
        tint: pick([P.silver, P.concrete, P.gray, P.sand, P.steel, P.slate]),
        life: rand(1.6, 3.4),
        alpha: 0.85,
        anim: Anim.DustGrow,
      });
    }
  }

  /**
   * One front of a shockwave rolling along the street from x, `dir` -1 / 1, at `speed` for `reach` px: a wall of
   * dust kicked up behind a white-hot front.
   */
  groundWave(x: number, dir: number, speed: number, reach: number) {
    const step = 30;
    let t = 0;
    this.scene.time.addEvent({
      delay: step,
      repeat: Math.ceil(((reach / speed) * 1000) / step),
      callback: () => {
        t += step / 1000;
        const fx = x + dir * speed * t;
        for (let i = 0; i < 6; i++) {
          this.fx.emit({
            frame: pick(['dust9', 'dust7', 'dust5']),
            x: fx - dir * rand(0, 10),
            y: GROUND_Y - rand(0, 6),
            vx: dir * rand(20, 70),
            vy: -rand(20, 110),
            drag: 1.6,
            gravity: -8,
            tint: pick(DUST),
            life: rand(0.7, 1.5),
            alpha: 0.85,
            anim: Anim.DustGrow,
          });
        }
        for (let i = 0; i < 3; i++) {
          this.fx.emit({ frame: 'dust5', x: fx + dir * rand(0, 4), y: GROUND_Y - rand(0, 40), vx: dir * 60, vy: 0, tint: pick([P.white, P.yellow]), life: rand(0.06, 0.12), ground: GroundMode.None });
        }
      },
    });
  }

  /** A gunshot from (x0, y0) at (x1, y1): a muzzle flash and a quick tracer. */
  gunshot(x0: number, y0: number, x1: number, y1: number, sound: 'shot' | 'rifle' | 'turret' = 'shot') {
    this.sfx?.play(sound, { x: x0, vol: 0.5 });
    this.fx.emit({ frame: 'spark', x: x0, y: y0, tint: P.yellow, life: 0.06, fade: false });
    const n = 4;
    const d = Math.hypot(x1 - x0, y1 - y0) || 1;
    const sp = 900;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      this.fx.emit({ frame: 'px1', x: x0 + (x1 - x0) * k * 0.3, y: y0 + (y1 - y0) * k * 0.3, vx: ((x1 - x0) / d) * sp, vy: ((y1 - y0) / d) * sp, tint: i ? P.yellow : P.white, life: (d / sp) * 0.85, fade: false });
    }
  }

  /** A fist hitting something flat: sparks and grit shooting out sideways along the surface. */
  smack(x: number, y: number, power = 1) {
    const n = Math.round(14 * power);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      this.fx.emit({
        frame: Math.random() < 0.4 ? 'spark' : 'px2',
        x: x + side * rand(2, 8),
        y: y - rand(0, 3),
        vx: side * rand(120, 260) * power,
        vy: -rand(10, 70),
        drag: 5,
        gravity: 160,
        tint: pick([P.white, P.white, P.yellow, P.silver]),
        life: rand(0.18, 0.35),
        anim: Anim.Flicker,
        fade: false,
      });
    }
    this.dustWave(x, y, 30 * power, Math.round(10 * power));
  }

  /** An EXCESSIVE spray of cartoon blood. `dir` biases the spray sideways. */
  blood(x: number, y: number, count: number, power = 140, dir = 0, upBias = 1) {
    if (count >= 20) this.sfx?.play('splat', { x, vol: Math.min(1, count / 60) });
    for (let i = 0; i < count; i++) {
      this.fx.emit({
        frame: pick(['px1', 'px1', 'px2', 'drop']),
        x: x + rand(-2, 2),
        y: y + rand(-2, 2),
        vx: rand(-0.8, 0.8) * power + dir * power * 0.7,
        vy: -rand(0.2, 1.2) * power * upBias,
        gravity: 400,
        tint: pick(BLOOD),
        life: 4,
        ground: GroundMode.Splat,
        fade: false,
        stick: 5,
      });
    }
  }

  /** A narrow jet of blood: `angle` from straight up (radians, + leans right), `spread` the cone's half width. */
  bloodJet(x: number, y: number, count: number, power = 170, angle = 0, spread = 0.12, colors: readonly number[] = BLOOD) {
    for (let i = 0; i < count; i++) {
      const a = angle + rand(-spread, spread);
      const v = power * rand(0.75, 1.15);
      this.fx.emit({
        frame: pick(['px1', 'px2', 'px2', 'drop']),
        x: x + rand(-1, 1),
        y: y + rand(-1, 1),
        vx: Math.sin(a) * v,
        vy: -Math.cos(a) * v,
        gravity: 400,
        tint: pick(colors),
        life: 4,
        ground: GroundMode.Splat,
        fade: false,
        stick: 5,
      });
    }
  }

  /** Radioactive green slush: splashes, drips and sticks to walls like blood does. */
  goo(x: number, y: number, count: number, power = 140, dir = 0, upBias = 1) {
    if (count >= 20) this.sfx?.play('splat', { x, vol: Math.min(1, count / 60), rate: 0.7 });
    for (let i = 0; i < count; i++) {
      this.fx.emit({
        frame: pick(['px1', 'px2', 'px2', 'drop']),
        x: x + rand(-2, 2),
        y: y + rand(-2, 2),
        vx: rand(-0.8, 0.8) * power + dir * power * 0.7,
        vy: -rand(0.2, 1.2) * power * upBias,
        gravity: 400,
        tint: pick(GOO),
        life: 4,
        ground: GroundMode.Splat,
        fade: false,
        stick: 5,
      });
    }
  }

  /** A broken hydrant: a column of water that keeps gushing (and washes nothing away). */
  water(x: number, y: number, durationMs = 3000) {
    this.sfx?.play('splat', { x, rate: 1.6, vol: 0.5 });
    return this.scene.time.addEvent({
      delay: 40,
      repeat: Math.floor(durationMs / 40),
      callback: () => {
        for (let i = 0; i < 6; i++) {
          this.fx.emit({
            frame: pick(['px1', 'px2', 'drop']),
            x: x + rand(-1.5, 1.5),
            y,
            vx: rand(-30, 30),
            vy: -rand(170, 230),
            gravity: 380,
            tint: pick([P.glass, P.glassLight, P.glassLight, P.white]),
            life: 2,
            ground: GroundMode.Die,
          });
        }
      },
    });
  }

  /** Hot dog cart eaten: ketchup, mustard and bun crumbs everywhere. */
  condiments(x: number, y: number, count = 40, dir = 0) {
    for (let i = 0; i < count; i++) {
      this.fx.emit({
        frame: pick(['px1', 'px2', 'drop']),
        x: x + rand(-2, 2),
        y: y + rand(-2, 2),
        vx: rand(-0.8, 0.8) * 120 + dir * 70,
        vy: -rand(0.2, 1.1) * 120,
        gravity: 400,
        tint: pick([P.bloodLight, P.yellow, P.yellow, P.sand, P.peach]),
        life: 4,
        ground: GroundMode.Splat,
        fade: false,
      });
    }
  }

  /** An ice cream truck bursting: mint, vanilla and chocolate everywhere, sticking to walls like blood. */
  icecream(x: number, y: number, count = 60, power = 160, dir = 0) {
    this.sfx?.play('splat', { x, vol: Math.min(1, count / 60), rate: 1.2 });
    for (let i = 0; i < count; i++) {
      this.fx.emit({
        frame: pick(['px1', 'px2', 'px2', 'drop']),
        x: x + rand(-4, 4),
        y: y + rand(-2, 2),
        vx: rand(-0.9, 0.9) * power + dir * power * 0.6,
        vy: -rand(0.3, 1.3) * power,
        gravity: 400,
        tint: pick(ICE_CREAM),
        life: 4,
        ground: GroundMode.Splat,
        fade: false,
        stick: 5,
      });
    }
  }

  /** A burst mailbox: letters fly up and flutter down. */
  letters(x: number, y: number, count = 24, dir = 0) {
    for (let i = 0; i < count; i++) {
      this.fx.emit({
        frame: pick(['px2', 'chunk3', 'chunk3']),
        x: x + rand(-3, 3),
        y: y + rand(-2, 2),
        vx: rand(-110, 110) + dir * 40,
        vy: -rand(90, 220),
        drag: 2.5,
        gravity: 70,
        tint: pick([P.white, P.white, P.white, P.sand, P.silver]),
        life: rand(2.5, 4),
        ground: GroundMode.Bounce,
        anim: Anim.Tumble,
      });
    }
  }

  /** A big wet smear of blood straight onto whatever wall is at (x, y). */
  wallSplat(x: number, y: number, count = 10, radius = 7) {
    const hit = this.fx.wallHit;
    if (!hit) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      hit(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, pick(BLOOD));
    }
  }

  /** Fountain of blood that keeps spurting for a while. */
  bloodFountain(x: number, y: number, durationMs = 700, dir = 0) {
    const ev = this.scene.time.addEvent({
      delay: 40,
      repeat: Math.floor(durationMs / 40),
      callback: () => {
        this.blood(x, y, 4, 110, dir, 1.4);
      },
    });
    return ev;
  }

  /** Body parts, bones and a skull flying out of a former person. */
  gibs(x: number, y: number, variant = 0, dir = 0, power = 130) {
    this.sfx?.play('splat', { x });
    const parts: ParticleFrame[] = ['gibHead', 'gibArm', 'gibArm', 'gibLeg', 'gibLeg', 'gibTorso', 'bone', 'bone', 'eyeball'];
    if (Math.random() < 0.5) parts.push('skull');
    for (const frame of parts) {
      this.fx.emit({
        frame,
        x,
        y,
        vx: rand(-0.8, 0.8) * power + dir * power * 0.6,
        vy: -rand(0.5, 1.3) * power,
        gravity: 420,
        bounce: 0.4,
        life: rand(6, 10),
        ground: GroundMode.Bounce,
        anim: Anim.Tumble,
      });
    }
    // shirt scraps
    const v = civColors(variant);
    this.debris(x, y, [v.shirt, v.pants], 5, power * 0.8, dir);
    this.blood(x, y, 45, power * 1.1, dir);
  }

  /** The inedible bits, spat out after a meal. */
  spitBones(x: number, y: number, dir: number) {
    const parts: ParticleFrame[] = ['skull', 'bone', 'bone', 'bone'];
    for (const frame of parts) {
      this.fx.emit({
        frame,
        x,
        y,
        vx: dir * rand(40, 120),
        vy: -rand(60, 150),
        gravity: 400,
        bounce: 0.45,
        life: rand(8, 12),
        ground: GroundMode.Bounce,
        anim: Anim.Tumble,
      });
    }
  }

  /** A burst of body bits (`n` of each frame) every way, tumbling. */
  bits(x: number, y: number, frames: readonly ParticleFrame[], n: number, power = 150, gravity = 400) {
    for (const frame of frames)
      for (let i = 0; i < n; i++) {
        this.fx.emit({
          frame,
          x: x + rand(-3, 3),
          y: y + rand(-3, 3),
          vx: rand(-1, 1) * power,
          vy: -rand(0.3, 1.3) * power,
          gravity,
          bounce: 0.4,
          life: rand(6, 10),
          ground: GroundMode.Bounce,
          anim: Anim.Tumble,
        });
      }
  }

  /** Crunched vehicle: metal bits in its colours, glass, bouncing wheels. */
  metal(x: number, y: number, colors: readonly number[], count = 18, power = 140, wheels = 2) {
    this.sfx?.play('crunch', { x, vol: Math.min(1, 0.4 + count / 30) });
    this.debris(x, y, [...colors, P.ink], count, power);
    this.glass(x, y, 10);
    this.sparks(x, y, 10);
    for (let i = 0; i < wheels; i++) {
      this.fx.emit({
        frame: 'wheel',
        x: x + rand(-8, 8),
        y,
        vx: rand(-120, 120),
        vy: -rand(80, 200),
        gravity: 420,
        bounce: 0.55,
        life: rand(8, 12),
        ground: GroundMode.Bounce,
      });
    }
  }

  /** Juice squeezed out of a fist: drips and spurts for a while. */
  juice(x: number, y: number, durationMs = 1000) {
    this.sfx?.play('squish', { x, rate: 0.8 });
    this.blood(x, y, 50, 150, 0, 0.8);
    this.scene.time.addEvent({
      delay: 50,
      repeat: Math.floor(durationMs / 50),
      callback: () => {
        this.blood(x + rand(-3, 3), y + rand(-2, 3), 5, 70, 0, 0.3);
      },
    });
  }

  /**
   * A jet of blood squeezed from a fist straight into a mouth: arcs from (x0,y0)
   * to (x1,y1) and vanishes there, with a little spilling down the chin.
   */
  pourInto(x0: () => { x: number; y: number }, x1: () => { x: number; y: number }, durationMs = 2000, colors: readonly number[] = BLOOD) {
    const spill = (x: number, y: number) => (colors === BLOOD ? this.blood(x, y, 2, 40, 0, 0.2) : this.goo(x, y, 2, 40, 0, 0.2));
    const t = 0.22;
    const g = 400;
    return this.scene.time.addEvent({
      delay: 35,
      repeat: Math.floor(durationMs / 35),
      callback: () => {
        const a = x0();
        const b = x1();
        for (let i = 0; i < 5; i++) {
          const tt = t * rand(0.85, 1.1);
          this.fx.emit({
            frame: pick(['px1', 'px2', 'drop']),
            x: a.x + rand(-2, 2),
            y: a.y + rand(-2, 2),
            vx: (b.x - a.x) / tt + rand(-8, 8),
            vy: (b.y - a.y) / tt - 0.5 * g * tt,
            gravity: g,
            tint: pick(colors),
            life: tt,
            ground: GroundMode.None,
            fade: false,
          });
        }
        if (Math.random() < 0.35) spill(b.x, b.y + 2); // dribbles
        if (Math.random() < 0.3) spill(a.x, a.y + 2);
      },
    });
  }

  /**
   * Shock wave: a bright ring racing outward from (x, y) at `speed` px/s until it
   * has covered `reach`, plus a white flash. Purely visual; callers time the damage.
   */
  shockRing(x: number, y: number, speed: number, reach: number) {
    this.sfx?.play('boom', { vol: 1 });
    const cam = this.scene.cameras.main;
    const w = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255] as const;
    const [r, g, b] = w(P.white);
    cam.flash(140, r, g, b);
    const step = 25;
    let t = 0;
    this.scene.time.addEvent({
      delay: step,
      repeat: Math.ceil(((reach / speed) * 1000) / step),
      callback: () => {
        t += step / 1000;
        const rad = speed * t;
        const n = Math.min(90, 16 + Math.floor(rad / 3));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + rand(-0.03, 0.03);
          const px = x + Math.cos(a) * rad;
          const py = y + Math.sin(a) * rad * 0.8;
          if (py > GROUND_Y + 6 || py < -20) continue;
          this.fx.emit({
            frame: pick(['dust5', 'dust7', 'dust3']),
            x: px,
            y: py,
            vx: Math.cos(a) * 40,
            vy: Math.sin(a) * 30,
            tint: pick([P.white, P.white, P.yellow, P.peach]),
            life: rand(0.08, 0.16),
            ground: GroundMode.None,
          });
        }
        // the street erupts under the wave front
        this.dust(x - rad, GROUND_Y, 2, 4, 25);
        this.dust(x + rad, GROUND_Y, 2, 4, 25);
      },
    });
  }

  /** A whole busload: a tidal wave of blood rolling out along the wreck. */
  bloodWave(x0: number, x1: number, y: number, durationMs = 1400) {
    this.sfx?.play('squish', { x: (x0 + x1) / 2, rate: 0.6 });
    this.sfx?.play('boom', { x: (x0 + x1) / 2, vol: 0.8, rate: 1.3 });
    this.blood((x0 + x1) / 2, y, 200, 260, 0, 1.4);
    for (let i = 0; i < 6; i++) this.gibs(rand(x0, x1), y - 4, (Math.random() * 5) | 0, rand(-1, 1), 200);
    this.tinyPeople((x0 + x1) / 2, y - 6, 16, (x1 - x0) / 2);
    this.scene.time.addEvent({
      delay: 45,
      repeat: Math.floor(durationMs / 45),
      callback: () => {
        const x = rand(x0, x1);
        this.blood(x, y - 3, 16, 240, x < (x0 + x1) / 2 ? -0.8 : 0.8, 1.1);
      },
    });
  }

  /** Let go of gore/decals left lying in a rect whose floor is gone (see ParticleSystem.release). */
  release(x0: number, y0: number, x1: number, y1: number, fadeS = 0.4, keep?: (x: number, y: number) => boolean, floor?: number) {
    this.fx.release(x0, y0, x1, y1, fadeS, keep, floor);
    this.decals.release(x0, y0, x1, y1, fadeS, keep, floor);
  }

  /** Something torn loose and pulled in a straight line into (tx, ty), gone on arrival. */
  suck(x: number, y: number, tx: number, ty: number, frame: ParticleFrame, tint: number | undefined, speed: number, tumble = false) {
    const d = Math.max(1, Math.hypot(tx - x, ty - y));
    this.fx.emit({
      frame,
      x,
      y,
      vx: ((tx - x) / d) * speed,
      vy: ((ty - y) / d) * speed,
      tint,
      life: d / speed,
      fade: false,
      anim: tumble ? Anim.Tumble : Anim.None,
    });
  }

  /**
   * A twister around a body (Monika's super): `n` white wind / snow flakes racing round it, seen side-on (a flat
   * ellipse, wider towards the top). Call every frame with the twister's age `t` (s): each flake is re-emitted along
   * its orbit as a short-lived speck, so it leaves a little trail.
   */
  swirl(cx: number, top: number, height: number, radius: number, n: number, t: number) {
    for (let k = 0; k < n; k++) {
      // a fixed flake per k (golden-ratio spread): its height, speed, phase and look
      const u = (k * 0.618034) % 1;
      const v = (k * 0.754877) % 1;
      const h = u;
      const r = radius * (0.75 + h * 0.85) * (0.85 + v * 0.3);
      const a = v * Math.PI * 2 + t * (7 + u * 6);
      const front = Math.sin(a) > 0;
      this.fx.emit({
        frame: k % 3 === 0 ? 'px1' : 'px2',
        x: cx + Math.cos(a) * r,
        y: top + (height + 16) * (1 - h) - 14 + Math.sin(a) * (3 + h * 4),
        vx: -Math.sin(a) * r * 3,
        vy: 0,
        tint: k % 4 === 0 ? P.silver : P.white,
        alpha: front ? 0.95 : 0.45,
        life: 0.1,
      });
    }
  }

  /** Wind streaks across the view, all rushing into (tx, ty). */
  wind(tx: number, ty: number, view: { x: number; y: number; w: number; h: number }, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const x = view.x + Math.random() * view.w;
      const y = view.y + Math.random() * view.h;
      const d = Math.max(1, Math.hypot(tx - x, ty - y));
      this.fx.emit({
        frame: 'px1',
        x,
        y,
        vx: ((tx - x) / d) * speed,
        vy: ((ty - y) / d) * speed,
        tint: pick([P.white, P.silver, P.glassLight]),
        alpha: 0.6,
        life: Math.min(0.5, d / speed),
      });
    }
  }

  /** Squished flat person decal + blood ring. */
  squish(x: number, y: number) {
    this.sfx?.play('squish', { x });
    this.decals.emit({ frame: 'flatPerson', x, y, life: 30, ground: GroundMode.None });
    for (let i = 0; i < 26; i++) {
      this.fx.emit({
        frame: pick(['px1', 'px2']),
        x,
        y: y - 1,
        vx: rand(-150, 150),
        vy: rand(-90, -20),
        gravity: 500,
        tint: pick(BLOOD),
        life: 3,
        ground: GroundMode.Splat,
        floorY: y + rand(-1, 3),
        fade: false,
      });
    }
  }

  /** Tiny pixel people flung out (e.g. from a collapsing floor). */
  tinyPeople(x: number, y: number, count: number, spreadX = 10) {
    for (let i = 0; i < count; i++) {
      const frame = `tiny${(Math.random() * 5) | 0}` as ParticleFrame;
      this.fx.emit({
        frame,
        x: x + rand(-spreadX, spreadX),
        y,
        vx: rand(-90, 90),
        vy: rand(-150, -40),
        gravity: 380,
        life: 5,
        ground: GroundMode.Splat,
        splatTint: P.blood,
        anim: Anim.Tumble,
      });
    }
  }
}
