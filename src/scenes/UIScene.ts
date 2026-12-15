import * as Phaser from 'phaser';
import type { TitleCard } from '../systems/Cutscene';
import { Assets } from '../assets/AssetLoader';
import { makeShout } from '../assets/art/shout';
import { getCharacter } from '../config/characters';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { News, type NewsItem } from '../systems/News';
import { Sfx } from '../systems/audio/Sfx';
import type { Announcement } from '../systems/ComboSystem';
import { Palette as P } from '../config/palette';

/** HUD overlay: HP bar, score and kill / eaten counters. Runs on its own camera, so it never shakes. */
/** News ticker: bar height (px) and crawl speed (px/s). */
const TICKER_H = 9;
const TICKER_SPEED = 42;

/** Seconds the letterbox bars take to slide in or out. */
const CINE_SLIDE = 0.3;

export class UIScene extends Phaser.Scene {
  private fill!: Phaser.GameObjects.Image;
  private score!: Phaser.GameObjects.BitmapText;
  private shownScore = 0;
  private counts!: Phaser.GameObjects.BitmapText;
  private cityText!: Phaser.GameObjects.BitmapText;
  private superText!: Phaser.GameObjects.BitmapText;
  private maxHp = 100;
  private debug!: Phaser.GameObjects.BitmapText;
  private comboText!: Phaser.GameObjects.BitmapText;
  private comboBar!: Phaser.GameObjects.Image;
  private bars: Phaser.GameObjects.Image[] = [];
  /** Letterbox 0 (out) .. 1 (in): the bars slide in and out. */
  private cineK = 0;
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
    this.cityText = this.add.bitmapText(6, 31, 'font', '').setLetterSpacing(-1).setTint(P.silver);
    this.counts = this.add.bitmapText(GAME_WIDTH - 6, 21, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.bloodLight);
    this.comboText = this.add.bitmapText(GAME_WIDTH - 6, 30, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.yellow);
    this.comboBar = this.add.image(GAME_WIDTH - 6, 39, 'ui', Assets.frame('ui', 'hpFillLow')).setOrigin(1, 0).setScale(0.5, 0.5);
    // mini-game letterbox bars (registry 'cinematic')
    for (const y of [0, GAME_HEIGHT - 18]) {
      this.bars.push(this.add.image(0, y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(GAME_WIDTH, 18).setTint(P.ink).setTintMode(Phaser.TintModes.FILL).setVisible(false).setDepth(-1));
    }
    this.registry.events.on('changedata-announce', this.onAnnounce, this);
    // seed the key so the first breaking item arrives as a change, not a first set
    if (!this.registry.has('news')) this.registry.set('news', null);
    if (!this.registry.has('announce')) this.registry.set('announce', null);
    this.registry.events.on('changedata-news', this.onNews, this);
    this.registry.set('titleCard', null);
    this.registry.events.on('changedata-titleCard', this.onTitleCard, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata-titleCard', this.onTitleCard, this);
      this.registry.events.off('changedata-announce', this.onAnnounce, this);
      this.registry.events.off('changedata-news', this.onNews, this);
    });
    this.createTicker();
    this.input.keyboard?.on('keydown-M', () => {
      const muted = Sfx.of(this).toggleMute();
      const t = this.add.bitmapText(GAME_WIDTH / 2, 40, 'font', muted ? 'SOUND OFF' : 'SOUND ON').setOrigin(0.5).setLetterSpacing(-1);
      this.time.delayedCall(900, () => t.destroy());
    });
    this.debug = this.add.bitmapText(GAME_WIDTH - 6, 44, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.silver);
    this.input.keyboard?.on('keydown-F1', () => (this.showDebug = !this.showDebug));
  }

  update(_t: number, delta: number) {
    this.updateTicker(delta / 1000);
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
    this.cineK = Phaser.Math.Clamp(this.cineK + ((cine ? 1 : -1) * delta) / 1000 / CINE_SLIDE, 0, 1);
    const k = Phaser.Math.Easing.Cubic.Out(this.cineK);
    const bh = Math.round(18 * k);
    this.bars[0].setVisible(bh > 0).setY(bh - 18);
    this.bars[1].setVisible(bh > 0).setY(GAME_HEIGHT - bh);
    this.cityText.setText(`${this.registry.get('levelName') ?? 'CITY'}: ${Math.floor((this.registry.get('cityDestroyed') ?? 0) * 100)}% WRECKED`);
    this.counts.setText(`KILLED ${this.registry.get('kills') ?? 0}  EATEN ${this.registry.get('eaten') ?? 0}`);
    this.debug.setText(this.showDebug ? `FPS ${Math.round(this.game.loop.actualFps)}  P ${this.registry.get('particles') ?? 0}` : '');
  }

  private shout: Phaser.GameObjects.Image | null = null;

  // ---------------------------------------------------------------- news ticker
  private tickerText!: Phaser.GameObjects.BitmapText;
  private tickerTag!: Phaser.GameObjects.BitmapText;
  private tickerTagBg!: Phaser.GameObjects.Image;
  private tickerX = 0;
  private tickerBreaking = false;
  private headlineDeck: string[] = [];

  /** TV-news crawl along the bottom of the screen, all game long. */
  private createTicker() {
    const y = GAME_HEIGHT - TICKER_H;
    const bar = (x: number, w: number, h: number, c: number) =>
      this.add.image(x, y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(w, h).setTint(c).setTintMode(Phaser.TintModes.FILL);
    bar(0, GAME_WIDTH, TICKER_H, P.ink).setDepth(1);
    bar(0, GAME_WIDTH, 1, P.bloodLight).setDepth(1);
    this.tickerText = this.add.bitmapText(GAME_WIDTH, y + 2, 'font', '').setLetterSpacing(-1).setDepth(2);
    this.tickerTagBg = bar(0, 1, TICKER_H, P.blood).setDepth(3);
    this.tickerTag = this.add.bitmapText(3, y + 2, 'font', 'NEWS').setLetterSpacing(-1).setDepth(4);
    this.setTag(false);
    this.nextHeadline();
  }

  private setTag(breaking: boolean) {
    this.tickerBreaking = breaking;
    this.tickerTag.setText(breaking ? 'BREAKING' : 'NEWS');
    this.tickerTagBg.setDisplaySize(this.tickerTag.width + 6, TICKER_H);
  }

  private nextHeadline() {
    if (!this.headlineDeck.length) this.headlineDeck = Phaser.Utils.Array.Shuffle([...News.headlines()]);
    this.showTicker(this.headlineDeck.pop()!, false);
  }

  private showTicker(text: string, breaking: boolean) {
    this.setTag(breaking);
    this.tickerText.setText(text).setTint(breaking ? P.yellow : P.white);
    this.tickerX = GAME_WIDTH;
  }

  /** Breaking news cuts into the crawl straight away. */
  private onNews(_parent: unknown, n: NewsItem) {
    if (n) this.showTicker(n.text, true);
  }

  private updateTicker(dt: number) {
    this.tickerX -= TICKER_SPEED * dt;
    this.tickerText.x = Math.round(this.tickerX);
    if (this.tickerBreaking) this.tickerTagBg.setVisible(Math.floor(this.time.now / 300) % 3 !== 0);
    else this.tickerTagBg.setVisible(true);
    if (this.tickerX + this.tickerText.width < this.tickerTagBg.displayWidth) this.nextHeadline();
  }

  /** Commentator banner: slams in big, wobbles, fades. */
  private onAnnounce(_parent: unknown, a: Announcement) {
    if (!a) return;
    if (a.big) return this.bigBanner(a);
    // a glass plate with chunky 3D letters (bigger for bigger deals); replaces the last one
    this.shout?.destroy();
    // up in the top strip, between the HP bar and the score, so the action stays clear
    const key = makeShout(this, a.text, { size: a.weight >= 0.75 ? 22 : a.weight >= 0.4 ? 20 : 18, depth: 2 });
    const y = 22;
    const t = this.add.image(GAME_WIDTH / 2, y, key).setOrigin(0.5).setScale(2);
    this.shout = t;
    // slam in: integer scale steps, a jolt, then a 1px wobble
    this.time.delayedCall(50, () => t.active && t.setScale(1).setY(y + 3));
    this.time.delayedCall(90, () => t.active && t.setY(y));
    const wobble = this.time.addEvent({ delay: 90, loop: true, callback: () => t.active && (t.y = y + (t.y === y ? -1 : 0)) });
    this.time.delayedCall(900 + a.weight * 900, () => {
      wobble.remove();
      if (!t.active) return;
      this.tweens.add({ targets: t, alpha: 0, y: y - 10, duration: 250, onComplete: () => t.destroy() });
    });
  }

  private card: (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] = [];
  private cardTimer: Phaser.Time.TimerEvent | null = null;

  /** Cutscene title card: the name slams in big, the line under it types on, then both fade. */
  private onTitleCard(_parent: unknown, c: TitleCard | null) {
    for (const o of this.card) o.destroy();
    this.card = [];
    this.cardTimer?.remove();
    this.cardTimer = null;
    if (!c) return;
    const y = 62;
    const key = makeShout(this, c.text, { size: 26, depth: 3 });
    const t = this.add.image(GAME_WIDTH / 2, y, key).setOrigin(0.5).setScale(2);
    this.time.delayedCall(60, () => t.active && t.setScale(1));
    this.card.push(t);
    if (c.sub) {
      const sub = this.add.bitmapText(GAME_WIDTH / 2, y + 19, 'font', '').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.peach);
      this.card.push(sub);
      let n = 0;
      // the line types on once the name has landed
      this.cardTimer = this.time.delayedCall(400, () => {
        this.cardTimer = this.time.addEvent({ delay: 35, repeat: c.sub!.length - 1, callback: () => sub.active && sub.setText(c.sub!.slice(0, ++n)) });
      });
    }
    const all = [...this.card];
    this.time.delayedCall(Math.max(0.6, c.s - 0.4) * 1000, () => {
      if (!all.every((o) => o.active)) return;
      this.tweens.add({ targets: all, alpha: 0, duration: 350 });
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
