import * as Phaser from 'phaser';
import { largeLabel, makeShout, ShoutSize } from '../assets/art/shout';
import { CHARACTERS, PLAYABLE, STAT_KEYS, cutLines, getCharacter, type CharacterDef } from '../config/characters';
import { GAME_HEIGHT, GAME_WIDTH, GROUND_Y, RES } from '../config/game';
import { Palette as P } from '../config/palette';
import { Sfx } from '../systems/audio/Sfx';
import { Music } from '../systems/audio/Music';
import { facePanel } from '../systems/FacePanel';
import { InputMap } from '../systems/Input';
import { Progress } from '../systems/Progress';
import { selectFace } from '../systems/Reactions';
import { pixelView } from '../systems/View';
import { StreetSmoke } from '../systems/StreetSmoke';
import { navHints } from '../systems/NavHints';
import { soundToggle } from '../systems/SoundToggle';
import { Popups } from '../systems/Popups';
import { wipe } from './WipeScene';
import { panel } from '../systems/Panel';


/** The info panel on the right. */
const PANEL = { x: 218, y: 40, w: 158, h: 154 };
/** The metal frame round it (game px past the panel on each side). */
const FRAME = 6;
/** Where the shown giant stands (her body centre), the page dots' row and the walk in / out. */
const STAGE_X = 104;
const DOTS = { y: GAME_HEIGHT - 9, step: 9 };
/** Walk-off / walk-on time (ms): the old one walks off to the right while the new one walks in from the left. */
const WALK_MS = 750;
/** Footfalls while someone walks: seconds apart, thud volume, and the screen shake each one adds (0..1, decays per s). */
const STEP = { every: 0.3, vol: 0.32, shake: 0.8, decay: 4, px: 3 };
/** Her `[id.select]` line once she's on stage (ms after arriving, ms shown). */
const SAY = { after: 120, ms: 1800 };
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
  private popups!: Popups;
  /** Screen shake from her footfalls (0..1) and the time to the next footfall. */
  private shake = 0;
  private stepT = 0;
  private flip = 1;
  private info: Phaser.GameObjects.GameObject[] = [];
  /** Dev: the hidden giants are in the line-up too (key C). */
  private static secret = false;
  private list: CharacterDef[] = PLAYABLE;

  constructor() {
    super('Select');
  }

  create() {
    Music.of(this).play('lobby');
    pixelView(this);
    this.input2 = new InputMap(this);
    this.giant = this.leaving = null;
    this.popups = new Popups(this);
    this.shake = 0;
    this.dots = [];
    this.info = [];
    // the title screen's street at dusk and its dimmer (public/ui/title/)
    this.add.image(0, 0, 'titleBg').setOrigin(0).setDepth(-3);
    this.add.image(0, 0, 'titleDim').setOrigin(0).setDepth(-1);
    this.add.image(GAME_WIDTH / 2, 0, makeShout(this, 'CHOOSE YOUR GIANT', { size: ShoutSize.small, depth: 2 })).setOrigin(0.5, 0).setScale(1 / RES).setDepth(4);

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

    soundToggle(this);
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
      this.time.delayedCall(400, () => this.voice(this.giant));
      return;
    }
    Sfx.of(this).play('select');
    // her line goes with her
    this.popups.hush();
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
    this.stepT = Math.min(this.stepT, 0.05);
    this.tweens.add({
      targets: g,
      x: STAGE_X,
      duration: WALK_MS,
      onComplete: () => {
        g.play(`${def.anim}_idle`);
        this.time.delayedCall(SAY.after, () => this.voice(g));
      },
    });
  }

  /** Her select line (`[id.select]` in lines.txt) in a speech bubble at her mouth, if she's still the one on stage. */
  private voice(s: Phaser.GameObjects.Sprite | null) {
    if (!s || s !== this.giant || !s.active) return;
    const def = s.getData('def') as CharacterDef;
    const lines = cutLines(def, 'select');
    if (!lines.length) return;
    const pt = def.speech ?? def.hands.mouth;
    const anchor = () => ({
      x: s.x + (pt.x - s.originX * def.frameWidth) * s.scaleX,
      y: s.y + (pt.y - s.originY * def.frameHeight) * s.scaleY,
      dir: 1,
    });
    this.popups.say(lines[(Math.random() * lines.length) | 0], anchor, SAY.ms);
  }

  /** Footfalls while a giant walks on or off: a thud and a jolt of screen shake each step. */
  private updateSteps(dt: number) {
    const walking = [this.giant, this.leaving].some((g) => g?.active && this.tweens.isTweening(g));
    if (walking && (this.stepT -= dt) <= 0) {
      this.stepT += STEP.every;
      Sfx.of(this).play('stomp', { vol: STEP.vol, rate: 0.85 + Math.random() * 0.3 });
      this.shake = Math.min(1, this.shake + STEP.shake);
    }
    if (!walking) this.stepT = 0;
    this.shake = Math.max(0, this.shake - STEP.decay * dt);
    // whole pixels: a jolt up and down (flipping each frame), a little sideways
    const k = this.shake * STEP.px;
    this.flip = -this.flip;
    this.cameras.main.setScroll(Math.round((Math.random() * 2 - 1) * k * 0.4), Math.round(this.flip * k));
  }

  /** Name, framed face, stat stars and bio in the right-hand panel. */
  private showInfo(def: CharacterDef) {
    for (const o of this.info) o.destroy();
    this.info = [];
    // the panel's contents sit above the street smoke (depth 3)
    const keep = <O extends Phaser.GameObjects.GameObject>(o: O) => ((o as unknown as Phaser.GameObjects.Components.Depth).setDepth(4), this.info.push(o), o);
    const { x, y, w } = PANEL;
    // large tier (VT323), in her colour with an ink outline
    keep(this.add.image(x + w / 2, y + 3, largeLabel(this, def.name, 4, def.nameColor)).setOrigin(0.5, 0).setScale(1 / RES));

    // her face, framed (a random one of her faces)
    const key = selectFace(this.textures, def);
    // the frame is 72 px round a 64 px face, 88 round an 80 px one (Monika's): stats and bio make room
    let fw = 72;
    const big = () => fw > 72;
    const top = () => y + (big() ? 20 : 22);
    if (key) {
      const { box, W } = facePanel(this, key, 'happy');
      fw = W;
      box.setPosition(x + 6 + W / 2, top() + W / 2);
      keep(box);
      // her flag pinned to the frame's lower right corner (15x10, drawn 1:1), ink border
      if (this.textures.exists(`flag_${def.id}`)) {
        const fx = x + 6 + W - 13;
        const fy = top() + W - 8;
        keep(this.add.rectangle(fx - 1, fy - 1, 17, 12, P.ink).setOrigin(0));
        keep(this.add.image(fx, fy, `flag_${def.id}`).setOrigin(0));
      }
    }

    // stats: label, then a row of stars (pips)
    const sx = x + 6 + fw + 8;
    const pip = big() ? 10 : 13;
    STAT_KEYS.forEach((k, i) => {
      const ry = y + 24 + i * (big() ? 16 : 14);
      keep(this.add.bitmapText(sx, ry, 'fontPlain', k.toUpperCase()).setLetterSpacing(-1).setTint(P.silver));
      for (let p = 0; p < STARS; p++) {
        const lit = p < def.stats[k];
        keep(this.add.rectangle(sx + p * pip, ry + 7, pip - 2, 4, lit ? P.yellow : P.slate).setOrigin(0));
      }
    });

    keep(this.add.bitmapText(x + 6, top() + fw + (big() ? 3 : 8), 'font', def.bio).setLetterSpacing(-1).setMaxWidth(w - 12).setTint(def.nameColor));
  }

  private go() {
    Progress.character = this.list[this.index].id;
    Sfx.of(this).play('select');
    wipe(this, () => this.scene.start('Map'));
  }

  update(_t: number, dms: number) {
    const dt = Math.min(0.05, dms / 1000);
    this.smoke.update(dt);
    this.updateSteps(dt);
    const n = this.list.length;
    if (this.input2.pressed('left')) this.pick((this.index + n - 1) % n);
    else if (this.input2.pressed('right')) this.pick((this.index + 1) % n);
    else if (this.input2.pressed('start')) this.go();
    else if (this.input2.pressed('menu')) wipe(this, () => this.scene.start('Title'));
  }
}
