import * as Phaser from 'phaser';
import { CHARACTERS, getCharacter } from '../config/characters';
import { CONTROL_HELP } from '../config/controls';
import { GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config/game';
import { Palette as P } from '../config/palette';
import { InputMap } from '../systems/Input';

/** Start screen: title, controls, press-to-start. */
export class TitleScene extends Phaser.Scene {
  private input2!: InputMap;
  private index = 0;
  private hero!: Phaser.GameObjects.Sprite;
  private heroName!: Phaser.GameObjects.BitmapText;

  constructor() {
    super('Title');
  }

  create() {
    this.input2 = new InputMap(this);
    this.add.image(0, 0, 'sky').setOrigin(0);
    this.add.tileSprite(0, GROUND_Y - 96, GAME_WIDTH, 110, 'skylineFar').setOrigin(0);
    this.add.tileSprite(0, GROUND_Y - 86, GAME_WIDTH, 110, 'skylineNear').setOrigin(0).setTilePosition(60, 0);
    this.add.tileSprite(0, GROUND_Y, GAME_WIDTH, 20, 'street').setOrigin(0);

    const title = this.add.bitmapText(GAME_WIDTH / 2, 14, 'font', 'MONSTER ATTACK').setOrigin(0.5, 0).setScale(3).setLetterSpacing(-1).setTint(P.yellow);
    this.tweens.add({ targets: title, y: 17, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onUpdate: () => (title.y = Math.round(title.y)) });
    this.add.bitmapText(GAME_WIDTH / 2, 40, 'font', 'EAT THE CITY. LITERALLY.').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.peach);

    // character select (Left / Right)
    this.index = Math.max(0, CHARACTERS.indexOf(getCharacter(this.registry.get('character'))));
    this.hero = this.add.sprite(70, GROUND_Y, 'monster');
    this.heroName = this.add.bitmapText(70, 52, 'font', '').setOrigin(0.5, 0).setLetterSpacing(-1);
    if (CHARACTERS.length > 1) {
      this.add.bitmapText(70, 61, 'font', '< LEFT / RIGHT >').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.silver);
    }
    this.showCharacter();
    this.time.addEvent({
      delay: 2400,
      loop: true,
      callback: () => {
        const a = getCharacter(this.registry.get('character')).anim;
        this.hero.play(`${a}_punch`).once('animationcomplete', () => this.hero.play(`${a}_idle`));
      },
    });

    // controls panel
    const x0 = 150;
    let y = 64;
    this.add.bitmapText(x0, y, 'font', 'CONTROLS').setLetterSpacing(-1).setTint(P.yellow);
    y += 11;
    for (const [keys, action] of CONTROL_HELP) {
      this.add.bitmapText(x0, y, 'font', keys).setLetterSpacing(-1).setTint(P.white);
      this.add.bitmapText(x0 + 76, y, 'font', action).setLetterSpacing(-1).setTint(P.silver);
      y += 9;
    }
    this.add.bitmapText(x0, y + 4, 'font', 'HUNGER DRAINS YOUR HP.').setLetterSpacing(-1).setTint(P.peach);
    this.add.bitmapText(x0, y + 13, 'font', 'EAT PEOPLE TO SURVIVE.').setLetterSpacing(-1).setTint(P.peach);

    const prompt = this.add.bitmapText(GAME_WIDTH / 2, GAME_HEIGHT - 12, 'font', 'PRESS ENTER TO RAMPAGE').setOrigin(0.5).setLetterSpacing(-1).setTint(P.white);
    this.time.addEvent({ delay: 400, loop: true, callback: () => prompt.setVisible(!prompt.visible) });
  }

  private showCharacter() {
    const def = CHARACTERS[this.index];
    this.registry.set('character', def.id);
    // small sprites are doubled so every giant looks giant on the title
    const scale = def.frameHeight <= 64 ? 2 : 1;
    this.hero.setOrigin(def.centerX / def.frameWidth, def.feetY / def.frameHeight).setScale(scale).play(`${def.anim}_idle`);
    this.heroName.setText(def.name).setTint(def.nameColor);
  }

  update() {
    if (this.input2.pressed('left') || this.input2.pressed('right')) {
      const n = CHARACTERS.length;
      this.index = (this.index + (this.input2.pressed('left') ? n - 1 : 1)) % n;
      this.showCharacter();
    }
    if (this.input2.pressed('start')) this.scene.start('Game', { level: 1 });
  }
}
