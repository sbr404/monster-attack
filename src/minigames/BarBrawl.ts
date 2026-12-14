import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { Depth, GAME_HEIGHT, Score } from '../config/game';
import { SkyBarTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import type { RooftopBar } from '../entities/RooftopBar';
import type { CamFocus } from '../systems/CameraFx';
import { News } from '../systems/News';
import { MiniGame } from './MiniGame';
import { FACE_DEPTH, SkyBarStage } from './SkyBarStage';

type Phase = 'intro' | 'brawl' | 'lastcall' | 'finale';
type FistState = 'ready' | 'down' | 'rising';

interface Runner {
  sprite: Phaser.GameObjects.Sprite;
  dir: number;
  speed: number;
  /** Seconds into the leap out of the door (untouchable until it lands), or -1 once running. */
  leap: number;
}

/**
 * Sky High Bar: a close-up of the rooftop (shot on a set, see SkyBarStage), her face looming
 * behind it, her fist hovering over the tables. Patrons bolt out of the door in the middle,
 * left or right, faster and faster: steer the fist (A/D) and smash (F). Squish enough and
 * the last smash brings the house down.
 */
export class BarBrawl extends MiniGame {
  readonly title = 'HAPPY HOUR!';
  readonly focus: CamFocus;
  private phase: Phase = 'intro';
  private phaseTime = 0;

  private stage!: SkyBarStage;
  private fist!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Image;
  private face: Phaser.GameObjects.Image | null = null;
  private fistX = 0;
  private fistVx = 0;
  private fistState: FistState = 'ready';
  private fistT = 0;
  private riseTime = 0;
  private fistKey = '';
  /** The character's own fist art (PNG) and the forearm behind it; else the procedural fist. */
  private arm: Phaser.GameObjects.Image | null = null;
  private custom = false;
  /** Hit half-width: the fist's half-width plus padding. */
  private reachR = 0;

  private runners: Runner[] = [];
  private spawnIn = 0.6;
  private gap = T.firstGap;
  private speed = T.speed;
  private squished = 0;
  private escaped = 0;
  private won = false;
  private hint: Phaser.GameObjects.BitmapText | null = null;

  constructor(private bar: RooftopBar) {
    super();
    this.focus = { x: bar.x, y: bar.roofY - T.focusLift, zoom: T.zoom, tilt: T.tilt, lens: T.lens };
  }

  private fr(name: 'fist' | 'open' | 'shadow') {
    return Assets.frame(this.fistKey, name);
  }

  private get roofY() {
    return this.stage.roofY;
  }

  private get hoverY() {
    return this.roofY - T.hover;
  }

  protected start() {
    const { scene, monster, destruction } = this.h;
    this.stage = new SkyBarStage(scene, destruction, this.bar);
    // her body steps out of shot: in the close-up she's a face behind the bar and a fist above it
    monster.setVisible(false);
    this.face = this.makeFace();
    this.fistKey = `fist_${monster.def.skin}`;
    this.fistX = this.stage.doorX;
    this.shadow = scene.add.image(this.fistX, this.roofY + 3, this.fistKey, this.fr('shadow')).setOrigin(0.5, 1).setAlpha(0.35).setDepth(Depth.props + 2);
    const own = `fist_${monster.def.id}`;
    this.custom = scene.textures.exists(own) && scene.textures.exists(`arm_${monster.def.id}`);
    if (this.custom) {
      this.fist = scene.add.image(this.fistX, this.hoverY - T.dropIn, own).setOrigin(0.5, 1).setDepth(Depth.popups - 1);
      this.arm = scene.add.image(this.fistX, 0, `arm_${monster.def.id}`).setOrigin(0.5, 0.5).setDepth(Depth.popups - 2);
    } else {
      this.fist = scene.add.image(this.fistX, this.hoverY - T.dropIn, this.fistKey, this.fr('open')).setOrigin(0.5, 1).setDepth(Depth.popups - 1);
    }
    this.reachR = Math.round(this.fist.width / 2 + T.hitPad);
    this.syncArm();
    scene.tweens.add({ targets: this.fist, y: this.hoverY, duration: 500, ease: 'Back.Out' });
    this.hint = scene.add
      .bitmapText(this.bar.x, this.roofY - 70, 'font', 'A/D: AIM   F: SMASH')
      .setOrigin(0.5)
      .setLetterSpacing(-1)
      .setTint(P.yellow)
      .setDepth(Depth.popups);
    News.breaking(scene.registry, 'bar-start');
  }

  /** Clenched / open: only the procedural fist has both. */
  private pose(name: 'fist' | 'open') {
    if (!this.custom) this.fist.setFrame(this.fr(name));
  }

  /** The forearm sits behind the fist, reaching up and back towards her. */
  private syncArm() {
    if (!this.arm) return;
    const k = this.fist.scaleX;
    this.arm
      .setScale(k)
      .setPosition(Math.round(this.fist.x + T.armOffset[0] * k), Math.round(this.fist.y - this.fist.height * k + T.armOffset[1] * k))
      .setVisible(this.fist.visible)
      .setAlpha(this.fist.alpha);
  }

  /** Her face, big and close behind the roof (a portrait if there is one, else a crop of her idle frame). */
  private makeFace(): Phaser.GameObjects.Image {
    const { scene, monster } = this.h;
    const def = monster.def;
    const portrait = `face_${def.id}`;
    if (scene.textures.exists(portrait)) {
      // chin just behind the roof, hair at the top of the close-up
      return scene.add.image(this.bar.x, this.roofY + T.faceDrop - (def.faceLift ?? 0), portrait).setOrigin(0.5, 1).setDepth(FACE_DEPTH);
    }
    const y = this.roofY - 66;
    const first = scene.anims.get(`${def.anim}_idle`)!.frames[0]!.frame!;
    const img = scene.add.image(this.bar.x, y, first.texture.key, first.name).setOrigin(0.5, 0);
    const top = Math.max(0, def.feetY - def.body.h - 4);
    img.setCrop(0, top, first.width, Math.min(first.height - top, 32));
    img.y = y - top * 2;
    img.setScale(2);
    return img.setDepth(FACE_DEPTH).setTint(P.silver);
  }

  protected update(dt: number) {
    this.phaseTime += dt;
    this.updateFist(dt);
    this.updateRunners(dt);
    this.syncArm();
    switch (this.phase) {
      case 'intro':
        if (this.phaseTime > T.intro) this.go('brawl');
        break;
      case 'brawl':
        if (this.hint && this.phaseTime > T.hintTime) {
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
          this.pose('fist');
        }
        // the fist rises high and swells; the roof trembles
        const k = Math.min(1, this.phaseTime / T.windup);
        this.fist.setScale(1 + T.lastCallSwell * k);
        this.fist.y = this.hoverY - T.lastCallRise * k;
        this.fistX += (this.bar.x - this.fistX) * Math.min(1, dt * 4);
        this.h.cam.shake(0.05 + 0.2 * k);
        if ((this.phaseTime > T.lastCallWait && this.h.input.pressed('mini')) || this.phaseTime > T.windup + T.lastCallTimeout) this.go('finale');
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
    this.fistX = Phaser.Math.Clamp(this.fistX + this.fistVx * dt, this.stage.left + 6, this.stage.right - 6);

    if (this.phase === 'brawl' && this.fistState === 'ready' && input.pressed('mini')) this.smash();
    this.fistT += dt;
    if (this.fistState === 'down' && this.fistT > T.downTime) {
      this.fistState = 'rising';
      this.fistT = 0;
    }
    if (this.fistState === 'rising') {
      const k = Math.min(1, this.fistT / this.riseTime);
      this.fist.y = Math.round(this.roofY + (this.hoverY - this.roofY) * k);
      if (k >= 1) {
        this.fistState = 'ready';
        this.pose('open');
      }
    } else if (this.fistState === 'ready' && this.phase !== 'lastcall' && this.phase !== 'finale' && this.phaseTime > 0.5) {
      this.fist.y = this.hoverY + (Math.floor(this.h.scene.time.now / 260) % 2); // hovering bob
    }
    this.fist.x = Math.round(this.fistX);
    this.shadow.x = Math.round(this.fistX);
    // the shadow tightens as the fist comes down
    const h = Math.max(0, Math.min(1, (this.roofY - this.fist.y) / (T.hover + 30)));
    const sw = this.custom ? this.fist.width / 28 : 1;
    // follows the fist's alpha, so it fades out with it when the set is struck
    this.shadow.setScale((1.1 - 0.4 * h) * sw, 1).setAlpha((0.5 - 0.25 * h) * this.fist.alpha);
  }

  private smash() {
    const { fx, sfx, cam, hitStop, popups, events, scene } = this.h;
    this.fistState = 'down';
    this.fistT = 0;
    this.pose('fist');
    scene.tweens.add({ targets: this.fist, y: this.roofY + 2, duration: 50 });
    const x = this.fistX;
    scene.time.delayedCall(50, () => {
      if (this.done) return;
      const R = this.reachR;
      // patrons still in mid-leap are over the fist: they can't be hit yet
      const hits = this.runners.filter((r) => r.leap < 0 && Math.abs(r.sprite.x - x) <= R);
      if (this.runners.some((r) => r.leap >= 0 && Math.abs(r.sprite.x - x) <= R + 6)) popups.text('TOO HIGH!', x, this.roofY - 30, P.silver, 1, 10);
      // whoever was cowering under there, and the furniture: for show (no points)
      const extras = this.stage.takeCowering(x, R + T.extraPad);
      sfx.play('punch', { x });
      cam.shake(hits.length ? 0.4 : 0.25);
      fx.dust(x, this.roofY, 6, 10, 14);
      this.stage.breakNear(x, R + T.propPad, fx);
      for (const s of extras) {
        this.squish(s.x);
        s.destroy();
      }
      if (extras.length) events.emitT('kill', extras.length, false);
      if (!hits.length) {
        this.riseTime = T.riseMiss;
        if (!extras.length) popups.text('WHIFF!', x, this.roofY - 12, P.silver, 1, 10);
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
      events.emitT('kill', hits.length, false);
      events.emitT('score', Score.squish * 3 * hits.length, x, this.roofY - 24);
      popups.word('squish', x, this.roofY - 14, P.yellow);
      popups.text(`${this.squished}/${T.goal}`, x, this.roofY - 24, P.white, 1, 10);
      if (hits.length > 1) cam.lensHit(0.3);
    });
    this.riseTime = T.riseMiss;
  }

  private squish(x: number) {
    const { fx, sfx } = this.h;
    const y = this.roofY;
    fx.squish(x, y);
    fx.blood(x, y - 2, 40, 170, 0, 1.4);
    fx.gibs(x, y - 3, (Math.random() * 5) | 0, 0, 120);
    sfx.play('splat', { x, rate: 0.9 + Math.random() * 0.3 });
  }

  // ------------------------------------------------------------------ runners

  /** Someone loses their nerve and bolts out of the door, left or right. */
  private spawn() {
    const { scene, sfx, popups } = this.h;
    this.spawnIn = this.gap;
    this.gap = Math.max(T.minGap, this.gap * T.accel);
    this.speed = Math.min(T.maxSpeed, this.speed + T.speedStep);
    const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const sprite = scene.add
      .sprite(this.stage.doorX, this.roofY, `civ${v}`)
      .setOrigin(0.5, 1)
      .setDepth(Depth.props + 3)
      .setScale(T.setScale)
      .setFlipX(dir < 0)
      .play(`civ${v}_panic`);
    // dives out of the door sideways: untouchable in the air (no camping on the door)
    this.runners.push({ sprite, dir, speed: this.speed * (1 - T.speedSpread + Math.random() * T.speedSpread * 2), leap: 0 });
    if (Math.random() < 0.5) popups.word('scream', sprite.x, this.roofY - 22, P.white);
    sfx.play('tick', { rate: 1.3 });
  }

  private updateRunners(dt: number) {
    for (const r of [...this.runners]) {
      if (r.leap >= 0) {
        r.leap += dt;
        const k = Math.min(1, r.leap / T.leapTime);
        r.sprite.x = this.stage.doorX + r.dir * T.leapDist * k;
        r.sprite.y = Math.round(this.roofY - 4 * T.leapHeight * k * (1 - k));
        r.sprite.setAngle(r.dir * 25 * Math.sin(k * Math.PI));
        if (k >= 1) {
          r.leap = -1;
          r.sprite.setY(this.roofY).setAngle(0);
          this.h.fx.dust(r.sprite.x, this.roofY, 2, 3, 6);
        }
        continue;
      }
      r.sprite.x += r.dir * r.speed * dt;
      const out = r.dir < 0 ? r.sprite.x <= this.stage.left + 1 : r.sprite.x >= this.stage.right - 1;
      if (out) this.escape(r);
    }
  }

  /** Over the edge, down the gap between the buildings! (Counts as escaped.) */
  private escape(r: Runner) {
    const { scene, sfx, popups } = this.h;
    this.runners.splice(this.runners.indexOf(r), 1);
    this.escaped++;
    sfx.play('miss');
    popups.text('ESCAPED!', r.sprite.x, this.roofY - 18, P.silver, 1, 12);
    r.sprite.play(`${r.sprite.texture.key}_fall`);
    scene.tweens.add({
      targets: r.sprite,
      x: r.sprite.x + r.dir * (T.gap / 2 + 2),
      y: this.roofY + GAME_HEIGHT,
      duration: 1100,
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
    r.leap = -1;
    r.sprite.setY(this.roofY).setAngle(0);
    r.sprite.play(`${r.sprite.texture.key}_cower`);
    this.stage.cowering.push(r.sprite);
  }

  // ------------------------------------------------------------------ endings

  /** The payoff: one colossal smash, the bar is obliterated and the building folds. */
  cheatWin() {
    if (this.phase === 'finale') return;
    this.squished = Math.max(this.squished, T.goal);
    for (const r of this.runners) r.sprite.destroy();
    this.runners.length = 0;
    this.go('finale');
  }

  private closingTime() {
    const { scene, fx, sfx, cam, hitStop, events, destruction, popups } = this.h;
    this.won = true;
    const x = this.bar.x;
    const y = this.roofY;
    const st = this.stage;
    this.runners.length = 0;
    this.pose('fist');
    scene.tweens.add({ targets: this.fist, y: y + 4, duration: 60 });
    scene.time.delayedCall(60, () => {
      sfx.play('boom', { x });
      sfx.play('rumble', { x });
      hitStop.trigger(8);
      cam.shake(1);
      cam.lensHit(1);
      scene.cameras.main.flash(140, 255, 255, 255);
      // everyone still up here, everything still standing
      const n = st.cowering.length;
      for (const s of st.cowering) {
        fx.bloodFountain(s.x, y - 2, 700);
        fx.gibs(s.x, y - 3, (Math.random() * 5) | 0, s.x < x ? -0.6 : 0.6, 240);
      }
      st.wreck(fx);
      const w = st.right - st.left;
      for (let i = 0; i < 14; i++) {
        const px = st.left + Math.random() * w;
        const side = px < x ? -1 : 1;
        fx.glass(px, y - 4, 8);
        fx.debris(px, y - 2, [P.brickDark, P.concrete, P.steel, P.white, P.orange], 10, 260, side * 0.5);
        fx.blood(px, y - 3, 30, 260, side * 0.9, 1.1); // sprayed at the towers
        fx.bloodFountain(px, y - 1, 500);
      }
      // big wet smears straight onto the towers
      for (const t of st.towers) {
        const tx = t === st.towers[0] ? t.right - 6 : t.x + 6;
        for (let k = 0; k < 6; k++) fx.wallSplat(tx + Phaser.Math.Between(-4, 4), y - 6 - Math.random() * 50, 12, 9);
      }
      fx.dustWave(x, y, w, 50);
      const kills = n + T.baseKills;
      events.emitT('kill', kills, false);
      events.emitT('score', T.bonus, x, y - 40);
      popups.text(`${kills} PATRONS PULPED!`, x, y - 44, P.yellow, 1, 16);
      events.emitT('quake', x, y, 300);
      this.banner('CLOSING TIME!', 1, true);
      sfx.play('fanfare');
      News.breaking(scene.registry, 'bar-win');
      // ...and the building goes down under the fist (the set's roof on camera, the real one behind it)
      scene.time.delayedCall(200, () => {
        st.clearRoof();
        destruction.levelBuilding(st.roof, 130);
        this.building.doomed = true;
        destruction.levelBuilding(this.building, 130);
      });
      scene.tweens.add({ targets: this.fist, y: GAME_HEIGHT + 200, delay: 300, duration: 1100, ease: 'Quad.In' });
    });
    this.pullBack(T.pullBackWin * 1000);
  }

  /** Three got away: a frustrated thump, a cracked roof, and that's it. */
  private partyEscapes() {
    const { scene, fx, sfx, cam, destruction } = this.h;
    const x = this.fistX;
    const y = this.roofY;
    for (const r of this.runners) this.panicFreeze(r);
    this.runners.length = 0;
    this.pose('fist');
    scene.tweens.add({ targets: this.fist, y: y + 2, duration: 70 });
    scene.time.delayedCall(70, () => {
      sfx.play('punch', { x });
      cam.shake(0.5);
      fx.dust(x, y, 10, 14, 16);
      destruction.hitRect(x - 12, y, 24, 16, 2, 0);
      this.stage.breakNear(x, 20, fx);
      this.banner('TAB UNPAID...', 0.3);
      News.breaking(scene.registry, 'bar-fail');
    });
    this.pullBack(T.pullBackFail * 1000);
  }

  /** Strike the set and pull back to the street; she reappears (and poses if she won). */
  private pullBack(delayMs: number) {
    const { scene, cam, monster, fx } = this.h;
    scene.time.delayedCall(delayMs, () => {
      const extra: Phaser.GameObjects.GameObject[] = [this.fist, this.shadow];
      if (this.arm) extra.push(this.arm);
      if (this.face) extra.push(this.face);
      this.stage.strike(fx, extra);
      // the real bar (shown again by the strike): gone with its building, or left in pieces
      if (this.building.leveled) this.bar.clear();
      else this.bar.wreck(null);
      cam.focus({ x: this.bar.x, y: GAME_HEIGHT / 2, zoom: 1, tilt: 0, lens: this.won ? 0.4 : 0 });
      monster.setVisible(true);
      if (this.won) {
        monster.victoryPose(T.poseTime);
        this.victory();
      } else this.defeat();
    });
  }

  private get building() {
    return this.bar.building;
  }

  finish() {
    this.hint?.destroy();
    this.face?.destroy();
    this.fist?.destroy();
    this.arm?.destroy();
    this.shadow?.destroy();
    for (const r of this.runners) r.sprite.destroy();
    this.runners = [];
    this.stage.destroy();
    this.h.monster.setVisible(true);
    if (this.building.leveled) this.bar.clear();
  }
}
