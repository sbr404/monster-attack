import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { Depth, GAME_HEIGHT, GROUND_Y, Score } from '../config/game';
import { SubwayTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import type { SubwayEntrance } from '../entities/SubwayEntrance';
import type { CamFocus } from '../systems/CameraFx';
import { News } from '../systems/News';
import { BeatTrack, type Beat, type Judgement } from './BeatTrack';
import { MiniGame } from './MiniGame';

type Phase = 'intro' | 'rush' | 'windup' | 'leap' | 'finale';

interface Commuter {
  beat: Beat;
  /** Which foot they run towards (-1 left, 1 right). */
  dir: number;
  sprite: Phaser.GameObjects.Sprite;
  prompt: Phaser.GameObjects.Image;
}

/** Above the giant's legs, so the commuters running out between them stay visible. */
const FRONT = Depth.held + 1;
/**
 * Rush hour at the subway. The giant straddles the stairs; commuters dash out towards
 * one foot or the other, faster and faster: stomp each one. A miss lets a whole crowd
 * escape; two misses and it's over. Clear the rush and the final stomp caves the line in.
 */
export class SubwayRush extends MiniGame {
  override readonly musicLevel = 0;
  readonly title = 'RUSH HOUR!';
  readonly focus: CamFocus;
  private phase: Phase = 'intro';
  private phaseTime = 0;
  private track = new BeatTrack(T.track);
  private commuters: Commuter[] = [];
  private extras: Phaser.GameObjects.GameObject[] = [];
  private hint = false;

  constructor(private entrance: SubwayEntrance) {
    super();
    this.focus = { x: entrance.x, y: GROUND_Y - T.focusLift, zoom: T.zoom, tilt: T.tilt, lens: T.lens };
    this.clearRadius = T.clearRadius;
  }

  protected start() {
    const { monster, scene } = this.h;
    // sandbox: misses never run out
    if (this.sandbox) this.track = new BeatTrack({ ...T.track, lives: Infinity });
    // straddle the stairs: the entrance sits right between her feet
    monster.x = this.entrance.x;
    monster.body.reset(monster.x, monster.y);
    this.showHint('STOMP THEM AS THEY RUN OUT!');
    this.hint = true;
    this.track.onBeat = (b) => this.popUp(b);
    this.track.onJudge = (b, j) => this.judge(b, j);
    this.track.onWhiff = () => this.whiff();
    News.breaking(scene.registry, 'subway-start');
  }

  protected update(dt: number) {
    this.phaseTime += dt;
    const { input } = this.h;
    const pressed = input.pressed('mini');
    this.updateCommuters();
    switch (this.phase) {
      case 'intro':
        if (this.phaseTime > T.intro) this.go('rush');
        break;
      case 'rush':
        if (this.hint && this.phaseTime > T.hintTime) {
          this.showHint(null);
          this.hint = false;
        }
        this.track.update(dt);
        if (pressed) this.track.press();
        if (this.track.over) this.go(this.track.failed ? 'finale' : 'windup');
        break;
      case 'windup': {
        // the giant lifts her foot high; the street holds its breath
        const k = Math.min(1, this.phaseTime / T.windup);
        this.h.monster.squash(1 - 0.15 * k, 1 + 0.25 * k);
        this.h.cam.shake(0.05 + 0.15 * k);
        if (this.phaseTime === dt) {
          this.banner('FINISH IT!', 0.7);
          News.breaking(this.h.scene.registry, 'subway-windup');
          this.h.sfx.play('power', { x: this.entrance.x });
        }
        if (pressed || this.phaseTime > T.windup + T.windupTimeout) this.leap();
        break;
      }
      case 'leap':
        // up out of the picture... and down on the entrance (the slam lands the finale)
        break;
      case 'finale':
        if (this.phaseTime === dt) {
          if (this.track.failed) this.derailed();
          else this.cavein();
        }
        if (this.phaseTime > T.outro) this.done = true;
        break;
    }
  }

  cheatWin() {
    if (this.phase === 'finale') return;
    this.track.misses = 0;
    for (const b of this.track.beats) if (b.result === null) {
      b.result = 'perfect';
      this.track.perfects++;
    }
    this.go('finale');
  }

  /** The finale came from the leap (no extra stomp on the landing). */
  private slammed = false;

  /** The win: she leaps up out of the picture and slams down on the entrance. */
  private leap() {
    this.go('leap');
    this.slammed = true;
    this.h.monster.minigameSlam(T.slamHeight, T.slamRise, T.slamHang, T.slamDrop, () => this.phase === 'leap' && this.go('finale'));
  }

  private go(p: Phase) {
    this.phase = p;
    this.phaseTime = 0;
  }

  /** The prompt bubble rides above its commuter and flashes. */
  private updateCommuters() {
    const lit = Math.floor(this.h.scene.time.now / 90) % 2 === 0;
    for (const c of this.commuters) {
      c.prompt.setPosition(Math.round(c.sprite.x), GROUND_Y - 20);
      c.prompt.setFrame(Assets.frame('prompt', lit ? 'keyLit' : 'key'));
    }
  }

  private civSprite(x: number, y: number) {
    const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
    return this.h.scene.add.sprite(x, y, `civ${v}`).setOrigin(0.5, 1).setDepth(FRONT).play(`civ${v}_panic`);
  }

  /** A commuter pops up the stairs and dashes for daylight under one of her feet. */
  private popUp(beat: Beat) {
    const { scene, sfx, monster } = this.h;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const sprite = this.civSprite(this.entrance.x, GROUND_Y + 8).setFlipX(dir < 0);
    scene.tweens.add({ targets: sprite, y: GROUND_Y, duration: 70 });
    scene.tweens.add({
      targets: sprite,
      x: this.entrance.x + dir * T.runOut * monster.size,
      delay: 70,
      duration: Math.max(80, beat.window * 450),
    });
    const prompt = scene.add
      .image(this.entrance.x, GROUND_Y - 20, 'prompt', Assets.frame('prompt', 'key'))
      .setOrigin(0.5, 1)
      .setDepth(Depth.popups)
      .setScale(2);
    scene.time.delayedCall(60, () => prompt.active && prompt.setScale(1));
    this.commuters.push({ beat, dir, sprite, prompt });
    sfx.play('tick', { rate: 1 + beat.index * 0.04 });
  }

  /** Stomped with nobody there: a stumble (the button locks for a moment). */
  private whiff() {
    const { monster, popups } = this.h;
    monster.minigameStomp(0.25);
    popups.text('WHIFF!', this.entrance.x, GROUND_Y - 30, P.silver, 1, 10);
  }

  private judge(beat: Beat, j: Judgement) {
    const { monster, popups, fx, sfx, events, scene, cam } = this.h;
    const c = this.commuters.find((k) => k.beat === beat);
    if (c) {
      c.prompt.destroy();
      this.commuters.splice(this.commuters.indexOf(c), 1);
    }
    const x = c?.sprite.x ?? this.entrance.x;
    if (j === 'miss') {
      sfx.play('miss');
      popups.text('MISSED!', x, GROUND_Y - 30, P.silver, 1, 12);
      if (c) this.runAway(c.sprite, c.dir);
      if (this.track.failed) return;
      this.flood();
      const last = this.track.misses === T.track.lives - 1;
      if (last) this.banner('LAST CHANCE!', 0.6);
      News.breaking(scene.registry, last ? 'subway-last' : 'subway-miss');
      return;
    }
    // squish: the foot on their side comes down on them
    if (c) monster.facing = c.dir;
    monster.minigameStomp(j === 'perfect' ? 0.8 : 0.5);
    c?.sprite.destroy();
    fx.squish(x, GROUND_Y);
    fx.blood(x, GROUND_Y - 3, j === 'perfect' ? 50 : 30, 170, 0, 1.3);
    if (j === 'perfect') {
      fx.gibs(x, GROUND_Y - 4, (Math.random() * 5) | 0, 0, 140);
      cam.lensHit(0.25);
    }
    sfx.play(j);
    this.showJudge(j === 'perfect');
    events.emitT('kill', 1, false);
    events.emitT('score', j === 'perfect' ? Score.squish * 3 : Score.squish * 2, x, GROUND_Y - 38);
  }

  private runAway(s: Phaser.GameObjects.Sprite, dir: number, speed = T.runAwaySpeed) {
    s.setFlipX(dir < 0);
    const dist = 140 + Math.random() * 60;
    this.h.scene.tweens.add({
      targets: s,
      x: s.x + dir * dist,
      duration: (dist / speed) * 1000,
      onComplete: () => s.destroy(),
    });
  }

  /** A miss: the doors burst open and a crowd pours out of the stairs, unharmed. */
  private flood() {
    const { scene, popups, sfx } = this.h;
    popups.word('scream', this.entrance.x, GROUND_Y - 40);
    for (let i = 0; i < T.floodCount; i++) {
      scene.time.delayedCall(i * 45, () => {
        if (this.done) return;
        const s = this.civSprite(this.entrance.x + Phaser.Math.Between(-6, 6), GROUND_Y + 8);
        this.extras.push(s);
        scene.tweens.add({ targets: s, y: GROUND_Y, duration: 60 });
        this.runAway(s, i % 2 ? -1 : 1, T.floodSpeed + Math.random() * T.floodSpread);
        if (i % 4 === 0) sfx.play('scream', { x: this.entrance.x, rate: 1.2 + Math.random() * 0.4, vol: 0.5 });
      });
    }
  }

  /** Two misses: a feeble stomp, a cracked entrance, everyone else got away. */
  private derailed() {
    const { monster, fx, sfx, cam, events, scene } = this.h;
    const ex = this.entrance.x;
    this.flood();
    monster.minigameStomp(0.6);
    sfx.play('boom', { x: ex, vol: 0.6 });
    cam.shake(0.5);
    this.entrance.wreck();
    fx.dustWave(ex, GROUND_Y, 60, 30);
    fx.debris(ex, GROUND_Y - 2, [P.concrete, P.concreteDark, P.slate], 10, 150);
    const t = this.track;
    events.emitT('kill', T.failKills + t.perfects * 5, false);
    events.emitT('score', Math.floor(T.bonus / 5), ex, GROUND_Y - 70);
    this.banner('DERAILED...', 0.3);
    News.breaking(scene.registry, 'subway-fail');
    scene.time.delayedCall(700, () => this.defeat());
  }

  /** The payoff: one thunderous stomp and the whole line implodes under the street. */
  private cavein() {
    const { monster, fx, sfx, cam, hitStop, events, destruction, scene, popups } = this.h;
    const ex = this.entrance.x;
    const reg = scene.registry;
    if (!this.slammed) monster.minigameStomp(1);
    monster.squash(1.4, 0.7);
    sfx.play('boom', { x: ex });
    sfx.play('rumble', { x: ex });
    hitStop.trigger(8);
    cam.shake(1);
    cam.lensHit(1);
    scene.cameras.main.flash(140, 255, 255, 255);
    this.entrance.wreck();
    fx.dustWave(ex, GROUND_Y, 160, 70);
    events.emitT('quake', ex, GROUND_Y, 500);

    // the street keeps heaving for seconds
    scene.time.addEvent({ delay: 110, repeat: 22, callback: () => cam.shake(0.35) });

    // the tunnel caves in outward from the entrance: geysers of blood, bones and rubble
    const debrisColors = [P.concrete, P.concreteDark, P.slate, P.steel];
    for (let i = 0; i < T.caveSteps; i++) {
      scene.time.delayedCall(i * 90, () => {
        for (const side of i === 0 ? [0] : [-1, 1]) {
          const x = ex + side * i * T.caveSpacing;
          fx.debris(x, GROUND_Y - 2, debrisColors, 14, 260);
          fx.bloodFountain(x, GROUND_Y - 2, 900);
          fx.tinyPeople(x, GROUND_Y - 4, 3, 6);
          fx.dust(x, GROUND_Y, 8, 10, 70);
          destruction.hitRect(x - 10, GROUND_Y - 24, 20, 24, 3, 0);
        }
        cam.shake(0.3);
        if (i % 2 === 0) sfx.play('crumble', { x: ex + (Math.random() * 2 - 1) * i * T.caveSpacing });
      });
    }
    // aftershocks: geysers erupt all over the close-up for two seconds
    for (let k = 0; k < 18; k++) {
      scene.time.delayedCall(500 + k * 110, () => {
        const x = ex + Phaser.Math.Between(-110, 110);
        fx.bloodFountain(x, GROUND_Y - 1, 600);
        fx.gibs(x, GROUND_Y - 3, k % 5, 0, 220);
        fx.spitBones(x, GROUND_Y - 3, Math.random() < 0.5 ? -1 : 1);
        fx.debris(x, GROUND_Y - 2, debrisColors, 8, 240);
        fx.dust(x, GROUND_Y, 5, 8, 60);
        if (k % 3 === 0) sfx.play('splat', { x, rate: 0.8 + Math.random() * 0.4 });
      });
    }

    const t = this.track;
    const n = T.baseKills + t.perfects * T.perfectKills + t.goods * T.goodKills;
    events.emitT('kill', n, false);
    events.emitT('score', T.bonus + t.perfects * T.perfectBonus, ex, GROUND_Y - 70);
    scene.time.delayedCall(200, () => {
      this.banner('SUBWAY SMASHED!', 1, true);
      sfx.play('fanfare');
      popups.comment(`${n} COMMUTERS FLATTENED!`, ex, GROUND_Y - 66);
      popups.text(`${t.perfects} PERFECT  ${t.goods} GOOD`, ex, GROUND_Y - 52, P.white, 1, 16);
    });
    // the newsroom loses it
    scene.time.delayedCall(250, () => News.breaking(reg, 'subway-win'));
    // the camera pulls back and she strikes a pose in the dust
    scene.time.delayedCall(T.pullBack * 1000, () => {
      cam.focus({ x: ex, y: GAME_HEIGHT / 2, zoom: 1, tilt: 0, lens: 0.4 });
      monster.victoryPose(T.poseTime);
      this.victory();
    });
  }

  finish() {
    this.showHint(null);
    for (const c of this.commuters) {
      c.sprite.destroy();
      c.prompt.destroy();
    }
    this.commuters = [];
    for (const e of this.extras) e.destroy();
    this.extras = [];
  }
}
