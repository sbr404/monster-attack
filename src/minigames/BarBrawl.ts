import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { Depth, GAME_HEIGHT, Score, SkyBarTuning as T } from '../config/game';
import { Palette as P } from '../config/palette';
import type { BarProp, RooftopBar } from '../entities/RooftopBar';
import type { CamFocus } from '../systems/CameraFx';
import { News } from '../systems/News';
import { MiniGame } from './MiniGame';

type Phase = 'intro' | 'brawl' | 'lastcall' | 'finale';
type FistState = 'ready' | 'down' | 'rising';

interface Runner {
  sprite: Phaser.GameObjects.Sprite;
  dir: number;
  speed: number;
}

/**
 * Sky High Bar: a close-up of the rooftop, her face looming behind it, her fist hovering
 * over the tables. Patrons bolt for the edges one by one, faster and faster: steer the
 * fist (A/D) and smash (F). Squish enough and the last smash brings the house down.
 */
export class BarBrawl extends MiniGame {
  readonly title = 'HAPPY HOUR!';
  readonly focus: CamFocus;
  private phase: Phase = 'intro';
  private phaseTime = 0;

  private fist!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Image;
  private face: Phaser.GameObjects.Image | null = null;
  private fistX = 0;
  private fistVx = 0;
  private fistState: FistState = 'ready';
  private fistT = 0;
  private riseTime = 0;
  private fistKey = '';

  private runners: Runner[] = [];
  private spawnIn = 0.6;
  private gap = T.firstGap;
  private speed = T.speed;
  private squished = 0;
  private escaped = 0;
  private hint: Phaser.GameObjects.BitmapText | null = null;

  constructor(private bar: RooftopBar) {
    super();
    this.focus = { x: bar.x, y: bar.roofY - 22, zoom: 2, tilt: T.tilt, lens: T.lens };
  }

  private fr(name: 'fist' | 'open' | 'shadow') {
    return Assets.frame(this.fistKey, name);
  }

  private get hoverY() {
    return this.bar.roofY - T.hover;
  }

  protected start() {
    const { scene, monster } = this.h;
    // her body steps out of shot: in the close-up she's a face behind the bar and a fist above it
    monster.setVisible(false);
    this.face = this.makeFace();
    this.fistKey = `fist_${monster.def.skin}`;
    this.fistX = this.bar.x;
    this.shadow = scene.add.image(this.fistX, this.bar.roofY + 3, this.fistKey, this.fr('shadow')).setOrigin(0.5, 1).setAlpha(0.35).setDepth(Depth.props + 2);
    this.fist = scene.add.image(this.fistX, this.hoverY - 60, this.fistKey, this.fr('open')).setOrigin(0.5, 1).setDepth(Depth.popups - 1);
    scene.tweens.add({ targets: this.fist, y: this.hoverY, duration: 500, ease: 'Back.Out' });
    this.hint = scene.add
      .bitmapText(this.bar.x, this.bar.roofY - 70, 'font', 'A/D: AIM   F: SMASH')
      .setOrigin(0.5)
      .setLetterSpacing(-1)
      .setTint(P.yellow)
      .setDepth(Depth.popups);
    News.breaking(scene.registry, 'bar-start');
  }

  /** Her face, big and close behind the roof (a portrait if there is one, else a crop of her idle frame). */
  private makeFace(): Phaser.GameObjects.Image {
    const { scene, monster } = this.h;
    const def = monster.def;
    const portrait = `face_${def.id}`;
    // the head fills the space above the bar, chin just behind the counter
    const y = this.bar.roofY - 66;
    let img: Phaser.GameObjects.Image;
    if (scene.textures.exists(portrait)) {
      // portrait: chin just behind the counter, hair at the top of the close-up
      return scene.add.image(this.bar.x, this.bar.roofY - 4, portrait).setOrigin(0.5, 1).setDepth(Depth.buildings - 1);
    } else {
      const first = scene.anims.get(`${def.anim}_idle`)!.frames[0]!.frame!;
      img = scene.add.image(this.bar.x, y, first.texture.key, first.name).setOrigin(0.5, 0);
      const top = Math.max(0, def.feetY - def.body.h - 4);
      img.setCrop(0, top, first.width, Math.min(first.height - top, 32));
      img.y = y - top * 2;
      img.setScale(2);
    }
    return img.setDepth(Depth.buildings - 1).setTint(P.silver);
  }

