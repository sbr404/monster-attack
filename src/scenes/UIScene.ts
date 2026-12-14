import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { getCharacter } from '../config/characters';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { Sfx } from '../systems/audio/Sfx';
import type { Announcement } from '../systems/ComboSystem';
import { Palette as P } from '../config/palette';

/** HUD overlay: HP bar, score and kill / eaten counters. Runs on its own camera, so it never shakes. */
export class UIScene extends Phaser.Scene {
  private fill!: Phaser.GameObjects.Image;
  private score!: Phaser.GameObjects.BitmapText;
  private shownScore = 0;
  private counts!: Phaser.GameObjects.BitmapText;
  private superText!: Phaser.GameObjects.BitmapText;
  private maxHp = 100;
  private debug!: Phaser.GameObjects.BitmapText;
  private comboText!: Phaser.GameObjects.BitmapText;
  private comboBar!: Phaser.GameObjects.Image;
  private bars: Phaser.GameObjects.Image[] = [];
  private showDebug = false;

  constructor() {
    super('UI');
  }

  create() {
    this.shownScore = 0;
    this.add.image(6, 12, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0);
    this.fill = this.add.image(8, 14, 'ui', Assets.frame('ui', 'hpFill')).setOrigin(0);
    const def = getCharacter(this.registry.get('character'));
    this.maxHp = def.tuning.maxHp;
    this.add.bitmapText(6, 4, 'font', def.name).setLetterSpacing(-1).setTint(def.nameColor);
    this.score = this.add.bitmapText(GAME_WIDTH - 6, 4, 'font', '0').setOrigin(1, 0).setLetterSpacing(-1).setScale(2);
    this.superText = this.add.bitmapText(6, 22, 'font', '').setLetterSpacing(-1);
    this.counts = this.add.bitmapText(GAME_WIDTH - 6, 21, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.bloodLight);
    this.comboText = this.add.bitmapText(GAME_WIDTH - 6, 30, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.yellow);
    this.comboBar = this.add.image(GAME_WIDTH - 6, 39, 'ui', Assets.frame('ui', 'hpFillLow')).setOrigin(1, 0).setScale(0.5, 0.5);
    // mini-game letterbox bars (registry 'cinematic')
    for (const y of [0, GAME_HEIGHT - 18]) {
      this.bars.push(this.add.image(0, y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(GAME_WIDTH, 18).setTint(P.ink).setTintMode(Phaser.TintModes.FILL).setVisible(false).setDepth(-1));
    }
    this.registry.events.on('changedata-announce', this.onAnnounce, this);
    this.registry.events.on('changedata-commentary', this.onComment, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata-announce', this.onAnnounce, this);
      this.registry.events.off('changedata-commentary', this.onComment, this);
    });
    this.input.keyboard?.on('keydown-M', () => {
      const muted = Sfx.of(this).toggleMute();
      const t = this.add.bitmapText(GAME_WIDTH / 2, 40, 'font', muted ? 'SOUND OFF' : 'SOUND ON').setOrigin(0.5).setLetterSpacing(-1);
      this.time.delayedCall(900, () => t.destroy());
    });
    this.debug = this.add.bitmapText(GAME_WIDTH - 6, 44, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.silver);
    this.input.keyboard?.on('keydown-F1', () => (this.showDebug = !this.showDebug));
  }

  update() {
    const hp = Phaser.Math.Clamp(this.registry.get('hp') ?? 0, 0, this.maxHp);
    const ratio = hp / this.maxHp;
    const low = ratio < 0.3;
    this.fill.setFrame(Assets.frame('ui', low ? 'hpFillLow' : 'hpFill'));
    this.fill.setCrop(0, 0, Math.round(68 * ratio), 4);
    // low HP: the bar flashes
    this.fill.setVisible(!low || Math.floor(this.time.now / 150) % 2 === 0);

    const target: number = this.registry.get('score') ?? 0;
    if (this.shownScore < target) this.shownScore = Math.min(target, this.shownScore + Math.max(1, Math.ceil((target - this.shownScore) * 0.15)));
    this.score.setText(String(this.shownScore));

    const sc: number = this.registry.get('super') ?? 0;
    const sm: number = this.registry.get('superMax') ?? 1;
    if (sc >= sm) {
      this.superText.setText('SUPER READY! PRESS Q').setTint(P.yellow);
      this.superText.setVisible(Math.floor(this.time.now / 250) % 2 === 0);
    } else {
      const bars = Math.floor((sc / sm) * 10);
      this.superText.setText(`SUPER ${'#'.repeat(bars)}${'-'.repeat(10 - bars)}`).setTint(P.silver).setVisible(true);
    }
    const combo: number = this.registry.get('combo') ?? 0;
    const ct: number = this.registry.get('comboT') ?? 0;
    this.comboText.setText(combo >= 3 ? `COMBO X${combo}` : '');
    this.comboBar.setVisible(combo >= 3).setCrop(68 - Math.round(68 * ct), 0, Math.round(68 * ct), 4);
    const cine = !!this.registry.get('cinematic');
    for (const b of this.bars) b.setVisible(cine);
    this.counts.setText(`KILLED ${this.registry.get('kills') ?? 0}  EATEN ${this.registry.get('eaten') ?? 0}`);
    this.debug.setText(this.showDebug ? `FPS ${Math.round(this.game.loop.actualFps)}  P ${this.registry.get('particles') ?? 0}` : '');
  }

