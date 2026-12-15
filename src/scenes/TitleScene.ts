import * as Phaser from 'phaser';
import { Progress } from '../systems/Progress';
import { makeLabel, makeShout } from '../assets/art/shout';
import { CHARACTERS, getCharacter } from '../config/characters';
import { CONTROL_HELP } from '../config/controls';
import { GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config/game';
import { Palette as P } from '../config/palette';
import { Sfx } from '../systems/audio/Sfx';
import { InputMap } from '../systems/Input';
import { pixelView } from '../systems/View';

/** Right-hand column: name plate, blurb and buttons. */
const COL_X = 172;
const COL_W = 196;
const COL_CX = COL_X + COL_W / 2;

/**
 * Start screen: title, credit, character select (Left/Right or the arrows), a short
 * blurb, a CRUSH THEM! button (Enter) and a SHOW CONTROLS button (C) that opens a popup.
 */
export class TitleScene extends Phaser.Scene {
  private input2!: InputMap;
  private index = 0;
  private hero!: Phaser.GameObjects.Sprite;
  private heroName!: Phaser.GameObjects.Image;
  private namePlate!: Phaser.GameObjects.Rectangle;
  private popup: Phaser.GameObjects.Container | null = null;
  private keyC!: Phaser.Input.Keyboard.Key;
  /** Secret: V jumps to the test street with every mini-game building. */
  private keyV!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;

  constructor() {
    super('Title');
  }

  create() {
    pixelView(this);
    this.popup = null;
    this.input2 = new InputMap(this);
    this.keyC = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.C);
    this.keyV = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.V);
    this.keyEsc = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.add.image(0, 0, 'sky').setOrigin(0);
    this.add.tileSprite(0, GROUND_Y - 96, GAME_WIDTH, 110, 'skylineFar').setOrigin(0);
    this.add.tileSprite(0, GROUND_Y - 86, GAME_WIDTH, 110, 'skylineNear').setOrigin(0).setTilePosition(60, 0);
    this.add.tileSprite(0, GROUND_Y, GAME_WIDTH, 20, 'street').setOrigin(0);

    // title plate + credit
    const title = this.add.image(GAME_WIDTH / 2, 4, makeShout(this, 'MONSTER ATTACK', { size: 34, depth: 3 })).setOrigin(0.5, 0);
    this.tweens.add({ targets: title, y: 6, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onUpdate: () => (title.y = Math.round(title.y)) });
    this.add.bitmapText(GAME_WIDTH / 2, title.y + title.height + 3, 'font', 'A S. F. BENJAMIN GAME').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.silver);

    // the giant, standing on the street on the left
    this.index = Math.max(0, CHARACTERS.indexOf(getCharacter(this.registry.get('character'))));
    this.hero = this.add.sprite(84, GROUND_Y, 'monster');
    this.time.addEvent({
      delay: 2400,
      loop: true,
      callback: () => {
        const a = getCharacter(this.registry.get('character')).anim;
        this.hero.play(`${a}_punch`).once('animationcomplete', () => this.hero.play(`${a}_idle`));
      },
    });

    // name plate with arrows
    const plateY = 100;
    this.namePlate = this.add.rectangle(COL_CX, plateY, COL_W - 36, 24, P.ink, 0.9).setStrokeStyle(1, P.white);
    this.heroName = this.add.image(COL_CX, plateY, '__DEFAULT').setOrigin(0.5);
    if (CHARACTERS.length > 1) {
      this.arrow(COL_X + 8, plateY, '<', -1);
      this.arrow(COL_X + COL_W - 8, plateY, '>', 1);
    }
    this.showCharacter();

    // the pitch
    const blurb = ['HUNGER DRAINS YOU. EAT TO SURVIVE.', 'LEVEL THE CITY.'];
    blurb.forEach((line, i) =>
      this.add.bitmapText(COL_CX, 120 + i * 10, 'font', line).setOrigin(0.5, 0).setLetterSpacing(-1).setTint(i === 1 ? P.yellow : P.peach),
    );

    // buttons
    const crush = this.add.image(COL_CX, 148, makeShout(this, 'CRUSH THEM!', { size: 16, depth: 2, tone: 'red' })).setOrigin(0.5, 0);
    this.button(crush, () => this.start());
    const ctrlBg = this.add.rectangle(COL_CX, GAME_HEIGHT - 14, 104, 13, P.night, 0.95).setStrokeStyle(1, P.silver);
    const ctrlText = this.add.bitmapText(COL_CX, GAME_HEIGHT - 18, 'font', 'SHOW CONTROLS (C)').setOrigin(0.5, 0).setLetterSpacing(-1);
    this.button(ctrlBg, () => this.toggleControls(), ctrlText);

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

  private arrow(x: number, y: number, ch: string, dir: number) {
    const t = this.add.bitmapText(x, y - 7, 'font', ch).setOrigin(0.5, 0).setScale(2).setLetterSpacing(-1).setTint(P.yellow);
    t.setInteractive({ useHandCursor: true }).on('pointerdown', () => !this.popup && this.cycle(dir));
    this.tweens.add({ targets: t, x: x + dir, duration: 300, yoyo: true, repeat: -1, onUpdate: () => (t.x = Math.round(t.x)) });
  }

  private cycle(dir: number) {
    const n = CHARACTERS.length;
    this.index = (this.index + n + dir) % n;
    this.showCharacter();
    Sfx.of(this).play('select');
  }

  private showCharacter() {
    const def = CHARACTERS[this.index];
    this.registry.set('character', def.id);
    // small sprites are doubled so every giant looks giant on the title
    const scale = def.frameHeight <= 64 ? 2 : 1;
    this.hero.setOrigin(def.centerX / def.frameWidth, def.feetY / def.frameHeight).setScale(scale).play(`${def.anim}_idle`);
    this.heroName.setTexture(makeLabel(this, def.name, 18, def.nameColor));
    this.namePlate.setStrokeStyle(1, def.nameColor);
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
    c.add(this.add.rectangle(x, y, w, h, P.night, 0.97).setOrigin(0).setStrokeStyle(1, P.yellow));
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

  private start() {
    if (this.popup) return;
    // (a character-select screen with stats will sit between here and the map)
    this.scene.start('Map');
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.keyC) || (this.popup && Phaser.Input.Keyboard.JustDown(this.keyEsc))) this.toggleControls();
    if (this.popup) return;
    if (Phaser.Input.Keyboard.JustDown(this.keyV)) {
      this.scene.start('Game', { level: 0 });
      return;
    }
    if (this.input2.pressed('left')) this.cycle(-1);
    else if (this.input2.pressed('right')) this.cycle(1);
    if (this.input2.pressed('start')) this.start();
  }
}