  protected update(dt: number) {
    this.phaseTime += dt;
    this.updateFist(dt);
    this.updateRunners(dt);
    switch (this.phase) {
      case 'intro':
        if (this.phaseTime > T.intro) this.go('brawl');
        break;
      case 'brawl':
        if (this.hint && this.phaseTime > 2.2) {
          this.hint.destroy();
          this.hint = null;
        }
        this.spawnIn -= dt;
        if (this.spawnIn <= 0) this.spawn();
        if (this.squished >= T.goal) this.go('lastcall');
        else if (this.escaped >= T.maxEscapes) this.go('finale');
        break;
      case 'lastcall': {
        if (this.phaseTime === dt) {
          this.banner('LAST CALL!', 0.8);
          News.breaking(this.h.scene.registry, 'bar-last');
          this.h.sfx.play('power', { x: this.bar.x });
          for (const r of this.runners) this.panicFreeze(r);
          this.runners.length = 0;
          this.fistState = 'ready';
          this.fist.setFrame(this.fr('fist'));
        }
        // the fist rises high and swells; the roof trembles
        const k = Math.min(1, this.phaseTime / T.windup);
        this.fist.setScale(1 + 0.25 * k);
        this.fist.y = this.hoverY - 26 * k;
        this.fistX += (this.bar.x - this.fistX) * Math.min(1, dt * 4);
        this.h.cam.shake(0.05 + 0.2 * k);
        if ((this.phaseTime > 0.4 && this.h.input.pressed('mini')) || this.phaseTime > T.windup + 1.4) this.go('finale');
        break;
      }
      case 'finale':
        if (this.phaseTime === dt) {
          if (this.squished >= T.goal) this.closingTime();
          else this.partyEscapes();
        }
        if (this.phaseTime > T.outro) this.done = true;
        break;
    }
  }

  private go(p: Phase) {
    this.phase = p;
    this.phaseTime = 0;
  }

  // ------------------------------------------------------------------ fist

  private updateFist(dt: number) {
    const { input } = this.h;
    const canMove = this.phase === 'brawl' || this.phase === 'intro';
    const ax = canMove ? input.axisX() : 0;
    // a heavy fist: accelerates, glides, stops
    if (ax !== 0) this.fistVx = Phaser.Math.Clamp(this.fistVx + ax * T.fistAccel * dt, -T.fistSpeed, T.fistSpeed);
    else this.fistVx *= Math.max(0, 1 - dt * 10);
    if (this.fistState !== 'ready') this.fistVx *= 0.5;
    this.fistX = Phaser.Math.Clamp(this.fistX + this.fistVx * dt, this.bar.left + 6, this.bar.right - 6);

    if (this.phase === 'brawl' && this.fistState === 'ready' && input.pressed('mini')) this.smash();
    this.fistT += dt;
    if (this.fistState === 'down' && this.fistT > 0.12) {
      this.fistState = 'rising';
      this.fistT = 0;
    }
    if (this.fistState === 'rising') {
      const k = Math.min(1, this.fistT / this.riseTime);
      this.fist.y = Math.round(this.bar.roofY + (this.hoverY - this.bar.roofY) * k);
      if (k >= 1) {
        this.fistState = 'ready';
        this.fist.setFrame(this.fr('open'));
      }
    } else if (this.fistState === 'ready' && this.phase !== 'lastcall' && this.phase !== 'finale' && this.phaseTime > 0.5) {
      this.fist.y = this.hoverY + (Math.floor(this.h.scene.time.now / 260) % 2); // hovering bob
    }
    this.fist.x = Math.round(this.fistX);
    this.shadow.x = Math.round(this.fistX);
    // the shadow tightens as the fist comes down
    const h = Math.max(0, Math.min(1, (this.bar.roofY - this.fist.y) / (T.hover + 30)));
    this.shadow.setScale(1.1 - 0.4 * h, 1).setAlpha(0.5 - 0.25 * h);
  }