  private commentLine: Phaser.GameObjects.BitmapText | null = null;

  /** Live commentary: a shaky line in the lower letterbox bar, replaced by the next one. */
  private onComment(_parent: unknown, a: Announcement) {
    if (!a) return;
    this.commentLine?.destroy();
    const y = GAME_HEIGHT - 9;
    const t = this.add
      .bitmapText(GAME_WIDTH / 2, y, 'font', a.text)
      .setOrigin(0.5)
      .setLetterSpacing(-1)
      .setScale(a.weight >= 0.75 ? 2 : 1)
      .setTint(a.weight >= 0.75 ? P.yellow : P.white)
      .setDepth(1);
    this.commentLine = t;
    const shake = a.weight * 2;
    const jitter = this.time.addEvent({
      delay: 50,
      loop: true,
      callback: () => {
        t.x = GAME_WIDTH / 2 + Math.round((Math.random() * 2 - 1) * shake);
        t.y = y + Math.round((Math.random() * 2 - 1) * shake * 0.5);
      },
    });
    this.time.delayedCall(1600, () => {
      jitter.remove();
      if (this.commentLine === t) this.commentLine = null;
      t.destroy();
    });
  }

  /** Commentator banner: slams in big, wobbles, fades. */
  private onAnnounce(_parent: unknown, a: Announcement) {
    if (!a) return;
    if (a.big) return this.bigBanner(a);
    const big = a.weight >= 0.5 ? 3 : 2;
    const t = this.add
      .bitmapText(GAME_WIDTH / 2, 62, 'font', a.text)
      .setOrigin(0.5)
      .setLetterSpacing(-1)
      .setScale(big + 2)
      .setTint(a.weight >= 0.75 ? P.bloodLight : a.weight >= 0.4 ? P.orange : P.yellow);
    // slam in: integer scale steps
    this.time.delayedCall(50, () => t.setScale(big + 1));
    this.time.delayedCall(100, () => t.setScale(big));
    const wobble = this.time.addEvent({ delay: 90, loop: true, callback: () => (t.y = 62 + (t.y === 62 ? -1 : 0)) });
    this.time.delayedCall(900 + a.weight * 900, () => {
      wobble.remove();
      this.tweens.add({ targets: t, alpha: 0, y: 52, duration: 250, onComplete: () => t.destroy() });
    });
  }

  /** A huge victory slab: a blood-red band slams across the screen with the text on it. */
  private bigBanner(a: Announcement) {
    const y = 50;
    const band = this.add
      .image(0, y - 22, 'ui', Assets.frame('ui', 'hpFrame'))
      .setOrigin(0)
      .setDisplaySize(GAME_WIDTH, 44)
      .setTint(P.blood)
      .setTintMode(Phaser.TintModes.FILL);
    const edge = [y - 24, y + 22].map((ey) =>
      this.add.image(0, ey, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(GAME_WIDTH, 2).setTint(P.yellow).setTintMode(Phaser.TintModes.FILL),
    );
    const shadow = this.add.bitmapText(GAME_WIDTH / 2 + 2, y + 2, 'font', a.text).setOrigin(0.5).setLetterSpacing(-1).setScale(6).setTint(P.ink);
    const t = this.add.bitmapText(GAME_WIDTH / 2, y, 'font', a.text).setOrigin(0.5).setLetterSpacing(-1).setScale(6).setTint(P.yellow);
    for (const [k, s] of [[60, 5], [120, 4]] as const) {
      this.time.delayedCall(k, () => {
        t.setScale(s);
        shadow.setScale(s);
      });
    }
    // flashes between yellow and white and judders while the street explodes
    let flash = false;
    const pulse = this.time.addEvent({
      delay: 80,
      loop: true,
      callback: () => {
        flash = !flash;
        t.setTint(flash ? P.white : P.yellow);
        const ox = Math.round((Math.random() * 2 - 1) * 2);
        const oy = Math.round((Math.random() * 2 - 1) * 2);
        t.setPosition(GAME_WIDTH / 2 + ox, y + oy);
        shadow.setPosition(GAME_WIDTH / 2 + 2 + ox, y + 2 + oy);
      },
    });
    const all = [band, ...edge, shadow, t];
    this.time.delayedCall(2200, () => {
      pulse.remove();
      this.tweens.add({ targets: all, alpha: 0, duration: 300, onComplete: () => all.forEach((o) => o.destroy()) });
    });
  }
}
