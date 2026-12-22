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
import { wipe } from './WipeScene';
import { panel } from '../systems/Panel';


/** The info panel on the right. */
const PANEL = { x: 218, y: 32, w: 158, h: 158 };
/** The metal frame round it (game px past the panel on each side). */
const FRAME = 6;
/** Where the shown giant stands (her body centre), the page dots' row and the walk in / out. */
const STAGE_X = 104;
const DOTS = { y: GAME_HEIGHT - 9, step: 9 };
/** Walk-off / walk-on time (ms): the old one walks off to the right while the new one walks in from the left. */
const WALK_MS = 750;
const STARS = 5;

/**
 * Character select (Title → here → Map): one giant at a time on the street (page dots below her), and the panel shows
 * her name, framed face, stats (1-5 stars) and bio. A / D or the arrows (or the dots) page through them: the one shown
 * walks off to the right as the next walks in from the left. Enter (or a click on her) goes, Esc back.
 * Dev: C adds the hidden giants to the line-up (and takes them away again); unmarked on purpose.
 */
export class SelectScene extends Phaser.Scene {
  private input2!: InputMap;
  private smoke!: StreetSmoke;
  private index = 0;
  /** The giant on stage, and the one walking off. */
  private giant: Phaser.GameObjects.Sprite | null = null;
  private leaving: Phaser.GameObjects.Sprite | null = null;
  private dots: Phaser.GameObjects.Rectangle[] = [];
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
    this.giant = this.leaving = null;
    this.dots = [];
    this.info = [];
    // the title screen's street at dusk and its dimmer (public/ui/title/)
    this.add.image(0, 0, 'titleBg').setOrigin(0).setDepth(-3);
    this.add.image(0, 0, 'titleDim').setOrigin(0).setDepth(-1);
    this.add.image(GAME_WIDTH / 2, 3, makeShout(this, 'CHOOSE YOUR GIANT', { size: 16, depth: 2 })).setOrigin(0.5, 0).setDepth(4);

    this.list = SelectScene.secret ? CHARACTERS : PLAYABLE;
    this.input.keyboard?.on('keydown-C', () => {
      SelectScene.secret = !SelectScene.secret;
      this.scene.restart();
    });

    // like the title: the skyline's plumes between the background and the dimmer, the flattened car's in front of the
    // giants (depth 1-2), under the panel and title (depth 4)
    this.smoke = new StreetSmoke(this, -2, 3);

    panel(this, PANEL.x - FRAME, PANEL.y - FRAME, PANEL.w + 2 * FRAME, PANEL.h + 2 * FRAME, 'high', 4);
    // page dots under her, A / D either side (all clickable)
    const n = this.list.length;
    const left = Math.round(STAGE_X - ((n - 1) * DOTS.step) / 2);
    this.list.forEach((_, k) => {
      const d = this.add.rectangle(left + k * DOTS.step, DOTS.y + 3, 5, 5, P.slate).setStrokeStyle(1, P.ink).setDepth(5);
      d.setInteractive({ useHandCursor: true }).on('pointerdown', () => k !== this.index && this.pick(k));
      this.dots.push(d);
    });
    const key = (x: number, t: string, ox: number, step: number) =>
      this.add
        .bitmapText(x, DOTS.y, 'font', t)
        .setOrigin(ox, 0)
        .setTint(P.silver)
        .setDepth(5)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.pick((this.index + step + n) % n));
    key(left - 8, 'A', 1, -1);
    key(left + (n - 1) * DOTS.step + 8, 'D', 0, 1);

    navHints(this, { back: () => wipe(this, () => this.scene.start('Title')), next: () => this.go() });

    this.index = Math.max(0, this.list.indexOf(getCharacter(this.registry.get('character'))));
    this.pick(this.index, true);
  }

  /** Her sprite on the street (small sprites doubled so every giant looks giant); clicking her goes. */
  private makeGiant(def: CharacterDef, x: number) {
    const s = this.add
      .sprite(x, GROUND_Y, 'monster')
      .setOrigin(def.centerX / def.frameWidth, def.feetY / def.frameHeight)
      .setScale(def.frameHeight <= 64 ? 2 : 1)
      .setDepth(2)
      .setData('def', def);
    s.setInteractive({ useHandCursor: true, pixelPerfect: true }).on('pointerdown', () => s === this.giant && this.go());
    return s;
  }

  private pick(i: number, first = false) {
    this.index = i;
    const def = this.list[i];
    this.registry.set('character', def.id);
    this.dots.forEach((d, k) => d.setFillStyle(k === i ? def.nameColor : P.slate));
    this.showInfo(def);
    if (first) {
      this.giant = this.makeGiant(def, STAGE_X).play(`${def.anim}_idle`);
      return;
    }
    Sfx.of(this).play('select');
    // a quick second press: the one still walking off is gone, the one walking in turns round and leaves
    if (this.leaving) {
      this.tweens.killTweensOf(this.leaving);
      this.leaving.destroy();
    }
    const out = this.giant;
    if (out) {
      this.tweens.killTweensOf(out);
      this.leaving = out;
      const odef = out.getData('def') as CharacterDef;
      out.setFlipX(false).play(`${odef.anim}_walk`, true).setDepth(1);
      const far = GAME_WIDTH + out.displayWidth;
      this.tweens.add({
        targets: out,
        x: far,
        duration: (WALK_MS * (far - out.x)) / (far - STAGE_X),
        onComplete: () => {
          out.destroy();
          if (this.leaving === out) this.leaving = null;
        },
      });
    }
    const g = this.makeGiant(def, 0);
    g.x = -g.displayWidth * (1 - g.originX);
    g.play(`${def.anim}_walk`);
    this.giant = g;
    this.tweens.add({ targets: g, x: STAGE_X, duration: WALK_MS, onComplete: () => g.play(`${def.anim}_idle`) });
  }

  /** Name, framed face, stat stars and bio in the right-hand panel. */
  private showInfo(def: CharacterDef) {
    for (const o of this.info) o.destroy();
    this.info = [];
    // the panel's contents sit above the street smoke (depth 3)
    const keep = <O extends Phaser.GameObjects.GameObject>(o: O) => ((o as unknown as Phaser.GameObjects.Components.Depth).setDepth(4), this.info.push(o), o);
    const { x, y, w } = PANEL;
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

    keep(this.add.bitmapText(x + 6, y + 102, 'font', def.bio).setLetterSpacing(-1).setMaxWidth(w - 12).setTint(def.nameColor));
  }

  private go() {
    Progress.character = this.list[this.index].id;
    Sfx.of(this).play('select');
    wipe(this, () => this.scene.start('Map'));
  }

  update(_t: number, dms: number) {
    this.smoke.update(Math.min(0.05, dms / 1000));
    const n = this.list.length;
    if (this.input2.pressed('left')) this.pick((this.index + n - 1) % n);
    else if (this.input2.pressed('right')) this.pick((this.index + 1) % n);
    else if (this.input2.pressed('start')) this.go();
    else if (this.input2.pressed('menu')) wipe(this, () => this.scene.start('Title'));
  }
}