  private smash() {
    const { fx, sfx, cam, hitStop, popups, events, scene } = this.h;
    this.fistState = 'down';
    this.fistT = 0;
    this.fist.setFrame(this.fr('fist'));
    scene.tweens.add({ targets: this.fist, y: this.bar.roofY + 2, duration: 50 });
    const x = this.fistX;
    scene.time.delayedCall(50, () => {
      if (this.done) return;
      const R = T.hitRadius;
      const hits = this.runners.filter((r) => Math.abs(r.sprite.x - x) <= R);
      const hidden = this.bar.patrons.filter((p) => Math.abs(p.sprite.x - x) <= R + 2);
      sfx.play('punch', { x });
      cam.shake(hits.length ? 0.4 : 0.25);
      fx.dust(x, this.bar.roofY, 6, 10, 14);
      for (const p of this.bar.props) if (!p.broken && Math.abs(p.img.x - x) <= R + 6 && p.kind !== 'sign' && p.kind !== 'lights') this.bar.breakProp(p, fx);
      if (!hits.length && !hidden.length) {
        this.riseTime = T.riseMiss;
        popups.text('WHIFF!', x, this.bar.roofY - 12, P.silver, 1, 10);
        return;
      }
      this.riseTime = T.riseHit;
      hitStop.trigger(2);
      for (const r of hits) {
        this.squish(r.sprite.x);
        r.sprite.destroy();
        this.runners.splice(this.runners.indexOf(r), 1);
        this.squished++;
      }
      for (const p of hidden) {
        this.squish(p.sprite.x);
        p.sprite.destroy();
        this.bar.patrons.splice(this.bar.patrons.indexOf(p), 1);
      }
      const n = hits.length + hidden.length;
      events.emitT('kill', n, false);
      events.emitT('score', Score.squish * 3 * n, x, this.bar.roofY - 24);
      if (hits.length) {
        popups.word('squish', x, this.bar.roofY - 14, P.yellow);
        popups.text(`${this.squished}/${T.goal}`, x, this.bar.roofY - 24, P.white, 1, 10);
        if (hits.length > 1) cam.lensHit(0.3);
      }
    });
    this.riseTime = T.riseMiss;
  }

  private squish(x: number) {
    const { fx, sfx } = this.h;
    const y = this.bar.roofY;
    fx.squish(x, y);
    fx.blood(x, y - 2, 40, 170, 0, 1.4);
    fx.gibs(x, y - 3, (Math.random() * 5) | 0, 0, 120);
    sfx.play('splat', { x, rate: 0.9 + Math.random() * 0.3 });
  }

  // ------------------------------------------------------------------ patrons

  /** Someone loses their nerve and bolts for the edge. */
  private spawn() {
    const { scene, sfx, popups } = this.h;
    this.spawnIn = this.gap;
    this.gap = Math.max(T.minGap, this.gap * T.accel);
    this.speed = Math.min(T.maxSpeed, this.speed + T.speedStep);
    // from a hiding spot if anyone's still hiding, else up the stairwell
    const hider = this.bar.patrons.length ? this.bar.patrons.splice((Math.random() * this.bar.patrons.length) | 0, 1)[0] : null;
    let sprite: Phaser.GameObjects.Sprite;
    if (hider) sprite = hider.sprite;
    else {
      const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
      sprite = scene.add.sprite(this.bar.left + 12, this.bar.roofY, `civ${v}`).setOrigin(0.5, 1);
    }
    const key = sprite.texture.key;
    // away from the fist, unless that edge is too close for a fair chance: then under it
    let dir = sprite.x < this.fistX ? -1 : 1;
    const run = dir < 0 ? sprite.x - this.bar.left : this.bar.right - sprite.x;
    if (run < (this.bar.right - this.bar.left) * T.minRun) dir = -dir;
    sprite.setDepth(Depth.props + 3).setFlipX(dir < 0).play(`${key}_panic`);
    // a little hop out of hiding
    scene.tweens.add({ targets: sprite, y: this.bar.roofY - 5, duration: 110, yoyo: true });
    this.runners.push({ sprite, dir, speed: this.speed * (0.85 + Math.random() * 0.3) });
    if (Math.random() < 0.5) popups.word('scream', sprite.x, this.bar.roofY - 14, P.white);
    sfx.play('tick', { rate: 1.3 });
  }

  private updateRunners(dt: number) {
    for (const r of [...this.runners]) {
      r.sprite.x += r.dir * r.speed * dt;
      const out = r.dir < 0 ? r.sprite.x <= this.bar.left + 1 : r.sprite.x >= this.bar.right - 1;
      if (out) this.escape(r);
    }
  }

  /** Over the edge! (Counts as escaped, whatever happens at the bottom.) */
  private escape(r: Runner) {
    const { scene, sfx, popups } = this.h;
    this.runners.splice(this.runners.indexOf(r), 1);
    this.escaped++;
    sfx.play('miss');
    popups.text('ESCAPED!', r.sprite.x, this.bar.roofY - 18, P.silver, 1, 12);
    r.sprite.play(`${r.sprite.texture.key}_fall`);
    scene.tweens.add({
      targets: r.sprite,
      x: r.sprite.x + r.dir * 30,
      y: GAME_HEIGHT + 20,
      duration: 900,
      ease: 'Quad.In',
      onComplete: () => r.sprite.destroy(),
    });
    if (this.escaped < T.maxEscapes) {
      const last = this.escaped === T.maxEscapes - 1;
      if (last) this.banner('LAST CHANCE!', 0.6);
      News.breaking(scene.registry, last ? 'bar-last' : 'bar-escape');
    }
  }

