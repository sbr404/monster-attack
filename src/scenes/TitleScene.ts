import * as Phaser from 'phaser';
import { Progress } from '../systems/Progress';
import { PLAYABLE, getCharacter } from '../config/characters';
import { CONTROL_HELP } from '../config/controls';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';
import { Sfx } from '../systems/audio/Sfx';
import { Music } from '../systems/audio/Music';
import { soundToggle } from '../systems/SoundToggle';
import { InputMap } from '../systems/Input';
import { pixelView } from '../systems/View';
import { LABEL_FONT, makeLabel } from '../assets/art/shout';
import { UiButton } from '../systems/UiButton';
import { StreetSmoke } from '../systems/StreetSmoke';
import { wipe } from './WipeScene';
import { panel } from '../systems/Panel';


/** The buttons' column, under the logo. */
const COL_CX = GAME_WIDTH / 2;
/** Where the giant stands (on the background's street). */
const HERO_X = 52;
const HERO_FEET = 200;
/** The logo layer's rows above this bob; the credit below stays put. */
const LOGO_H = 126;
/**
 * Start screen: title, credit, the last chosen giant, a short blurb, a CRUSH THEM! button (Enter) and a SHOW CONTROLS button (C) that opens a popup.
 */
export class TitleScene extends Phaser.Scene {
  private input2!: InputMap;
  private index = 0;
  private hero!: Phaser.GameObjects.Sprite;
  private popup: Phaser.GameObjects.Container | null = null;
  private keyC!: Phaser.Input.Keyboard.Key;
  /** Secret: V jumps to the test street with every mini-game building. */
  private keyV!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private smoke!: StreetSmoke;
  private menu: UiButton[] = [];
  private sel = 0;


  constructor() {
    super('Title');
  }

