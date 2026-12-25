import * as Phaser from 'phaser';
import { facePanel } from '../systems/FacePanel';
import type { ComicPage } from '../systems/Comics';
import { playComic } from '../systems/ComicView';
import type { CutFace, TitleCard } from '../systems/Cutscene';
import { FONT_CELL_H } from '../assets/art/font';
import { Assets } from '../assets/AssetLoader';
import { makeLabel, makeShout, SHOUT_FONT, ShoutSize } from '../assets/art/shout';
import { subtitle } from '../systems/Panel';
import { getCharacter } from '../config/characters';
import { CameraTuning, CardTuning, GAME_HEIGHT, GAME_WIDTH, RES } from '../config/game';
import { News, type NewsItem } from '../systems/News';
import { Sfx } from '../systems/audio/Sfx';
import { Music } from '../systems/audio/Music';
import type { Announcement } from '../systems/ComboSystem';
import { Palette as P } from '../config/palette';
import type { MiniPads } from '../minigames/MiniGame';
import type { DevHudText } from '../systems/DevHud';
import { pixelView } from '../systems/View';
import type { TutorialView } from '../systems/Tutorial';
import type { PortraitShot, ReactionShot } from '../systems/Reactions';
import { ReactionTuning } from '../config/game';
import { KEY_CAP_W, KEY_FACE_H, KEY_WIDE_W } from '../assets/art/keys';
import { TutorialTuning } from '../config/game';

const DEV_KEY = 'monster-attack.devhud';
const DEV_Y = 52;
/** Top-left HUD: the HP bar's top, and where the bars start (after the HP / SP labels). */
const HP_Y = 4;
const BAR_X = 18;
const DEV_DEPTH = 1000;

/** HUD overlay: HP bar, score and kill / eaten counters. Runs on its own camera, so it never shakes. */
/** News ticker: bar height (px) and crawl speed (px/s). */
const TICKER_H = CameraTuning.tickerH;
/** The letterbox covers the ticker; mini-game HUD bits sit above it. */
const BAR_DEPTH = 5;
const TICKER_SPEED = 42;

/** Seconds the letterbox bars take to slide in or out; their height in mini-games and in cutscenes (px). */
const CINE_SLIDE = 0.3;
const CINE_BAR = 18;
/** The mini-game meter at the right edge (view px). */
const METER = { x: GAME_WIDTH - 10, y: CINE_BAR + 12, w: 6, h: 120 };
const CUT_BAR = 30;
/** Mini-game beat pads: distance from the centre, height (px). */
const PAD_DX = 44;
const PAD_Y = GAME_HEIGHT - CINE_BAR - 14;
/** Tutorial popup: top of the panel (under the score and counters), text wrap width, padding (px). */
const TUT_Y = 48;
const TUT_TEXT_W = 96;
const TUT_PAD = 4;

/** The big banner's ribbon art (`public/ui/banner.png`): size, the plate's middle row, the ends that don't stretch, room beside the text. */
const BannerArt = { w: 318, h: 71, plateY: 31, ends: 60, pad: 44 };

export class UIScene extends Phaser.Scene {
  private fill!: Phaser.GameObjects.Image;
  private score!: Phaser.GameObjects.BitmapText;
  private shownScore = 0;
  private counts!: Phaser.GameObjects.BitmapText;
  private wantedText!: Phaser.GameObjects.BitmapText;
  private wantedStars: Phaser.GameObjects.Image[] = [];
  private cityText!: Phaser.GameObjects.BitmapText;
  private superText!: Phaser.GameObjects.BitmapText;
  private spFill!: Phaser.GameObjects.Image;
  private pts!: Phaser.GameObjects.BitmapText;
  private maxHp = 100;
  /** Sandbox run: SANDBOX instead of the HP bar. */
  private sandbox = false;
  private debug!: Phaser.GameObjects.BitmapText;
  private comboText!: Phaser.GameObjects.BitmapText;
  private comboBar!: Phaser.GameObjects.Image;
  private bars: Phaser.GameObjects.Image[] = [];
  /** Letterbox 0 (out) .. 1 (in): the bars slide in and out. */
  private cineK = 0;
  private barH = CINE_BAR;
  /** The stats on top (name, HP, score, counters): faded out during cutscenes. */
  private stats: Phaser.GameObjects.GameObject[] = [];
  private statsA = 1;
  private showDebug = false;
  /** Dev HUD (period key: page 1, page 2, off; filled by GameScene's `DevHud` via registry `devHud`). */
  private devText: Phaser.GameObjects.BitmapText[] = [];
  private devBack: Phaser.GameObjects.Image[] = [];
  /** Mini-game instructions (registry `miniHint`, `miniClock`, `miniPads`): on the HUD, out of the camera's tilt and lens. */
  private miniHint!: Phaser.GameObjects.BitmapText;
  private miniClock!: Phaser.GameObjects.BitmapText;
  /** A vertical meter at the right edge (registry `miniMeter`: label, value 0..1, locked; Stadium Snack's reflux). */
  private meter!: { frame: Phaser.GameObjects.Rectangle; back: Phaser.GameObjects.Rectangle; fill: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.BitmapText };
  private pads: Phaser.GameObjects.Image[] = [];
  private padRing!: Phaser.GameObjects.Image;
  /** PERFECT! / GOOD! on beat games, between the pads (registry `miniJudge`). */
  private judge!: Phaser.GameObjects.BitmapText;