  private panicFreeze(r: Runner) {
    r.speed = 0;
    r.sprite.play(`${r.sprite.texture.key}_cower`);
    this.bar.patrons.push({ sprite: r.sprite, prop: this.bar.props[0] as BarProp });
  }

  // ------------------------------------------------------------------ endings

  /** The payoff: one colossal smash, the bar is obliterated and the building folds. */
  private closingTime() {
    const { scene, fx, sfx, cam, hitStop, events, destruction, popups } = this.h;
    const x = this.bar.x;
    const y = this.bar.roofY;
    this.runners.length = 0;
    this.fist.setFrame(this.fr('fist'));
    scene.tweens.add({ targets: this.fist, y: y + 4, duration: 60 });
    scene.time.delayedCall(60, () => {
      sfx.play('boom', { x });
      sfx.play('rumble', { x });
      hitStop.trigger(8);
      cam.shake(1);
      cam.lensHit(1);
      scene.cameras.main.flash(140, 255, 255, 255);
      // everyone still up here, everything still standing
      const n = this.bar.patrons.length;
      for (const p of this.bar.patrons) {
        fx.bloodFountain(p.sprite.x, y - 2, 700);
        fx.gibs(p.sprite.x, y - 3, (Math.random() * 5) | 0, 0, 220);
      }
      this.bar.wreck(fx);
      for (let i = 0; i < 10; i++) {
        const px = this.bar.left + Math.random() * this.building.width;
        fx.glass(px, y - 4, 8);
        fx.debris(px, y - 2, [P.brickDark, P.concrete, P.steel, P.white], 10, 260);
        fx.bloodFountain(px, y - 1, 500);
      }
      fx.dustWave(x, y, this.building.width, 50);
      const kills = n + T.baseKills;
      events.emitT('kill', kills, false);
      events.emitT('score', T.bonus, x, y - 40);
      popups.text(`${kills} PATRONS PULPED!`, x, y - 44, P.yellow, 1, 16);
      events.emitT('quake', x, y, 300);
      this.banner('CLOSING TIME!', 1, true);
      sfx.play('fanfare');
      News.breaking(scene.registry, 'bar-win');
      // ...and the building goes down under the fist
      scene.time.delayedCall(250, () => {
        this.building.doomed = true;
        destruction.levelBuilding(this.building, 150);
      });
      scene.tweens.add({ targets: this.fist, y: GAME_HEIGHT + 60, delay: 300, duration: 900, ease: 'Quad.In' });
    });
    this.pullBack(1100, true);
  }

  /** Three got away: a frustrated thump, a cracked roof, and that's it. */
  private partyEscapes() {
    const { scene, fx, sfx, cam, destruction } = this.h;
    const x = this.fistX;
    const y = this.bar.roofY;
    for (const r of this.runners) this.panicFreeze(r);
    this.runners.length = 0;
    this.fist.setFrame(this.fr('fist'));
    scene.tweens.add({ targets: this.fist, y: y + 2, duration: 70 });
    scene.time.delayedCall(70, () => {
      sfx.play('punch', { x });
      cam.shake(0.5);
      fx.dust(x, y, 10, 14, 16);
      destruction.hitRect(x - 12, y, 24, 16, 2, 0);
      this.bar.wreck(fx);
      this.banner('TAB UNPAID...', 0.3);
      News.breaking(scene.registry, 'bar-fail');
    });
    this.pullBack(900, false);
  }

  /** Back to the street view; she reappears (and poses if she won). */
  private pullBack(delayMs: number, won: boolean) {
    const { scene, cam, monster } = this.h;
    scene.time.delayedCall(delayMs, () => {
      cam.focus({ x: this.bar.x, y: GAME_HEIGHT / 2, zoom: 1, tilt: 0, lens: won ? 0.4 : 0 });
      this.face?.destroy();
      this.face = null;
      this.fist.setVisible(false);
      this.shadow.setVisible(false);
      monster.setVisible(true);
      if (won) monster.victoryPose(1.8);
    });
  }

  private get building() {
    return this.bar.building;
  }

  finish() {
    this.hint?.destroy();
    this.face?.destroy();
    this.fist?.destroy();
    this.shadow?.destroy();
    for (const r of this.runners) r.sprite.destroy();
    this.runners = [];
    this.h.monster.setVisible(true);
    if (this.building.leveled) this.bar.clear();
  }
}
