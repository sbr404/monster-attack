import * as Phaser from 'phaser';
import { BAND_FONT, makeLabel, makeShout } from '../assets/art/shout';
import { CHARACTERS, PLAYABLE, STAT_KEYS, getCharacter, type CharacterDef } from '../config/characters';
import { GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config/game';
import { Palette as P } from '../config/palette';
import { Sfx } from '../systems/audio/Sfx';
import { facePanel } from '../systems/FacePanel';
import { InputMap } from '../systems/Input';
import { Progress } from '../systems/Progress';
import { selectFace } from '../systems/Reactions';
import { pixelView } from '../systems/View';
import { StreetSmoke } from '../systems/StreetSmoke';
import { navHints } from '../systems/NavHints';

/** The info panel on the right. */
const PANEL = { x: 222, y: 26, w: 158, h: 166 };
/** Where the line-up stands: first giant's x and the most space between two (closer when more stand there). */
const LINE = { x0: 30, step: 52, x1: 172 };
const STARS = 5;

/**
 * Character select (Title → here → Map): the giants line up on the street, the chosen one lit, and the panel shows
 * her name, framed face, stats (1-5 stars) and bio. A / D or the arrows (or a click) choose, Enter goes, Esc back.
 * Dev: C adds the hidden giants to the line-up (and takes them away again); unmarked on purpose.
 */
export class SelectScene extends Phaser.Scene {
  private input2!: InputMap;
  private smoke!: StreetSmoke;
  private index = 0;
  private giants: Phaser.GameObjects.Sprite[] = [];
  private info: Phaser.GameObjects.GameObject[] = [];
  /** Dev: the hidden giants are in the line-up too (key C). */
  private static secret = false;
  private list: CharacterDef[] = PLAYABLE;

  constructor() {
    super('Select');
  }

  create() {
    pixelView(this);
    this.input2 = new InputMap(this);
    this.giants = [];
    this.info = [];
    // the title screen's street at dusk and its dimmer (public/ui/title/)
    this.add.image(0, 0, 'titleBg').setOrigin(0);
    this.add.image(0, 0, 'titleDim').setOrigin(0);
    this.add.image(GAME_WIDTH / 2, 3, makeShout(this, 'CHOOSE YOUR GIANT', { size: 16, depth: 2 })).setOrigin(0.5, 0).setDepth(4);

    this.list = SelectScene.secret ? CHARACTERS : PLAYABLE;
    const step = Math.min(LINE.step, (LINE.x1 - LINE.x0) / Math.max(1, this.list.length - 1));
    this.input.keyboard?.on('keydown-C', () => {
      SelectScene.secret = !SelectScene.secret;
      this.scene.restart();
    });

    this.list.forEach((def, i) => {
      // small sprites are doubled so every giant looks giant
      const scale = def.frameHeight <= 64 ? 2 : 1;
      const s = this.add
        .sprite(Math.round(LINE.x0 + i * step), GROUND_Y, 'monster')
        .setOrigin(def.centerX / def.frameWidth, def.feetY / def.frameHeight)
        .setScale(scale)
        // out of step with each other
        .play({ key: `${def.anim}_idle`, startFrame: i % Math.max(1, this.anims.get(`${def.anim}_idle`)?.frames.length ?? 1) });
      s.setInteractive({ useHandCursor: true, pixelPerfect: true }).on('pointerdown', () => (i === this.index ? this.go() : this.pick(i)));
      this.giants.push(s);
    });
    // the street's smoke and embers in front of the giants (depth 1-2), under the panel and title (depth 4)
    this.smoke = new StreetSmoke(this, 3);

    this.add.rectangle(PANEL.x, PANEL.y, PANEL.w, PANEL.h, P.ink, 0.88).setOrigin(0).setDepth(4);
    this.add
      .bitmapText(GAME_WIDTH / 2, GAME_HEIGHT - 9, 'font', 'A / D: CHOOSE')
      .setOrigin(0.5, 0)
      .setLetterSpacing(-1)
      .setTint(P.silver)
      .setDepth(5);

    navHints(this, { back: () => this.scene.start('Title'), next: () => this.go() });

    this.index = Math.max(0, this.list.indexOf(getCharacter(this.registry.get('character'))));
    this.pick(this.index, true);
  }

  private pick(i: number, quiet = false) {
    this.index = i;
    const def = this.list[i];
    this.registry.set('character', def.id);
    this.giants.forEach((s, k) => {
      const on = k === i;
      // the chosen one steps up in front, the rest wait in the shade
      s.setDepth(on ? 2 : 1);
      if (on) s.clearTint();
      else s.setTint(P.slate);
    });
    if (!quiet) {
      Sfx.of(this).play('select');
      const s = this.giants[i];
      const sx = s.scaleX;
      this.tweens.add({ targets: s, scaleY: s.scaleY * 1.04, scaleX: sx * 0.97, duration: 90, yoyo: true });
    }
    this.showInfo(def);
  }

  /** Name, framed face, stat stars and bio in the right-hand panel. */
  private showInfo(def: CharacterDef) {
    for (const o of this.info) o.destroy();
    this.info = [];
    // the panel's contents sit above the street smoke (depth 3)
    const keep = <O extends Phaser.GameObjects.GameObject>(o: O) => ((o as unknown as Phaser.GameObjects.Components.Depth).setDepth(4), this.info.push(o), o);
    const { x, y, w, h } = PANEL;
    keep(this.add.rectangle(x, y, w, h).setOrigin(0).setStrokeStyle(1, def.nameColor));
    // VT323 (the band's font, regular), in her colour with an ink outline
    keep(this.add.image(x + w / 2, y + 3, makeLabel(this, def.name, 22.2, def.nameColor, BAND_FONT)).setOrigin(0.5, 0));

    // her face, framed (a random one of her faces)
    const key = selectFace(this.textures, def);
    if (key) {
      const { box, W } = facePanel(this, key, 'happy');
      box.setPosition(x + 6 + W / 2, y + 22 + W / 2);
      keep(box);
      // her flag pinned to the frame's lower right corner (15x10, drawn 1:1), ink border
      if (this.textures.exists(`flag_${def.id}`)) {
        const fx = x + 6 + W - 13;
        const fy = y + 22 + W - 8;
        keep(this.add.rectangle(fx - 1, fy - 1, 17, 12, P.ink).setOrigin(0));
        keep(this.add.image(fx, fy, `flag_${def.id}`).setOrigin(0));
      }
    }

    // stats: label, then a row of stars (pips)
    const sx = x + 86;
    STAT_KEYS.forEach((k, i) => {
      const ry = y + 24 + i * 14;
      keep(this.add.bitmapText(sx, ry, 'fontPlain', k.toUpperCase()).setLetterSpacing(-1).setTint(P.silver));
      for (let p = 0; p < STARS; p++) {
        const lit = p < def.stats[k];
        keep(this.add.rectangle(sx + p * 13, ry + 7, 11, 4, lit ? P.yellow : P.slate).setOrigin(0));
      }
    });

    keep(this.add.bitmapText(x + 6, y + 102, 'font', def.bio).setLetterSpacing(-1).setMaxWidth(w - 12).setTint(P.peach));
  }

  private go() {
    Progress.character = this.list[this.index].id;
    Sfx.of(this).play('select');
    this.scene.start('Map');
  }

  update(_t: number, dms: number) {
    this.smoke.update(Math.min(0.05, dms / 1000));
    const n = this.list.length;
    if (this.input2.pressed('left')) this.pick((this.index + n - 1) % n);
    else if (this.input2.pressed('right')) this.pick((this.index + 1) % n);
    else if (this.input2.pressed('start')) this.go();
    else if (this.input2.pressed('menu')) this.scene.start('Title');
  }
}