  constructor() {
    super('UI');
  }

  create() {
    pixelView(this);
    // the scene is reused on every restart / new level: drop the last run's (destroyed) objects
    this.bars = [];
    this.pads = [];
    this.stats = [];
    this.shownScore = 0;
    // HP and SP (super) bars, labelled, 1px apart
    const label = (y: number, t: string) => this.add.bitmapText(6, y, 'font', t).setLetterSpacing(-1).setTint(P.silver);
    // sandbox: no HP to watch, the word SANDBOX sits in the HP bar's place
    this.sandbox = this.registry.get('sandbox') === true;
    if (this.sandbox) this.add.bitmapText(6, HP_Y, 'font', 'SANDBOX').setLetterSpacing(-1).setTint(P.yellow);
    else label(HP_Y, 'HP');
    label(HP_Y + 9, 'SP');
    this.add.image(BAR_X, HP_Y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setVisible(!this.sandbox);
    this.fill = this.add.image(BAR_X + 2, HP_Y + 2, 'ui', Assets.frame('ui', 'hpFill')).setOrigin(0);
    this.add.image(BAR_X, HP_Y + 9, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0);
    this.spFill = this.add.image(BAR_X + 2, HP_Y + 11, 'ui', Assets.frame('ui', 'spFill')).setOrigin(0);
    const def = getCharacter(this.registry.get('character'));
    this.maxHp = def.tuning.maxHp;
    this.score = this.add.bitmapText(GAME_WIDTH - 6, 4, 'font', '0').setOrigin(1, 0).setLetterSpacing(-1).setScale(2);
    this.pts = this.add.bitmapText(0, 10, 'font', 'PTS').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.silver);
    // full: PRESS Q blinks after the SP bar
    this.superText = this.add.bitmapText(BAR_X + 76, HP_Y + 9, 'font', '').setLetterSpacing(-1);
    this.cityText = this.add.bitmapText(6, 23, 'font', '').setLetterSpacing(-1).setTint(P.silver);
    this.counts = this.add.bitmapText(GAME_WIDTH - 6, 21, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.bloodLight);
    this.comboText = this.add.bitmapText(GAME_WIDTH - 6, 30, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.yellow);
    this.comboBar = this.add.image(GAME_WIDTH - 6, 39, 'ui', Assets.frame('ui', 'hpFillLow')).setOrigin(1, 0).setScale(0.5, 0.5);
    // wanted level (police): three stars under the city line, only on streets with police
    this.wantedText = this.add.bitmapText(6, 32, 'font', 'WANTED').setLetterSpacing(-1).setTint(P.silver);
    this.wantedStars = [0, 1, 2].map((i) => this.add.image(34 + i * 10, 31, 'wanted', Assets.frame('wanted', 'starOff')).setOrigin(0));
    this.stats = [...this.children.list];
    // letterbox bars (registry 'cinematic': true in mini-games, 'cut' in cutscenes, which get taller bars)
    for (const y of [0, GAME_HEIGHT - CINE_BAR]) {
      this.bars.push(this.add.image(0, y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(GAME_WIDTH, CINE_BAR).setTint(P.ink).setTintMode(Phaser.TintModes.FILL).setVisible(false).setDepth(BAR_DEPTH));
    }
    this.miniHint = this.add.bitmapText(GAME_WIDTH / 2, GAME_HEIGHT - CINE_BAR + 1, 'font', '').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.yellow).setDepth(BAR_DEPTH + 1);
    this.miniClock = this.add.bitmapText(GAME_WIDTH / 2, 5, 'font', '').setOrigin(0.5, 0).setLetterSpacing(-1).setDepth(BAR_DEPTH + 1);
    this.meter = {
      frame: this.add.rectangle(METER.x - 1, METER.y - 1, METER.w + 2, METER.h + 2, P.ink).setOrigin(0).setDepth(BAR_DEPTH + 1),
      back: this.add.rectangle(METER.x, METER.y, METER.w, METER.h, P.night).setOrigin(0).setDepth(BAR_DEPTH + 1),
      fill: this.add.rectangle(METER.x, METER.y + METER.h, METER.w, 0, P.monsterLight).setOrigin(0, 1).setDepth(BAR_DEPTH + 1),
      label: this.add.bitmapText(GAME_WIDTH - 2, METER.y + METER.h + 3, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setDepth(BAR_DEPTH + 1),
    };
    for (const [i, f] of (['padA', 'padD'] as const).entries()) {
      this.pads.push(this.add.image(GAME_WIDTH / 2 + (i ? 1 : -1) * PAD_DX, PAD_Y, 'garage', Assets.frame('garage', f)).setVisible(false).setDepth(BAR_DEPTH + 1));
    }
    this.padRing = this.add.image(0, PAD_Y, 'garage', Assets.frame('garage', 'ring0')).setVisible(false).setDepth(BAR_DEPTH + 1);
    this.judge = this.add.bitmapText(GAME_WIDTH / 2, PAD_Y, 'font', '').setOrigin(0.5).setLetterSpacing(-1).setScale(2).setVisible(false).setDepth(BAR_DEPTH + 1);
    this.registry.events.on('changedata-miniJudge', this.onJudge, this);
    this.registry.events.on('changedata-announce', this.onAnnounce, this);
    // seed the key so the first breaking item arrives as a change, not a first set
    if (!this.registry.has('news')) this.registry.set('news', null);
    if (!this.registry.has('announce')) this.registry.set('announce', null);
    this.registry.events.on('changedata-news', this.onNews, this);
    this.registry.set('titleCard', null);
    this.registry.events.on('changedata-titleCard', this.onTitleCard, this);
    this.tut = null;
    this.tutOut = [];
    this.registry.events.on('changedata-tutorial', this.onTutorial, this);
    this.shot?.destroy();
    this.shot = null;
    this.registry.events.on('changedata-reaction', this.onReaction, this);
    this.portraitBox = null;
    if (!this.registry.has('portrait')) this.registry.set('portrait', null);
    this.registry.events.on('changedata-portrait', this.onPortrait, this);
    this.cutFaces = { [-1]: null, [1]: null };
    this.registry.set('cutFace', null);
    this.registry.events.on('changedata-cutFace', this.onCutFace, this);
    this.registry.events.on('changedata-comic', this.onComic, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata-titleCard', this.onTitleCard, this);
      this.registry.events.off('changedata-announce', this.onAnnounce, this);
      this.registry.events.off('changedata-news', this.onNews, this);
      this.registry.events.off('changedata-miniJudge', this.onJudge, this);
      this.registry.events.off('changedata-tutorial', this.onTutorial, this);
      this.registry.events.off('changedata-reaction', this.onReaction, this);
      this.registry.events.off('changedata-portrait', this.onPortrait, this);
      this.registry.events.off('changedata-cutFace', this.onCutFace, this);
      this.registry.events.off('changedata-comic', this.onComic, this);
    });
    this.createTicker();
    this.input.keyboard?.on('keydown-M', () => {
      // cycles: all on → music off → all off → all on
      const sfx = Sfx.of(this);
      const music = Music.of(this);
      let label: string;
      if (!music.muted && !sfx.muted) {
        music.toggleMute();
        label = 'MUSIC OFF';
      } else if (!sfx.muted) {
        sfx.toggleMute();
        label = 'SOUND OFF';
      } else {
        sfx.toggleMute();
        if (music.muted) music.toggleMute();
        label = 'SOUND ON';
      }
      const t = this.add.bitmapText(GAME_WIDTH / 2, 40, 'font', label).setOrigin(0.5).setLetterSpacing(-1);
      this.time.delayedCall(900, () => t.destroy());
    });
    this.debug = this.add.bitmapText(GAME_WIDTH - 6, 44, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.silver);
    this.input.keyboard?.on('keydown-F1', () => (this.showDebug = !this.showDebug));

    // dev HUD: green text on dark panels, over everything
    this.registry.set('devPage', Number(localStorage.getItem(DEV_KEY) ?? 0) || 0);
    this.devBack = [0, 1].map(() => this.add.image(0, 0, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setTint(P.ink).setTintMode(Phaser.TintModes.FILL).setAlpha(0.7).setDepth(DEV_DEPTH).setVisible(false));
    this.devText = [0, 1].map((i) => this.add.bitmapText(i ? GAME_WIDTH - 4 : 4, DEV_Y, 'fontPlain', '').setOrigin(i, 0).setTint(P.monsterLight).setDepth(DEV_DEPTH + 1));
    this.input.keyboard?.on('keydown-PERIOD', () => {
      const page = ((this.registry.get('devPage') ?? 0) + 1) % 3;
      this.registry.set('devPage', page);
      localStorage.setItem(DEV_KEY, String(page));
    });
  }

  private updateDevHud() {
    const page: number = this.registry.get('devPage') ?? 0;
    const hud: DevHudText | null = page ? (this.registry.get('devHud') ?? null) : null;
    for (const [i, t] of this.devText.entries()) {
      const lines = hud ? (i ? hud.right : hud.left) : [];
      t.setText(lines.join('\n')).setVisible(lines.length > 0);
      const back = this.devBack[i];
      back.setVisible(lines.length > 0);
      if (!lines.length) continue;
      const b = t.getTextBounds().global;
      back.setPosition(b.x - 2, b.y - 2).setDisplaySize(b.width + 4, b.height + 4);
    }
  }

  update(_t: number, delta: number) {
    this.updateTicker(delta / 1000);
    this.updateDevHud();
    const hp = Phaser.Math.Clamp(this.registry.get('hp') ?? 0, 0, this.maxHp);
    const ratio = hp / this.maxHp;
    const low = ratio < 0.3;
    this.fill.setFrame(Assets.frame('ui', low ? 'hpFillLow' : 'hpFill'));
    this.fill.setCrop(0, 0, Math.round(68 * ratio), 4);
    // low HP: the bar flashes
    this.fill.setVisible(!this.sandbox && (!low || Math.floor(this.time.now / 150) % 2 === 0));

    const target: number = this.registry.get('score') ?? 0;
    if (this.shownScore < target) this.shownScore = Math.min(target, this.shownScore + Math.max(1, Math.ceil((target - this.shownScore) * 0.15)));
    this.score.setText(String(this.shownScore));
    this.pts.setX(this.score.x - this.score.width - 3);

    const sc: number = this.registry.get('super') ?? 0;
    const sm: number = this.registry.get('superMax') ?? 1;
    const full = sc >= sm;
    const blink = Math.floor(this.time.now / 250) % 2 === 0;
    this.spFill.setCrop(0, 0, Math.round(68 * Math.min(1, sc / sm)), 4).setVisible(!full || blink);
    this.superText.setText(full ? 'PRESS Q!' : '').setTint(P.yellow).setVisible(blink);
    const combo: number = this.registry.get('combo') ?? 0;
    const ct: number = this.registry.get('comboT') ?? 0;
    this.comboText.setText(combo >= 3 ? `COMBO X${combo}` : '');
    this.comboBar.setVisible(combo >= 3).setCrop(68 - Math.round(68 * ct), 0, Math.round(68 * ct), 4);
    const mode = this.registry.get('cinematic');
    const cine = !!mode;
    const cut = mode === 'cut';
    const dts = delta / 1000;
    this.cineK = Phaser.Math.Clamp(this.cineK + ((cine ? 1 : -1) * dts) / CINE_SLIDE, 0, 1);
    if (cine) this.barH += Phaser.Math.Clamp((cut ? CUT_BAR : CINE_BAR) - this.barH, -dts * 60, dts * 60);
    const k = Phaser.Math.Easing.Cubic.Out(this.cineK);
    const bh = Math.round(this.barH * k);
    for (const b of this.bars) b.setDisplaySize(GAME_WIDTH, Math.max(1, Math.round(this.barH)));
    this.bars[0].setVisible(bh > 0).setY(bh - Math.round(this.barH));
    this.bars[1].setVisible(bh > 0).setY(GAME_HEIGHT - bh);
    if (cut !== this.tickerUp) {
      this.tickerUp = cut;
      [1, 1, 2, 3, 4].forEach((d, i) => this.ticker[i].setDepth(cut ? BAR_DEPTH + d : d));
    }
    // cutscenes and mini-games: the stats step aside so the bars read as a letterbox
    this.statsA = Phaser.Math.Clamp(this.statsA + ((cine ? -1 : 1) * dts) / CINE_SLIDE, 0, 1);
    for (const o of this.stats) (o as unknown as Phaser.GameObjects.Components.Alpha).setAlpha?.(this.statsA);
    this.updateMiniHud();
    this.updateTutorial(dts);
    const wanted: number | null = this.registry.get('wanted') ?? null;
    this.wantedText.setVisible(wanted !== null);
    for (const [i, st] of this.wantedStars.entries()) {
      const w = wanted ?? 0;
      // 4: all out, three blood-red stars pulsing; else the top star blinks
      st.setVisible(wanted !== null).setFrame(Assets.frame('wanted', w >= 4 ? 'starRed' : w > i ? 'star' : 'starOff'));
      const blink = w >= 4 ? Math.floor(this.time.now / 180) % 2 === 1 : w === i + 1 && Math.floor(this.time.now / 250) % 2 === 1;
      st.setAlpha(this.statsA * (blink ? 0.55 : 1));
    }
    const fans = this.registry.get('fansLeft');
    const cars = this.registry.get('carsLeft');
    if (typeof fans === 'number') this.cityText.setText(`FANS LEFT: ${fans}`);
    else if (typeof cars === 'number') this.cityText.setText(`CARS LEFT: ${cars}`);
    else this.cityText.setText(`${this.registry.get('levelName') ?? 'CITY'}: ${Math.floor((this.registry.get('cityDestroyed') ?? 0) * 100)}% WRECKED`);
    this.counts.setText(`SMASHED ${this.registry.get('kills') ?? 0}  EATEN ${this.registry.get('eaten') ?? 0}`);
    this.debug.setText(this.showDebug ? `FPS ${Math.round(this.game.loop.actualFps)}  P ${this.registry.get('particles') ?? 0}` : '');
  }

  private updateMiniHud() {
    const hint: string | null = this.registry.get('miniHint') ?? null;
    this.miniHint.setText(hint ?? '').setVisible(!!hint);
    const clock: { text: string; urgent: boolean } | null = this.registry.get('miniClock') ?? null;
    this.miniClock.setText(clock?.text ?? '').setTint(clock?.urgent ? P.bloodLight : P.white).setVisible(!!clock);
    const meter: { label: string; value: number; locked: boolean } | null = this.registry.get('miniMeter') ?? null;
    for (const o of Object.values(this.meter)) o.setVisible(!!meter);
    if (meter) {
      const blink = meter.locked && Math.floor(this.time.now / 150) % 2 === 1;
      this.meter.fill.setSize(METER.w, Math.round(METER.h * meter.value)).setFillStyle(meter.locked ? (blink ? P.yellow : P.bloodLight) : meter.value > 0.7 ? P.orange : P.monsterLight);
      this.meter.label.setText(meter.label).setTint(meter.locked ? P.bloodLight : P.white);
    }
    const pads: MiniPads | null = this.registry.get('miniPads') ?? null;
    this.pads.forEach((p, i) => {
      p.setVisible(!!pads);
      if (pads) p.setFrame(Assets.frame('garage', `pad${i ? 'D' : 'A'}${pads.lit === 2 || pads.lit === (i ? 1 : -1) ? 'Lit' : ''}`));
    });
    const ring = pads && pads.ring >= 0 ? pads.ring : -1;
    this.padRing.setVisible(ring >= 0);
    if (pads && ring >= 0) this.padRing.setX(GAME_WIDTH / 2 + pads.ringSide * PAD_DX).setFrame(Assets.frame('garage', `ring${ring}`));
  }

  private shout: Phaser.GameObjects.Image | null = null;

  // ---------------------------------------------------------------- reaction shots
  private shot: Phaser.GameObjects.Container | null = null;

  /** A comic-panel frame round her face, built about its centre (so it can pop and tilt); `W` is its size. */
  private facePanel(key: string, mood: ReactionShot['mood'], frame?: number) {
    const p = facePanel(this, key, mood, frame);
    p.box.setDepth(BAR_DEPTH + 2);
    return p;
  }

  /** Where the panel's centre sits: the lower left, above the ticker and the bars (`low`: a standing portrait, its face down on the screen's edge). */
  private panelAt(W: number, low = false) {
    return { x: 6 + W / 2, y: low ? GAME_HEIGHT - 32 : GAME_HEIGHT - TICKER_H - 4 - W / 2 };
  }

  /** Her face popping up for a moment in the lower left. */
  private onReaction(_p: unknown, v: ReactionShot | null) {
    if (!v || this.portraitBox) return; // a standing portrait has the corner
    this.shot?.destroy();
    const { box, W, face } = this.facePanel(v.key, v.mood, v.chew ? 0 : undefined);
    if (v.chew) {
      // chewing: open / chomp
      let k = 0;
      const chew = this.time.addEvent({ delay: ReactionTuning.chewMs, loop: true, callback: () => (face.active ? face.setFrame(++k % 2) : chew.remove()) });
    }
    const at = this.panelAt(W);
    box.setPosition(-W, at.y).setAngle(Math.random() < 0.5 ? -4 : 4).setScale(0.6);
    this.shot = box;
    this.tweens.add({ targets: box, x: at.x, scale: 1, duration: 260, ease: 'Back.Out' });
    this.tweens.add({ targets: box, angle: box.angle * -0.5, duration: 180, delay: 260, ease: 'Sine.InOut', yoyo: true });
    this.tweens.add({
      targets: box,
      x: -W,
      angle: box.angle * 2,
      duration: 220,
      delay: 260 + ReactionTuning.hold * 1000,
      ease: 'Quad.In',
      onComplete: () => {
        box.destroy();
        if (this.shot === box) this.shot = null;
      },
    });
  }

  private portraitBox: Phaser.GameObjects.Container | null = null;

  /** A standing face (registry `portrait`): slides in, swaps faces with a little bounce, slides out on null. */
  private onPortrait(_p: unknown, v: PortraitShot | null) {
    const old = this.portraitBox;
    if (!v) {
      if (old) this.tweens.add({ targets: old, x: -80, duration: 220, ease: 'Quad.In', onComplete: () => old.destroy() });
      this.portraitBox = null;
      return;
    }
    this.shot?.destroy();
    this.shot = null;
    const { box, W } = this.facePanel(v.key, v.mood);
    const at = this.panelAt(W, true);
    this.portraitBox = box;
    box.setAngle(-3);
    if (old) {
      box.setPosition(at.x, at.y).setScale(1.15);
      this.tweens.add({ targets: box, scale: 1, duration: 200, ease: 'Back.Out' });
      old.destroy();
    } else {
      box.setPosition(-W, at.y);
      this.tweens.add({ targets: box, x: at.x, duration: 300, ease: 'Back.Out' });
    }
  }

  // ---------------------------------------------------------------- cutscene faces
  private cutFaces: Record<number, { box: Phaser.GameObjects.Container; bubble: Phaser.GameObjects.Container; W: number; id: number } | null> = {};

  /** A framed face with a speech bubble over it (registry `cutFace`): hers in the lower left, a tiny's in the lower right. */
  /** A comic page (`systems/Comics`) over everything but the dev HUD; one at a time. */
  private comicOn = false;
  private onComic(_p: unknown, v: ComicPage | null) {
    if (!v || this.comicOn) return;
    this.comicOn = true;
    this.registry.set('comicOn', true);
    this.banner?.();
    playComic(this, v, BAR_DEPTH + 10, () => {
      this.comicOn = false;
      this.registry.set('comicOn', false);
    });
  }

  private onCutFace(_p: unknown, v: CutFace | null) {
    const out = (side: number) => {
      const c = this.cutFaces[side];
      if (!c) return;
      this.cutFaces[side] = null;
      c.bubble.destroy();
      this.tweens.add({ targets: c.box, x: side < 0 ? -c.W : GAME_WIDTH + c.W, duration: 220, ease: 'Quad.In', onComplete: () => c.box.destroy() });
    };
    if (!v) {
      out(-1);
      out(1);
      return;
    }
    const old = this.cutFaces[v.side];
    const { box, W } = this.facePanel(v.key, v.mood, v.frame);
    // the panel stands on the bottom bar (over the ticker), tilted a little towards the middle
    const x = v.side < 0 ? 6 + W / 2 : GAME_WIDTH - 6 - W / 2;
    const y = GAME_HEIGHT - 16 - W / 2;
    box.setAngle(v.side * -3);
    // the speech bubble above the frame (straight, not tilted with it), its tail pointing down at the face
    const text = this.add.bitmapText(2, 2, 'fontInk', v.text).setLetterSpacing(-1).setMaxWidth(150);
    const bw = Math.max(14, Math.ceil(text.width) + 4);
    const bh = Math.max(FONT_CELL_H, Math.ceil(text.height)) + 3;
    const bx = v.side < 0 ? x - W / 2 + 2 : x + W / 2 - 2 - bw;
    const by = y - W / 2 - bh - 7;
    const bg = this.add.nineslice(0, 0, 'bubble', 0, bw, bh, 3, 3, 3, 3).setOrigin(0);
    const tail = this.add.image(v.side < 0 ? 10 : bw - 18, bh - 1, 'bubble', 1).setOrigin(0).setFlipX(v.side > 0);
    const bubble = this.add.container(Math.round(bx), Math.round(by), [bg, tail, text]).setDepth(BAR_DEPTH + 3).setVisible(false);
    this.time.delayedCall(old ? 60 : 260, () => bubble.active && bubble.setVisible(true));
    if (old) {
      box.setPosition(x, y).setScale(1.12);
      this.tweens.add({ targets: box, scale: 1, duration: 200, ease: 'Back.Out' });
      old.box.destroy();
      old.bubble.destroy();
    } else {
      box.setPosition(v.side < 0 ? -W : GAME_WIDTH + W, y);
      this.tweens.add({ targets: box, x, duration: 280, ease: 'Back.Out' });
    }
    const cur = { box, bubble, W, id: v.id };
    this.cutFaces[v.side] = cur;
    this.time.delayedCall(v.s * 1000, () => {
      if (this.cutFaces[v.side] === cur) out(v.side);
    });
  }

  // ---------------------------------------------------------------- tutorial popup
  private tut: { box: Phaser.GameObjects.Container; w: number; id: number; caps: Phaser.GameObjects.Image[]; text: Phaser.GameObjects.BitmapText; t: number } | null = null;
  /** Popups on their way out (sliding off to the right). */
  private tutOut: Phaser.GameObjects.Container[] = [];

  private onTutorial(_p: unknown, v: TutorialView | null) {
    if (v && this.tut?.id === v.id) {
      if (v.done) this.tickTutorial();
      return;
    }
    if (this.tut) this.tutOut.push(this.tut.box);
    this.tut = null;
    if (v) this.buildTutorial(v);
  }

  /** A panel: keycaps (letters in the ink font), then the text; it slides in from the right. */
  private buildTutorial(v: TutorialView) {
    const box = this.add.container(GAME_WIDTH + 2, TUT_Y).setDepth(BAR_DEPTH - 1);
    const caps: Phaser.GameObjects.Image[] = [];
    let x = TUT_PAD;
    const capY = TUT_PAD;
    for (const k of v.keys) {
      if (k === '+' || k === '/') {
        box.add(this.add.bitmapText(x, capY + 3, 'font', k).setLetterSpacing(-1));
        x += 6;
        continue;
      }
      const wide = k.length > 1;
      const cap = this.add.image(x, capY, 'keys', Assets.frame('keys', wide ? 'wide' : 'cap')).setOrigin(0);
      const label = this.add.bitmapText(x + Math.floor((wide ? KEY_WIDE_W : KEY_CAP_W) / 2), capY + 2, 'fontInk', k).setOrigin(0.5, 0).setLetterSpacing(-1);
      cap.setData('label', label).setData('wide', wide);
      caps.push(cap);
      box.add([cap, label]);
      x += (wide ? KEY_WIDE_W : KEY_CAP_W) + 2;
    }
    const tx = x + 2;
    const text = this.add.bitmapText(tx, TUT_PAD + 1, 'font', v.text).setLetterSpacing(-1).setMaxWidth(TUT_TEXT_W);
    const w = Math.ceil(tx + Math.max(text.width, 10) + TUT_PAD);
    const h = Math.max(KEY_FACE_H + 4, Math.ceil(text.height)) + TUT_PAD * 2;
    const rect = (c: number, rx: number, ry: number, rw: number, rh: number, a = 1) =>
      this.add.image(rx, ry, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(rw, rh).setTint(c).setTintMode(Phaser.TintModes.FILL).setAlpha(a);
    box.addAt([rect(P.ink, 0, 0, w, h, 0.85), rect(P.yellow, 0, 0, 1, h)], 0);
    box.add(text);
    this.tut = { box, w, id: v.id, caps, text, t: 0 };
    if (v.done) this.tickTutorial();
  }

  private tickTutorial() {
    const t = this.tut;
    if (!t || t.box.getData('done')) return;
    t.box.setData('done', true);
    t.text.setTint(P.monsterLight);
    t.box.add(this.add.image(t.w - 14, -4, 'keys', Assets.frame('keys', 'tick')).setOrigin(0));
    Sfx.of(this).play('good');
  }

  private updateTutorial(dt: number) {
    const k = Math.min(1, dt / TutorialTuning.slide * 4);
    const t = this.tut;
    if (t) {
      t.t += dt;
      t.box.x = Math.round(t.box.x + (GAME_WIDTH - 6 - t.w - t.box.x) * k);
      t.box.setAlpha(this.statsA);
      // the keys press themselves now and then: this is the one
      const down = !t.box.getData('done') && t.t % 1 > 0.8;
      for (const c of t.caps) {
        c.setFrame(Assets.frame('keys', `${c.getData('wide') ? 'wide' : 'cap'}${down ? 'Down' : ''}`));
        (c.getData('label') as Phaser.GameObjects.BitmapText).setY(c.y + 2 + (down ? 1 : 0));
      }
    }
    this.tutOut = this.tutOut.filter((b) => {
      b.x += (GAME_WIDTH + 8 - b.x) * k + 1;
      if (b.x < GAME_WIDTH + 4) return true;
      b.destroy();
      return false;
    });
  }

  // ---------------------------------------------------------------- news ticker
  private tickerText!: Phaser.GameObjects.BitmapText;
  /** The ticker's parts, bottom to top (cutscenes lift them over the letterbox, so `news` steps show). */
  private ticker: (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] = [];
  private tickerUp = false;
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
    this.ticker = [bar(0, GAME_WIDTH, TICKER_H, P.ink).setDepth(1), bar(0, GAME_WIDTH, 1, P.bloodLight).setDepth(1)];
    this.tickerText = this.add.bitmapText(GAME_WIDTH, y + 2, 'font', '').setLetterSpacing(-1).setDepth(2);
    this.tickerTagBg = bar(0, 1, TICKER_H, P.blood).setDepth(3);
    this.tickerTag = this.add.bitmapText(3, y + 2, 'font', 'GTS NEWS').setLetterSpacing(-1).setDepth(4);
    this.ticker.push(this.tickerText, this.tickerTagBg, this.tickerTag);
    this.setTag(false);
    this.nextHeadline();
  }

  private setTag(breaking: boolean) {
    this.tickerBreaking = breaking;
    this.tickerTag.setText(breaking ? 'BREAKING' : 'GTS NEWS');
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
  private onJudge(_parent: unknown, j: { text: string; perfect: boolean } | null) {
    this.tweens.killTweensOf(this.judge);
    if (!j) {
      this.judge.setVisible(false);
      return;
    }
    // pops in a step big, settles, floats up a little and fades
    this.judge.setText(j.text).setTint(j.perfect ? P.yellow : P.white).setVisible(true).setAlpha(1).setScale(3).setY(PAD_Y);
    this.tweens.add({ targets: this.judge, scale: 2, duration: 90 });
    this.tweens.add({ targets: this.judge, y: PAD_Y - 6, alpha: 0, delay: 350, duration: 250, onUpdate: () => (this.judge.y = Math.round(this.judge.y)) });
  }

  private onAnnounce(_parent: unknown, a: Announcement) {
    if (!a) return;
    if (a.big) return this.bigBanner(a);
    // a glass plate with chunky 3D letters (bigger for bigger deals); replaces the last one
    this.shout?.destroy();
    // hanging from the top edge, between the HP bar and the score, so the action stays clear
    const key = makeShout(this, a.text, { size: a.weight >= 0.75 ? ShoutSize.mid : ShoutSize.small, depth: 2 });
    const y = 0;
    const t = this.add.image(GAME_WIDTH / 2, y, key).setOrigin(0.5, 0).setScale(2 / RES).setDepth(BAR_DEPTH + 1);
    this.shout = t;
    // slam in: integer scale steps, a jolt, then a 1px wobble
    this.time.delayedCall(50, () => t.active && t.setScale(1 / RES).setY(y + 3));
    this.time.delayedCall(90, () => t.active && t.setY(y));
    const wobble = this.time.addEvent({ delay: 90, loop: true, callback: () => t.active && (t.y = y + (t.y === y ? 1 : 0)) });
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
    const y = 0; // hanging from the top edge
    const key = makeShout(this, c.text, { size: ShoutSize.big, depth: 3 });
    const t = this.add.image(GAME_WIDTH / 2, y, key).setOrigin(0.5, 0).setScale(2 / RES).setDepth(BAR_DEPTH + 1);
    this.time.delayedCall(60, () => t.active && t.setScale(1 / RES));
    this.card.push(t);
    if (c.sub) {
      const [plate, sub] = subtitle(this, GAME_WIDTH / 2, y + Math.round((this.textures.get(key).getSourceImage().height as number) / RES), c.sub, P.peach, BAR_DEPTH + 1);
      sub.setText('');
      this.card.push(plate, sub);
      let n = 0;
      // the line types on once the name has landed
      this.cardTimer = this.time.delayedCall(CardTuning.typeDelay * 1000, () => {
        this.cardTimer = this.time.addEvent({ delay: CardTuning.typeEach * 1000, repeat: c.sub!.length - 1, callback: () => sub.active && sub.setText(c.sub!.slice(0, ++n)) });
      });
    }
    const all = [...this.card];
    this.time.delayedCall(Math.max(0.6, c.s - CardTuning.fade) * 1000, () => {
      if (!all.every((o) => o.active)) return;
      this.tweens.add({ targets: all, alpha: 0, duration: CardTuning.fade * 1000 });
    });
  }

  /** A huge victory slab: a blood-red band slams across the screen with the text on it. */
  /** The big red band up now (dropped when a comic page comes in). */
  private banner: (() => void) | null = null;

  private bigBanner(a: Announcement) {
    // a comic page is up: it tells the moment itself
    if (this.comicOn) return;
    // hanging from the top edge (the ribbon's top row is empty)
    const y = BannerArt.plateY - 1;
    // display tier: Anton (white, tinted), a step down until it fits the ribbon at its widest
    const B = BannerArt;
    let key = '';
    for (const size of [30, 24, 18]) {
      // (no ink outline: the drop shadow sets the letters off the band)
      key = makeLabel(this, a.text, size, P.white, SHOUT_FONT, false, false);
      if (this.textures.get(key).getSourceImage().width <= GAME_WIDTH - B.pad * 2) break;
    }
    // the ribbon (`public/ui/banner.png`): its plate stretches in the middle to fit the text, the ends stay
    const textW = this.textures.get(key).getSourceImage().width as number;
    const bw = Math.min(GAME_WIDTH, Math.max(B.w, textW + B.pad * 2));
    const band = this.add
      .nineslice(GAME_WIDTH / 2, y - B.plateY, 'banner', undefined, bw, B.h, B.ends, B.ends, 0, 0)
      .setOrigin(0.5, 0)
      .setDepth(BAR_DEPTH + 1);
    const edge: Phaser.GameObjects.GameObject[] = [];
    const shadow = this.add.image(GAME_WIDTH / 2 + 2, y + 2, key).setOrigin(0.5).setScale(2).setTint(P.ink).setTintMode(Phaser.TintModes.FILL).setDepth(BAR_DEPTH + 1);
    const t = this.add.image(GAME_WIDTH / 2, y, key).setOrigin(0.5).setScale(2).setTint(P.yellow).setDepth(BAR_DEPTH + 1);
    this.time.delayedCall(60, () => {
      t.setScale(1);
      shadow.setScale(1);
    });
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
    const drop = () => {
      if (this.banner === drop) this.banner = null;
      if (!t.active) return;
      pulse.remove();
      this.tweens.add({ targets: all, alpha: 0, duration: 150, onComplete: () => all.forEach((o) => o.destroy()) });
    };
    this.banner?.();
    this.banner = drop;
    this.time.delayedCall(2200, drop);
  }
}
