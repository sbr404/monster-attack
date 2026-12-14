import * as Phaser from 'phaser';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { Depth, GROUND_Y, Score, SubwayTuning as T } from '../config/game';
import { Palette as P } from '../config/palette';
import type { SubwayEntrance } from '../entities/SubwayEntrance';
import type { CamFocus } from '../systems/CameraFx';
import { BeatTrack, type Beat, type Judgement } from './BeatTrack';
import { MiniGame } from './MiniGame';

type Phase = 'intro' | 'rush' | 'windup' | 'finale' | 'outro';

interface Commuter {
  beat: Beat;
  sprite: Phaser.GameObjects.Sprite;
  prompt: Phaser.GameObjects.BitmapText;
}

/**
 * Rush hour at the subway: commuters pop up the stairs faster and faster, stomp each
 * one as it appears. Clear the rush and the final stomp caves the whole line in.
 */
export class SubwayRush extends MiniGame {
  readonly title = 'RUSH HOUR!';
  readonly focus: CamFocus;
  private phase: Phase = 'intro';
  private phaseTime = 0;
  private track = new BeatTrack(T.track);
  private commuters: Commuter[] = [];
  private hint: Phaser.GameObjects.BitmapText | null = null;

  constructor(private entrance: SubwayEntrance) {
    super();
    this.focus = { x: entrance.x, y: GROUND_Y - 44, zoom: 2 };
  }

  protected start() {
    const { monster, scene } = this.h;
    // plant the stomping foot right over the stairs
    const footOffset = monster.facing * 6 * monster.size;
    monster.x = this.entrance.x - footOffset;
    monster.body.reset(monster.x, monster.y);
    this.hint = scene.add
      .bitmapText(this.entrance.x, GROUND_Y - 78, 'font', 'STOMP THEM AS THEY COME UP!  [F]')
      .setOrigin(0.5)
      .setLetterSpacing(-1)
      .setDepth(Depth.popups);
    this.track.onBeat = (b) => this.popUp(b);
    this.track.onJudge = (b, j) => this.judge(b, j);
  }

