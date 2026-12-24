import * as Phaser from 'phaser';
import { largeLabel } from '../assets/art/shout';
import { GAME_HEIGHT, GAME_WIDTH, RES } from '../config/game';
import { Palette as P } from '../config/palette';
import { Sfx } from '../systems/audio/Sfx';
import { Music } from '../systems/audio/Music';
import { InputMap } from '../systems/Input';
import { pixelView } from '../systems/View';
import { wipe } from './WipeScene';

/** The self-test, one line at a time: text, result, result colour. */
const CHECKS: [string, string, number][] = [
  ['WORK RAM', 'OK', P.monsterLight],
  ['VIDEO RAM', 'OK', P.monsterLight],
  ['SOUND ROM', 'OK', P.monsterLight],
  ['PROGRAM ROM', 'OK', P.monsterLight],
  ['CITY DATA', 'OK', P.monsterLight],
  ['GIANT DNA', 'UNSTABLE', P.bloodLight],
];
/** Timing (ms): between check lines, the colour test, the sign-on screen, then on to the title. */
const T = { line: 240, start: 500, bars: 600, sign: 2600 };
const LEFT = 40;
const TOP = 34;
const ROW = 11;
/** The colour test's bars, left to right. */
const BARS = [P.white, P.yellow, P.monsterLight, P.glassLight, P.pink, P.bloodLight, P.purple, P.navy];

/**
 * Splash (Boot → here → Title): a placeholder arcade boot screen. A board header and a self-test typed out line by
 * line, a flash of colour bars, then the sign-on (title, credit, blinking PRESS START) and a wipe to the title screen.
 * Enter or a click skips it. Code-drawn for now; proper art comes later.
 */
export class SplashScene extends Phaser.Scene {
  private input2!: InputMap;
  private leaving = false;

  constructor() {
    super('Splash');
  }

  create() {
    pixelView(this);
    this.input2 = new InputMap(this);
    this.leaving = false;
    // render the menu theme and the jingles while the board boots
    Music.of(this).prepare('theme', 'boot', 'clear', 'gameover', 'win', 'lose');
    this.cameras.main.setBackgroundColor(P.ink);
    this.input.on('pointerdown', () => this.next());

    const text = (x: number, y: number, s: string, tint: number = P.silver) =>
      this.add.bitmapText(x, y, 'fontPlain', s).setLetterSpacing(-1).setTint(tint);
    text(LEFT, TOP - 18, 'FFF-26 SYSTEM BOARD   REV 1.02', P.white);
    text(LEFT, TOP - 8, '(C) 2026 S.F.BENJAMIN', P.gray);

    // the self-test: dots run out to the result column
    CHECKS.forEach(([what, res, tint], i) => {
      this.time.delayedCall(T.start + i * T.line, () => {
        const y = TOP + 8 + i * ROW;
        text(LEFT, y, `${what} ${'.'.repeat(Math.max(2, 18 - what.length))}`);
        const r = text(LEFT + 112, y, res, tint);
        if (res !== 'OK') this.time.addEvent({ delay: 180, loop: true, callback: () => r.setVisible(!r.visible) });
        Sfx.of(this).play('tick', { vol: 0.4, rate: res === 'OK' ? 1.4 : 0.7 });
      });
    });
    const done = T.start + CHECKS.length * T.line + 400;
    this.time.delayedCall(done, () => this.bars());
    this.time.delayedCall(done + T.bars, () => this.signOn());
    this.time.delayedCall(done + T.bars + T.sign, () => this.next());

    // a scanline over everything: a darker row every other pixel
    for (let y = 0; y < GAME_HEIGHT; y += 2) this.add.image(0, y, '__WHITE').setOrigin(0).setDisplaySize(GAME_WIDTH, 1).setTint(P.ink).setAlpha(0.25).setDepth(10);
  }

  /** The colour test: full-height bars over the boot text. */
  private bars() {
    if (this.leaving) return;
    const w = GAME_WIDTH / BARS.length;
    BARS.forEach((c, i) => this.add.image(Math.round(i * w), 0, '__WHITE').setOrigin(0).setDisplaySize(Math.ceil(w), GAME_HEIGHT).setTint(c).setDepth(5));
    Sfx.of(this).play('select', { vol: 0.5 });
  }

  /** The sign-on: black screen, title, credit, blinking PRESS START. */
  private signOn() {
    if (this.leaving) return;
    this.children.list.filter((o) => o.type !== 'Image' || (o as Phaser.GameObjects.Image).depth !== 10).forEach((o) => o.destroy());
    const mid = GAME_WIDTH / 2;
    Music.of(this).jingle('boot');
    this.add.image(mid, 66, largeLabel(this, 'FORTY-FOOT FURY', 6, P.orange)).setOrigin(0.5, 0).setScale(1 / RES);
    this.add.bitmapText(mid, 100, 'font', 'AN S.F.BENJAMIN GAME').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.silver);
    const press = this.add.bitmapText(mid, 150, 'font', 'PRESS START').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.yellow);
    this.time.addEvent({ delay: 400, loop: true, callback: () => press.setVisible(!press.visible) });
    this.add.bitmapText(mid, GAME_HEIGHT - 14, 'fontPlain', '(C) 2026   ALL RIGHTS RESERVED').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.gray);
  }

  private next() {
    if (this.leaving) return;
    this.leaving = true;
    wipe(this, () => this.scene.start('Title'));
  }

  update() {
    if (this.input2.pressed('start')) this.next();
  }
}
