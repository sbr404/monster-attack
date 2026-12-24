import * as Phaser from 'phaser';
import { BAND_FONT, BUTTON_FONT, LABEL_FONT, makeLabel, makeShout } from '../assets/art/shout';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';
import { navHints } from '../systems/NavHints';
import { panel } from '../systems/Panel';
import { Popups } from '../systems/Popups';
import { soundToggle } from '../systems/SoundToggle';
import { UiButton } from '../systems/UiButton';
import { pixelView } from '../systems/View';

const PAGES = 5;

/**
 * Dev tool: open the game with `?styles` (optionally `&page=N`) to see every text style and UI
 * element side by side: bitmap fonts, popup styles, shout plates, labels, buttons, panels, the band.
 * LEFT / RIGHT page through.
 */
export class StylesScene extends Phaser.Scene {
  private page = 0;

  constructor() {
    super('Styles');
  }

  create(data?: { page?: number }) {
    pixelView(this);
    this.page = data?.page ?? Number(new URLSearchParams(location.search).get('page') ?? 1) - 1;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, P.night).setOrigin(0);
    [this.fonts, this.display, this.labels, this.ui, this.largeTrial][Phaser.Math.Clamp(this.page, 0, PAGES - 1)].call(this);
    this.add.bitmapText(GAME_WIDTH - 4, GAME_HEIGHT - 8, 'fontPlain', `STYLES ${this.page + 1}/${PAGES}  < >`).setOrigin(1, 0).setLetterSpacing(-1).setTint(P.steel);
    this.input.keyboard?.on('keydown-RIGHT', () => this.scene.restart({ page: (this.page + 1) % PAGES }));
    this.input.keyboard?.on('keydown-LEFT', () => this.scene.restart({ page: (this.page + PAGES - 1) % PAGES }));
  }

  /** A grey caption naming the style (where it's used). */
  private cap(x: number, y: number, t: string) {
    return this.add.bitmapText(x, y, 'fontPlain', t.toUpperCase()).setLetterSpacing(-1).setTint(P.steel);
  }

  private head(x: number, y: number, t: string) {
    return this.add.bitmapText(x, y, 'fontPlain', t.toUpperCase()).setLetterSpacing(-1).setTint(P.peach);
  }

  private bt(x: number, y: number, font: string, t: string, tint?: number, scale = 1) {
    const o = this.add.bitmapText(x, y, font, t).setLetterSpacing(-1).setScale(scale);
    if (tint !== undefined) o.setTint(tint);
    return o;
  }

  /** Page 1: the bitmap fonts and the in-world popup styles. */
  private fonts() {
    this.head(4, 3, 'BITMAP FONTS (MICRO 5)');
    this.bt(4, 12, 'font', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789 !?.,:-+/%');
    this.cap(250, 12, 'font: white, ink outline');
    this.bt(4, 21, 'font', 'SCORE 12345', undefined, 2);
    this.cap(100, 26, 'font 2x: score, PERFECT! / GOOD!');
    this.bt(4, 38, 'font', 'HP  SP  SLEEPY PINES: 12% WRECKED', P.silver);
    this.cap(180, 38, 'silver: HUD labels');
    this.bt(4, 47, 'font', 'SMASHED 12  EATEN 3  -20', P.bloodLight);
    this.cap(180, 47, 'bloodLight: counters, damage');
    this.bt(4, 56, 'font', 'COMBO X4  PRESS Q!  CARS LEFT: 9', P.yellow);
    this.cap(180, 56, 'yellow: combo, hints, tallies');
    this.add.rectangle(3, 65, 150, 9, P.white).setOrigin(0);
    this.bt(5, 66, 'fontInk', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123');
    this.cap(180, 66, 'fontInk: ink, no outline (bubbles)');
    this.bt(4, 77, 'fontPlain', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123', P.white);
    this.cap(180, 77, 'fontPlain: no outline, tinted (map, panels)');

    this.head(4, 92, 'POPUP STYLES (TextStyle in Popups.ts)');
    this.bt(4, 101, 'font', 'KRUNCH!', P.bloodLight, 2);
    this.cap(80, 105, 'sfx: red 2x (word / soundWord)');
    this.bt(4, 119, 'font', 'AAAH!  HELP ME!', P.silver);
    this.cap(80, 119, 'squeal: grey 1x (scream, held, throw)');
    this.bt(4, 129, 'font', 'BUS-TED!', P.yellow, 3);
    this.cap(110, 136, 'comment: yellow 3x (BUS-TED!, PERFECT!)');
    this.bt(4, 150, 'font', '+27 HP', P.monsterLight);
    this.bt(36, 150, 'font', 'MISS', P.silver);
    this.bt(58, 150, 'font', '3/8', P.white);
    this.cap(80, 150, 'info: 1x in its own colour (text)');

    this.head(4, 164, 'SPEECH BUBBLE (Popups.say)');
    new Popups(this).say('NOW SHOWING: ME!', () => ({ x: 20, y: 196, dir: 1 }), 1e9);
    this.cap(110, 185, 'white 9-slice, fontInk');
  }

  /** Page 2: the display fonts (shout plates and pixel-snapped labels). */
  private display() {
    this.head(4, 3, 'SHOUT PLATES (makeShout, ANTON)');
    let y = 12;
    const shouts: [string, number, number, 'red' | undefined, string][] = [
      ['CHOOSE YOUR GIANT', 16, 2, undefined, '16: select title'],
      ['THE CAMPAIGN', 18, 2, undefined, '18: map title, small combo'],
      ['RAMPAGE!', 20, 2, undefined, '20: combo tiers'],
      ['MONSTROUS!', 22, 2, undefined, '22: big combo'],
      ['LEVEL CLEARED!', 26, 3, undefined, '26: results, title cards'],
      ['THE END', 30, 3, 'red', '30 red: end screen'],
    ];
    for (const [t, size, depth, tone, note] of shouts) {
      // (the last one goes top right: no room left under the others)
      if (tone === 'red') y = 12;
      const x = tone === 'red' ? 250 : 4;
      const img = this.add.image(x, y, makeShout(this, t, { size, depth, tone })).setOrigin(0);
      if (tone === 'red') this.cap(x, y + Math.round(img.height) + 2, note);
      else this.cap(Math.round(img.width) + 8, y + Math.round(img.height / 2) - 3, note);
      y += Math.round(img.height) + 1;
    }
  }

  /** Page 3: the pixel-snapped TTF labels (VT323, Barlow), at their in-game size. */
  private labels() {
    this.head(4, 3, 'LABELS (makeLabel), IN-GAME SIZE');
    let ly = 14;
    const label = (t: string, size: number, col: number, family: string, bold: boolean, outline: boolean, stroke: number, scale: number, note: string) => {
      const img = this.add.image(4, ly, makeLabel(this, t, size, col, family, bold, outline, stroke)).setOrigin(0).setScale(scale);
      this.cap(4, Math.round(ly + img.displayHeight + 1), note);
      ly += Math.round(img.displayHeight) + 12;
    };
    label('MAXINE', 22.2, P.pink, BAND_FONT, false, true, 1, 1, 'VT323: select screen name');
    label('CITY WRECKED!', 44.4, P.white, BAND_FONT, true, false, 1, 1, 'VT323 bold, no outline: red band (44 / 33 / 22, tinted yellow)');
    label('START GAME', 26, P.white, BUTTON_FONT, false, true, 1, 0.5, 'Barlow ExtraBold: buttons');
    label('[ESC]  [ENTER]', 18, P.white, LABEL_FONT, false, true, 2, 0.5, 'Barlow SemiBold, 2px stroke: nav');
    label('© 2026', 8, P.silver, LABEL_FONT, false, true, 1, 0.5, 'Barlow SemiBold: copyright');
  }

  /** Page 4: the UI pieces (buttons, panels, the band, nav hints, sound). */
  private ui() {
    this.head(4, 3, 'BUTTONS (UiButton): normal / selected');
    new UiButton(this, 48, 24, 'START GAME', 'primary', () => {});
    new UiButton(this, 48, 50, 'CONTROLS', 'default', () => {});
    new UiButton(this, 140, 24, 'START GAME', 'primary', () => {}).setSelected(true);
    new UiButton(this, 140, 50, 'CONTROLS', 'default', () => {}).setSelected(true);

    this.head(4, 70, 'PANELS (panel): default / high');
    panel(this, 4, 80, 90, 44, 'default');
    this.bt(14, 90, 'fontPlain', 'MAP INFO, CONTROLS', P.white);
    panel(this, 100, 80, 90, 44, 'high');
    this.bt(110, 90, 'fontPlain', 'SELECT, RESULTS,', P.white);
    this.bt(110, 98, 'fontPlain', 'GAME OVER, END', P.white);

    this.head(200, 3, 'BIG BAND (banner.png + VT323)');
    const key = makeLabel(this, 'CITY WRECKED!', 22.2, P.white, BAND_FONT, true, false);
    const textW = this.textures.get(key).getSourceImage().width as number;
    this.add.nineslice(290, 14, 'banner', undefined, Math.max(170, textW + 88), 71, 60, 60, 0, 0).setOrigin(0.5, 0).setScale(0.5);
    this.add.image(290, 30, key).setOrigin(0.5).setScale(0.5);
    this.cap(200, 56, '(shown here at half size)');

    this.head(200, 70, 'LETTERBOX HUD (mini-games)');
    this.add.rectangle(200, 80, 180, 44, P.ink).setOrigin(0);
    this.bt(290, 83, 'font', 'CAR 1/3  LEFT 12   45', P.white).setOrigin(0.5, 0);
    this.bt(290, 114, 'font', 'TAP F ON THE BEAT!', P.yellow).setOrigin(0.5, 0);
    this.cap(204, 96, 'clock (top), hint (bottom bar)');

    this.head(4, 134, 'NAV HINTS + SOUND TOGGLE');
    soundToggle(this, { x: 4, y: 144, key: false });
    navHints(this, { back: () => {}, next: () => {}, lift: 6 });
  }

  /** Page 5: trial of VT323 as the large tier (3x and up): today's look left, VT323 right. */
  private largeTrial() {
    this.head(4, 3, 'LARGE TIER: NOW');
    this.head(196, 3, 'LARGE TIER: VT323');
    this.add.rectangle(192, 0, 1, GAME_HEIGHT, P.slate).setOrigin(0);
    // a VT323 label: `px` its pixel size in game pixels (a font pixel = size / 11.1), drawn 1:1 on the canvas
    const vt = (x: number, y: number, t: string, col: number, px: number, bold = false, outline = true) =>
      this.add.image(x, y, makeLabel(this, t, 11.1 * px * 2, col, BAND_FONT, bold, outline)).setOrigin(0).setScale(0.5);
    // comment popups (3x)
    this.bt(4, 14, 'font', 'BUS-TED!', P.yellow, 3);
    vt(196, 12, 'BUS-TED!', P.yellow, 2, true);
    this.cap(100, 22, 'comment 3x');
    this.bt(4, 38, 'font', 'PERFECT!', P.yellow, 3);
    vt(196, 36, 'PERFECT!', P.yellow, 2, true);
    // select screen name
    this.add.image(4, 62, makeLabel(this, 'MAXINE', 22.2, P.pink, BAND_FONT)).setOrigin(0);
    vt(196, 62, 'MAXINE', P.pink, 2);
    this.cap(100, 70, 'select name');
    // buttons
    new UiButton(this, 48, 100, 'START GAME', 'primary', () => {});
    new UiButton(this, 140, 100, 'CONTROLS', 'default', () => {});
    for (const [x, t, col] of [[240, 'START GAME', 0], [332, 'CONTROLS', 1]] as const) {
      this.add.image(x, 100, 'buttons', col).setScale(0.5);
      this.add.image(x, 100, makeLabel(this, t, 22.2, P.white, BAND_FONT, true)).setOrigin(0.5).setScale(0.5);
    }
    // game over headline (font 2x today)
    this.bt(4, 124, 'font', 'MAXINE DEFEATED!', P.bloodLight, 2);
    vt(196, 122, 'MAXINE DEFEATED!', P.bloodLight, 1.5, true);
    this.cap(4, 138, 'game over headline');
    // title card subtitle
    this.bt(4, 152, 'font', 'THIS TOWN IS ABOUT TO GET INTERESTING', P.yellow);
    vt(196, 150, 'THIS TOWN IS ABOUT TO GET INTERESTING', P.yellow, 1);
    this.cap(4, 162, 'title card line (1x stays micro 5)');
  }
}
