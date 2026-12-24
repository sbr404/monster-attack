import * as Phaser from 'phaser';
import { Music } from '../systems/audio/Music';
import { largeLabel } from '../assets/art/shout';
import { getCharacter } from '../config/characters';
import { CameraTuning, GAME_WIDTH, RES } from '../config/game';
import { Palette as P } from '../config/palette';
import { InputMap } from '../systems/Input';
import { pixelView } from '../systems/View';
import { navHints } from '../systems/NavHints';
import { soundToggle } from '../systems/SoundToggle';
import { wipe } from './WipeScene';
import { panel } from '../systems/Panel';



/** Overlay shown on top of the (still running) GameScene after the monster faints. Enter: retry the level; Esc (GameScene): the map. */
export class GameOverScene extends Phaser.Scene {
  private input2!: InputMap;
  private ready = false;

  constructor() {
    super('GameOver');
  }

  private level = 1;

  create(data: { score: number; name?: string; level?: number }) {
    Music.of(this).jingle('gameover', { stop: true });
    pixelView(this);
    this.ready = false;
    this.level = data.level ?? 1;
    this.input2 = new InputMap(this);
    panel(this, 24, 70, GAME_WIDTH - 48, 82, 'high');
    this.add.image(GAME_WIDTH / 2, 80, largeLabel(this, `${data.name ?? 'THE GIANT'} DEFEATED!`, 4, getCharacter(this.registry.get('character')).nameColor)).setOrigin(0.5, 0).setScale(1 / RES);
    this.add.bitmapText(GAME_WIDTH / 2, 104, 'font', `SCORE ${data.score ?? 0}`).setOrigin(0.5, 0).setScale(2).setLetterSpacing(-1).setTint(P.yellow);
    this.add.bitmapText(GAME_WIDTH / 2, 124, 'font', `SMASHED ${this.registry.get('kills') ?? 0}   EATEN ${this.registry.get('eaten') ?? 0}`).setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.peach);
    // Esc itself is handled by GameScene (back to the map); the icons do the same as the keys
    soundToggle(this, { key: false });
    navHints(this, {
      back: () =>
        wipe(this, () => {
          this.scene.stop();
          this.scene.get('Game').scene.start(this.level === 0 ? 'Title' : 'Map');
        }),
      next: () => this.retry(),
      lift: CameraTuning.tickerH, // above the news ticker
    });
    this.time.delayedCall(600, () => (this.ready = true));
  }

  update() {
    if (this.input2.pressed('start')) this.retry();
  }

  private retry() {
    if (!this.ready) return;
    this.scene.stop();
    this.scene.get('Game').scene.restart({ level: this.level });
  }
}