  protected update(dt: number) {
    this.phaseTime += dt;
    const { input } = this.h;
    const pressed = input.pressed('stomp') || input.pressed('punch') || input.pressed('jump');
    switch (this.phase) {
      case 'intro':
        if (this.phaseTime > T.intro) this.go('rush');
        break;
      case 'rush':
        if (this.hint && this.phaseTime > 1.6) {
          this.hint.destroy();
          this.hint = null;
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
          this.h.sfx.play('power', { x: this.entrance.x });
        }
        if (pressed || this.phaseTime > T.windup + 1.2) this.go('finale');
        break;
      }
      case 'finale':
        if (this.phaseTime === dt) this.cavein(!this.track.failed);
        if (this.phaseTime > T.outro) this.done = true;
        break;
    }
  }

  private go(p: Phase) {
    this.phase = p;
    this.phaseTime = 0;
  }

  /** A commuter pops up the stairs: the window to stomp them is open. */
  private popUp(beat: Beat) {
    const { scene, sfx } = this.h;
    const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
    const x = this.entrance.x + Phaser.Math.Between(-9, 9);
    const sprite = scene.add.sprite(x, GROUND_Y + 6, `civ${v}`).setOrigin(0.5, 1).setDepth(Depth.civilians).play(`civ${v}_panic`);
    scene.tweens.add({ targets: sprite, y: GROUND_Y, duration: 70 });
    const prompt = scene.add.bitmapText(x, GROUND_Y - 20, 'font', 'F!').setOrigin(0.5).setLetterSpacing(-1).setTint(P.yellow).setDepth(Depth.popups);
    this.commuters.push({ beat, sprite, prompt });
    sfx.play('tick', { rate: 1 + beat.index * 0.04 });
  }

  private judge(beat: Beat | null, j: Judgement) {
    const { monster, popups, fx, sfx, events, scene } = this.h;
    const c = beat ? this.commuters.find((k) => k.beat === beat) : null;
    if (c) {
      c.prompt.destroy();
      this.commuters.splice(this.commuters.indexOf(c), 1);
    }
    const x = c?.sprite.x ?? this.entrance.x;
    if (j === 'miss') {
      sfx.play('miss');
      popups.text('MISS!', x, GROUND_Y - 26, P.silver, 1, 10);
      if (c) {
        // got away!
        const dir = Math.random() < 0.5 ? -1 : 1;
        c.sprite.setFlipX(dir < 0);
        scene.tweens.add({ targets: c.sprite, x: c.sprite.x + dir * 90, alpha: 0, duration: 700, onComplete: () => c.sprite.destroy() });
      } else {
        monster.minigameStomp(0.3); // stomped thin air
      }
      return;
    }
    // squish
    monster.minigameStomp(j === 'perfect' ? 0.8 : 0.5);
    c?.sprite.destroy();
    fx.squish(x, GROUND_Y);
    fx.blood(x, GROUND_Y - 3, j === 'perfect' ? 50 : 30, 170, 0, 1.3);
    if (j === 'perfect') fx.gibs(x, GROUND_Y - 4, (Math.random() * 5) | 0, 0, 140);
    sfx.play(j);
    popups.text(j === 'perfect' ? 'PERFECT!' : 'GOOD!', x, GROUND_Y - 28, j === 'perfect' ? P.yellow : P.white, 1, 12);
    events.emitT('kill', 1, false);
    events.emitT('score', j === 'perfect' ? Score.squish * 3 : Score.squish * 2, x, GROUND_Y - 36);
  }

  /** The payoff: one thunderous stomp and the line collapses under the street. */
  private cavein(success: boolean) {
    const { monster, fx, sfx, cam, hitStop, events, destruction, scene, popups } = this.h;
    const ex = this.entrance.x;
    monster.minigameStomp(1);
    monster.squash(1.4, 0.7);
    sfx.play('boom', { x: ex });
    hitStop.trigger(success ? 8 : 4);
    cam.shake(1);
    if (success) scene.cameras.main.flash(120, 255, 255, 255);
    this.entrance.wreck();
    fx.dustWave(ex, GROUND_Y, 120, 60);
    events.emitT('quake', ex, GROUND_Y, 400);

    // the tunnel caves in outward from the entrance, geysers of commuters out of every vent
    const steps = success ? T.caveSteps : 3;
    for (let i = 0; i < steps; i++) {
      scene.time.delayedCall(i * 90, () => {
        for (const side of i === 0 ? [0] : [-1, 1]) {
          const x = ex + side * i * T.caveSpacing;
          fx.debris(x, GROUND_Y - 2, [P.concrete, P.concreteDark, P.slate], 8, 170);
          fx.bloodFountain(x, GROUND_Y - 2, success ? 700 : 300);
          fx.tinyPeople(x, GROUND_Y - 4, success ? 3 : 1, 6);
          fx.dust(x, GROUND_Y, 4, 8, 30);
          destruction.hitRect(x - 10, GROUND_Y - 24, 20, 24, success ? 3 : 1, 0);
        }
        cam.shake(0.3);
      });
    }

    const t = this.track;
    const n = success ? T.baseKills + t.perfects * T.perfectKills + t.goods * T.goodKills : T.failKills + t.perfects * 5;
    events.emitT('kill', n, false);
    events.emitT('score', success ? T.bonus + t.perfects * T.perfectBonus : Math.floor(T.bonus / 5), ex, GROUND_Y - 70);
    if (success) {
      this.banner('SUBWAY SMASHED!', 0.9);
      popups.text(`${n} COMMUTERS FLATTENED!`, ex, GROUND_Y - 60, P.yellow, 1, 16);
      popups.text(`${t.perfects} PERFECT  ${t.goods} GOOD`, ex, GROUND_Y - 50, P.white, 1, 16);
    } else {
      this.banner('DERAILED...', 0.3);
    }
  }

  finish() {
    this.hint?.destroy();
    for (const c of this.commuters) {
      c.sprite.destroy();
      c.prompt.destroy();
    }
    this.commuters = [];
  }
}