  create() {
    Music.of(this).play('theme');
    Music.of(this).prepare('lobby', 'rampage1', 'minigame');
    soundToggle(this);
    pixelView(this);
    this.popup = null;
    this.input2 = new InputMap(this);
    this.keyC = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.C);
    this.keyV = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.V);
    this.keyEsc = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    // up / down move the selection (key events: the input map reads these keys too)
    const step = (d: number) => !this.popup && this.select((this.sel + d + this.menu.length) % this.menu.length);
    for (const k of ['UP', 'W']) this.input.keyboard!.on(`keydown-${k}`, () => step(-1));
    for (const k of ['DOWN', 'S']) this.input.keyboard!.on(`keydown-${k}`, () => step(1));
    this.events.once('shutdown', () => ['UP', 'W', 'DOWN', 'S'].forEach((k) => this.input.keyboard!.off(`keydown-${k}`)));
    // layers (public/ui/title/): the street at dusk, the dimmer, the logo (with the credit at the bottom)
    // smoke and embers go between the background and the dimmer, so they're dimmed with it
    this.add.image(0, 0, 'titleBg').setOrigin(0).setDepth(-3);
    // the flattened car's smoke goes in front of the giant (she's added later at depth 0)
    this.smoke = new StreetSmoke(this, -2, 1);
    this.add.image(0, 0, 'titleDim').setOrigin(0).setDepth(-1);
    const logo = this.add.image(0, 0, 'titleLogo').setOrigin(0).setCrop(0, 0, GAME_WIDTH, LOGO_H);
    this.add.image(0, 0, 'titleLogo').setOrigin(0).setCrop(0, LOGO_H, GAME_WIDTH, GAME_HEIGHT - LOGO_H);
    this.tweens.add({ targets: logo, y: 2, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onUpdate: () => (logo.y = Math.round(logo.y)) });

    // the giant, standing on the street on the left
    this.index = Math.max(0, PLAYABLE.indexOf(getCharacter(this.registry.get('character'))));
    this.hero = this.add.sprite(HERO_X, HERO_FEET, 'monster');
    this.time.addEvent({
      delay: 2400,
      loop: true,
      callback: () => {
        const a = getCharacter(this.registry.get('character')).anim;
        this.hero.play(`${a}_punch`).once('animationcomplete', () => this.hero.play(`${a}_idle`));
      },
    });

    this.showCharacter();

    // buttons
    // buttons (up / down or hover to select, Enter or click to press; C still opens the controls)
    this.menu = [
      new UiButton(this, COL_CX, 142, 'CRUSH THEM!', 'primary', () => this.start(), () => this.select(0)),
      new UiButton(this, COL_CX, 164, 'CONTROLS', 'default', () => this.toggleControls(), () => this.select(1)),
    ];
    this.select(0);

    // copyright, lower right (Barlow at half size, like the button labels)
    this.add.image(GAME_WIDTH - 4, GAME_HEIGHT - 3, makeLabel(this, '© 2026', 8, P.silver, LABEL_FONT)).setOrigin(1, 1).setScale(0.5);

    // a saved campaign can be wiped (click twice)
    if (Progress.started) {
      const reset = this.add.bitmapText(GAME_WIDTH - 4, 4, 'font', 'RESET PROGRESS').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.gray);
      let armed = false;
      reset.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        if (!armed) {
          armed = true;
          reset.setText('SURE? CLICK AGAIN').setTint(P.bloodLight);
          this.time.delayedCall(3000, () => armed && reset.active && (armed = false, reset.setText('RESET PROGRESS').setTint(P.gray)));
          return;
        }
        Progress.reset();
        armed = false;
        reset.setText('PROGRESS RESET').setTint(P.silver).disableInteractive();
        Sfx.of(this).play('select');
      });
    }
  }

  /** A clickable thing: hand cursor, hops up 1px and brightens on hover. */
  private button(o: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle, onClick: () => void, label?: Phaser.GameObjects.BitmapText) {
    const y0 = o.y;
    const ly0 = label?.y ?? 0;
    o.setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        o.y = y0 - 1;
        if (label) {
          label.y = ly0 - 1;
          label.setTint(P.yellow);
        }
        if (o instanceof Phaser.GameObjects.Rectangle) o.setStrokeStyle(1, P.yellow);
      })
      .on('pointerout', () => {
        o.y = y0;
        if (label) {
          label.y = ly0;
          label.clearTint();
        }
        if (o instanceof Phaser.GameObjects.Rectangle) o.setStrokeStyle(1, P.silver);
      })
      .on('pointerdown', () => {
        if (this.popup && o.depth < 100) return; // the popup is on top: only its own button works
        onClick();
      });
  }

  /** The giant picked last stands on the street (she's chosen on the next screen). */
  private showCharacter() {
    const def = PLAYABLE[this.index];
    // small sprites are doubled so every giant looks giant on the title
    const scale = def.frameHeight <= 64 ? 2 : 1;
    this.hero.setOrigin(def.centerX / def.frameWidth, def.feetY / def.frameHeight).setScale(scale).play(`${def.anim}_idle`);
  }

  /** The controls list in a popup panel over everything. */
  private toggleControls() {
    if (this.popup) {
      this.popup.destroy();
      this.popup = null;
      return;
    }
    const w = 240;
    const h = 24 + CONTROL_HELP.length * 9 + 22;
    const x = Math.round((GAME_WIDTH - w) / 2);
    const y = Math.round((GAME_HEIGHT - h) / 2);
    const c = this.add.container(0, 0).setDepth(100);
    this.popup = c;
    c.add(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, P.ink, 0.6).setOrigin(0).setInteractive()); // swallow clicks behind
    c.add(panel(this, x - 12, y - 10, w + 24, h + 20, 'default'));
    c.add(this.add.bitmapText(GAME_WIDTH / 2, y + 6, 'font', 'CONTROLS').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.yellow));
    CONTROL_HELP.forEach(([keys, action], i) => {
      c.add(this.add.bitmapText(x + 12, y + 20 + i * 9, 'font', keys).setLetterSpacing(-1).setTint(P.white));
      c.add(this.add.bitmapText(x + 90, y + 20 + i * 9, 'font', action).setLetterSpacing(-1).setTint(P.silver));
    });
    const close = this.add.rectangle(GAME_WIDTH / 2, y + h - 10, 60, 12, P.slate).setStrokeStyle(1, P.silver).setDepth(101);
    const closeText = this.add.bitmapText(GAME_WIDTH / 2, y + h - 14, 'font', 'CLOSE').setOrigin(0.5, 0).setLetterSpacing(-1);
    c.add([close, closeText]);
    this.button(close, () => this.toggleControls(), closeText);
    Sfx.of(this).play('select');
  }

  private select(i: number) {
    if (this.popup) return;
    if (i !== this.sel && this.menu.length) Sfx.of(this).play('select', { vol: 0.4 });
    this.sel = i;
    this.menu.forEach((b, k) => b.setSelected(k === i));
  }

  private start() {
    if (this.popup) return;
    wipe(this, () => this.scene.start('Select'));
  }

  update(_t: number, dms: number) {
    this.smoke.update(Math.min(0.05, dms / 1000));
    if (Phaser.Input.Keyboard.JustDown(this.keyC) || (this.popup && Phaser.Input.Keyboard.JustDown(this.keyEsc))) this.toggleControls();
    if (this.popup) return;
    if (Phaser.Input.Keyboard.JustDown(this.keyV)) {
      wipe(this, () => this.scene.start('Game', { level: 0 }));
      return;
    }
    if (this.input2.pressed('start')) this.menu[this.sel].press();
  }
}
