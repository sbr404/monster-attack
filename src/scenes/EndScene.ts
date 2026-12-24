import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { makeShout, ShoutSize } from '../assets/art/shout';
import { rubbleFrame } from '../assets/art/rubble';
import { STAIN_FRAMES, tileFrame, type BuildingStyle } from '../assets/art/tiles';
import { getCharacter } from '../config/characters';
import { GAME_WIDTH, GROUND_Y, RES, TILE } from '../config/game';
import { LEVELS } from '../config/levels';
import { Palette as P } from '../config/palette';
import { InputMap } from '../systems/Input';
import { Progress } from '../systems/Progress';
import { Sfx } from '../systems/audio/Sfx';
import { Music } from '../systems/audio/Music';
import { formatStat, RESULT_ROWS } from './ResultsScene';
import { pixelView } from '../systems/View';import { navHints } from '../systems/NavHints';
import { soundToggle } from '../systems/SoundToggle';
import { wipe } from './WipeScene';
import { panel } from '../systems/Panel';



/**
 * The campaign is won: the last city in ruins (broken stumps of buildings, rubble, a street
 * soaked in blood), the giant standing over it, and the totals of every level. Enter: title.
 */
export class EndScene extends Phaser.Scene {
  private input2!: InputMap;
  private ready = false;

  constructor() {
    super('End');
  }

  create() {
    Music.of(this).play('credits');
    pixelView(this);
    this.input2 = new InputMap(this);
    this.ready = false;
    const rnd = new Phaser.Math.RandomDataGenerator(['the-end']);

    // --- a red night over the ruins
    this.add.image(0, 0, 'sky').setOrigin(0).setTint(P.bloodLight);
    this.add.tileSprite(0, GROUND_Y - 106, GAME_WIDTH, 110, 'skylineFar').setOrigin(0).setTint(P.bloodDark);
    this.add.tileSprite(0, GROUND_Y - 96, GAME_WIDTH, 110, 'skylineNear').setOrigin(0).setTint(P.purple).setTilePosition(60, 0);

    // --- stumps of buildings: a few broken storeys each, crumbling at the top, blood up the walls
    const styles: BuildingStyle[] = ['brick', 'concrete', 'office', 'corp'];
    const tiles = this.add.blitter(0, 0, 'tiles');
    const stains = this.add.blitter(0, 0, 'tiles');
    let x = -8;
    while (x < GAME_WIDTH) {
      const style = styles[rnd.between(0, styles.length - 1)];
      const cols = rnd.between(4, 8);
      for (let c = 0; c < cols; c++) {
        const rows = rnd.between(2, 7) + (c > 0 && c < cols - 1 ? 2 : 0);
        for (let r = 0; r < rows; r++) {
          const top = r === rows - 1;
          const type = r % 2 === 1 && c % 2 === 1 ? 'window' : 'wall';
          const y = GROUND_Y - (r + 1) * TILE;
          tiles.create(x + c * TILE, y, Assets.frame('tiles', tileFrame(style, type, top ? 2 : rnd.between(0, 2) === 2 ? 1 : 0)));
          if (r < 3 && rnd.frac() < 0.35) stains.create(x + c * TILE, y, Assets.frame('tiles', STAIN_FRAMES[rnd.between(0, 3)])).setTint(rnd.pick([P.blood, P.bloodDark, P.bloodLight]));
        }
      }
      // its rubble heap at the foot
      const bx = x + rnd.between(-4, 8);
      this.add.image(bx, GROUND_Y + 1, 'rubble', Assets.frame('rubble', rubbleFrame(style, 'left'))).setOrigin(0, 1);
      for (let k = 1; k < Math.ceil(cols / 2); k++) this.add.image(bx + k * 16, GROUND_Y + 1, 'rubble', Assets.frame('rubble', rubbleFrame(style, `mid${rnd.between(0, 2)}` as 'mid0'))).setOrigin(0, 1);
      this.add.image(bx + Math.ceil(cols / 2) * 16, GROUND_Y + 1, 'rubble', Assets.frame('rubble', rubbleFrame(style, 'right'))).setOrigin(0, 1);
      x += cols * TILE + rnd.between(14, 40);
    }

    // --- the street, awash
    this.add.tileSprite(0, GROUND_Y, GAME_WIDTH, 20, 'street').setOrigin(0);
    const gore = this.add.blitter(0, 0, 'particles');
    for (let i = 0; i < 90; i++) {
      const f = rnd.pick(['splatS', 'splatM', 'splatL', 'splatL', 'px2', 'drop']);
      gore.create(rnd.between(0, GAME_WIDTH), GROUND_Y - 3 + rnd.between(0, 14), Assets.frame('particles', f)).setTint(rnd.pick([P.blood, P.bloodDark, P.bloodLight]));
    }
    for (let i = 0; i < 14; i++) gore.create(rnd.between(0, GAME_WIDTH), GROUND_Y - 4 + rnd.between(0, 10), Assets.frame('particles', rnd.pick(['bone', 'skull', 'flatPerson', 'gibArm', 'gibLeg'])));

    // --- the giant, triumphant
    const def = getCharacter(this.registry.get('character'));
    const giant = this.add.sprite(118, GROUND_Y + 2, `${def.anim}_idle`).setOrigin(def.centerX / def.frameWidth, def.feetY / def.frameHeight);
    const victory = `${def.anim}_victory`;
    const play = () => giant.play(this.anims.exists(victory) ? victory : `${def.anim}_idle`);
    play();
    giant.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.time.delayedCall(1800, play));

    // --- the words, and the totals
    const title = this.add.image(GAME_WIDTH / 2, 20, makeShout(this, 'THE END', { size: ShoutSize.big, depth: 3, tone: 'red' })).setOrigin(0.5).setScale(2 / RES);
    this.time.delayedCall(80, () => title.setScale(1 / RES));
    this.add.bitmapText(GAME_WIDTH / 2, 41, 'font', `${def.name} RULES THE RUINS`).setOrigin(0.5, 0).setLetterSpacing(-1).setTint(def.nameColor);

    const px = 214;
    const py = 60;
    panel(this, px - 12, py - 10, GAME_WIDTH - px + 8, 138, 'high');
    const t = Progress.totals();
    RESULT_ROWS.forEach(([label, key], i) => {
      this.add.bitmapText(px, py + i * 10, 'font', label).setLetterSpacing(-1).setTint(P.silver);
      this.add.bitmapText(GAME_WIDTH - 12, py + i * 10, 'font', formatStat(key, t[key])).setOrigin(1, 0).setLetterSpacing(-1).setTint(key === 'score' ? P.yellow : P.white);
    });
    LEVELS.forEach((lv, i) => {
      const r = Progress.data.last[lv.id];
      const y = py + 84 + i * 9;
      this.add.bitmapText(px, y, 'font', lv.name).setLetterSpacing(-1).setTint(P.peach);
      this.add.bitmapText(GAME_WIDTH - 12, y, 'font', r ? formatStat('score', r.score) : '-').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.white);
    });

    soundToggle(this);
    navHints(this, { next: () => this.ready && wipe(this, () => this.scene.start('Title')) });
    Sfx.of(this).play('victory', { vol: 0.9 });
    this.time.delayedCall(1200, () => (this.ready = true));
  }

  update() {
    if (this.ready && this.input2.pressed('start')) wipe(this, () => this.scene.start('Title'));
  }
}
