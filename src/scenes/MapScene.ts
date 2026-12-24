import * as Phaser from 'phaser';
import { makeShout, ShoutSize } from '../assets/art/shout';
import { getCharacter } from '../config/characters';
import { GAME_HEIGHT, GAME_WIDTH, MapTuning, RES } from '../config/game';
import { LEVELS, MAP_IMAGE } from '../config/levels';
import { Palette as P } from '../config/palette';
import { InputMap } from '../systems/Input';
import { Progress } from '../systems/Progress';
import { Sfx } from '../systems/audio/Sfx';
import { Music } from '../systems/audio/Music';
import { levelMusic } from '../content/music';
import { formatStat } from './ResultsScene';
import { pixelView } from '../systems/View';
import { navHints } from '../systems/NavHints';
import { soundToggle } from '../systems/SoundToggle';
import { wipe } from './WipeScene';
import { PANEL_INSET, panel } from '../systems/Panel';


/** Bottom panel height (px), and how many characters a line of the story holds. */
const PANEL_H = 44;
const BLURB_CHARS = 88;

/** Break text into lines of at most `n` characters (on spaces). */
function wrap(text: string, n: number): string {
  const lines: string[] = [];
  let line = '';
  for (const w of text.split(' ')) {
    if (line && line.length + 1 + w.length > n) {
      lines.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) lines.push(line);
  return lines.join('\n');
}

/** 129083 -> 129.083 */
const thousands = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/**
 * The campaign map: one node per level along a path. Won levels are marked (and can be
 * replayed), the next one blinks, the rest are locked. Coming back from a win, her marker
 * walks on to the next node. Left/Right pick a level, Enter plays it, Esc: title.
 * The background is a placeholder until `MAP_IMAGE` is set (node spots: `LevelDef.map`).
 */
export class MapScene extends Phaser.Scene {
  private input2!: InputMap;
  private sel = 1;
  private nodes: Phaser.GameObjects.Rectangle[] = [];
  private marker!: Phaser.GameObjects.Container;
  private walking = false;
  private title!: Phaser.GameObjects.BitmapText;
  private blurb!: Phaser.GameObjects.BitmapText;
  private record!: Phaser.GameObjects.BitmapText;
  /** The sandbox toggle (top right; T or a click), shown only on a won level. */
  private sandboxBtn!: Phaser.GameObjects.BitmapText;
  private sandboxBack!: Phaser.GameObjects.Rectangle;

  constructor() {
    super('Map');
  }

  preload() {
    if (MAP_IMAGE && !this.textures.exists('map')) this.load.image('map', MAP_IMAGE);
  }

  create(data?: { from?: number; at?: number }) {
    Music.of(this).play('lobby');
    pixelView(this);
    this.input2 = new InputMap(this);
    this.nodes = [];
    this.walking = false;
    const unlocked = Progress.unlocked;
    const won = (id: number) => !!Progress.data.last[id];

    // --- background
    if (this.textures.exists('map')) this.add.image(0, 0, 'map').setOrigin(0);
    else this.placeholder();
    this.add.image(GAME_WIDTH / 2, 0, makeShout(this, 'ORLEANDER COUNTY', { size: ShoutSize.small, depth: 2 })).setOrigin(0.5, 0).setScale(1 / RES);

    // --- the path: dotted line node to node (lit up to the furthest unlocked level)
    for (let i = 0; i < LEVELS.length - 1; i++) {
      const a = LEVELS[i].map;
      const b = LEVELS[i + 1].map;
      const steps = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 6);
      for (let k = 1; k < steps; k++) {
        const x = Math.round(a.x + ((b.x - a.x) * k) / steps);
        const y = Math.round(a.y + ((b.y - a.y) * k) / steps);
        this.add.rectangle(x - 1, y - 1, 2, 2, i + 2 <= unlocked ? P.yellow : P.gray).setOrigin(0);
      }
    }

    // --- the nodes
    for (const lv of LEVELS) {
      const open = lv.id <= unlocked;
      const { x, y } = lv.map;
      this.add.rectangle(x - 6, y - 6, 12, 12, P.ink).setOrigin(0);
      const n = this.add.rectangle(x - 5, y - 5, 10, 10, won(lv.id) ? P.monsterLight : open ? P.yellow : P.gray).setOrigin(0);
      this.add.bitmapText(x, y + 8, 'fontPlain', open ? lv.name : '???').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(open ? P.white : P.silver);
      this.add.bitmapText(x + 1, y - 3, 'fontPlain', String(lv.id)).setOrigin(0.5, 0).setTint(P.ink);
      n.setInteractive({ useHandCursor: open }).on('pointerdown', () => open && !this.walking && (this.sel === lv.id ? this.play() : this.select(lv.id)));
      this.nodes.push(n);
    }

    // --- her marker: her chibi standing on the node (half size: 1:1 on the 2x canvas), else a little pin in her colour; her name above it
    const def = getCharacter(this.registry.get('character'));
    const chibiKey = `chibi_${def.id}`;
    const chibi = this.textures.exists(chibiKey) ? this.add.image(0, MapTuning.chibiFeet, chibiKey).setOrigin(0.5, 1).setScale(MapTuning.chibiScale) : null;
    const pin = chibi ? [
      chibi,
      this.add.bitmapText(0, Math.round(MapTuning.chibiFeet - chibi.displayHeight - 8), 'fontPlain', def.name).setOrigin(0.5, 0).setLetterSpacing(-1).setTint(def.nameColor),
    ] : [
      this.add.rectangle(-3, -16, 7, 7, P.ink).setOrigin(0),
      this.add.rectangle(-2, -15, 5, 5, def.nameColor).setOrigin(0),
      this.add.rectangle(-1, -9, 3, 3, P.ink).setOrigin(0),
      this.add.rectangle(0, -9, 1, 3, def.nameColor).setOrigin(0),
      this.add.bitmapText(0, -25, 'fontPlain', def.name).setOrigin(0.5, 0).setLetterSpacing(-1).setTint(def.nameColor),
    ];
    this.marker = this.add.container(0, 0, pin);
    // idle: she breathes, squashing down and stretching back up from her feet
    if (chibi) {
      const k = MapTuning.chibiScale, q = MapTuning.chibiSquash;
      this.tweens.add({ targets: chibi, scaleY: k * (1 - q), scaleX: k * (1 + q), duration: MapTuning.chibiBreathMs, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
    }

    // --- what's selected
    // bottom panel: name & tagline, the story, then best time & high score; Back / Proceed in the corners
    const top = GAME_HEIGHT - PANEL_H;
    // the frame's bottom edge hangs off the screen, so its rows all fit
    panel(this, 0, top - 6, GAME_WIDTH, PANEL_H + 6 + PANEL_INSET + 1, 'default');
    const text = (x: number, y: number, ox: number, tint: number) => this.add.bitmapText(x, y, 'fontPlain', '').setOrigin(ox, 0).setLetterSpacing(-1).setTint(tint);
    this.title = text(GAME_WIDTH / 2, top + 2, 0.5, P.yellow);
    this.blurb = text(GAME_WIDTH / 2, top + 12, 0.5, P.white).setCenterAlign();
    this.record = text(GAME_WIDTH / 2, GAME_HEIGHT - 10, 0.5, P.white);
    soundToggle(this);
    this.sandboxBack = this.add.rectangle(0, 0, 1, 1, P.ink, 0.75).setOrigin(1, 0);
    this.sandboxBtn = this.add.bitmapText(GAME_WIDTH - 6, 6, 'fontPlain', '').setOrigin(1, 0).setLetterSpacing(-1).setInteractive({ useHandCursor: true });
    this.sandboxBtn.on('pointerdown', () => this.toggleSandbox());
    this.input.keyboard?.on('keydown-T', () => this.toggleSandbox());
    navHints(this, { back: () => !this.walking && wipe(this, () => this.scene.start('Title')), next: () => !this.walking && this.play(), inset: PANEL_INSET + 3 });

    // arriving from a win: walk on to the next node
    const from = data?.from;
    if (from && from < LEVELS.length && from + 1 <= unlocked) {
      this.select(from, false);
      this.walking = true;
      const to = LEVELS[from].map;
      this.tweens.add({
        targets: this.marker,
        x: to.x,
        y: to.y - 6,
        delay: 500,
        duration: 1400,
        ease: 'Sine.inOut',
        onUpdate: () => (this.marker.y = Math.round(this.marker.y - (Math.floor(this.time.now / 120) % 2))),
        onComplete: () => {
          this.walking = false;
          this.select(from + 1);
          Sfx.of(this).play('perfect', { vol: 0.6 });
        },
      });
    } else this.select(Math.min(data?.at ?? unlocked, unlocked, LEVELS.length));

    // the next level blinks
    this.time.addEvent({
      delay: 300,
      loop: true,
      callback: () => {
        const n = this.nodes[unlocked - 1];
        if (n && !won(unlocked)) n.setFillStyle(n.fillColor === P.yellow ? P.orange : P.yellow);
      },
    });
  }

  /** Until the map art arrives: night-blue ground, a faint grid, a coast. */
  private placeholder() {
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, P.navy).setOrigin(0);
    for (let x = 0; x < GAME_WIDTH; x += 24) this.add.rectangle(x, 0, 1, GAME_HEIGHT, P.night).setOrigin(0);
    for (let y = 0; y < GAME_HEIGHT; y += 24) this.add.rectangle(0, y, GAME_WIDTH, 1, P.night).setOrigin(0);
    this.add.bitmapText(GAME_WIDTH - 4, 30, 'fontPlain', 'MAP ART COMING SOON').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.slate);
  }

  private select(id: number, moveMarker = true) {
    this.sel = id;
    // render the picked level's track while she walks there
    Music.of(this).prepare(levelMusic(id));
    const lv = LEVELS[id - 1];
    if (moveMarker) this.marker.setPosition(lv.map.x, lv.map.y - 6);
    const r = Progress.data.last[id];
    const best = Progress.data.best[id];
    this.title.setText(`${lv.id}. ${lv.name} -- ${lv.tagline}`);
    this.blurb.setText(wrap(lv.blurb, BLURB_CHARS));
    this.drawSandbox();
    this.record.setText(r ? `BEST TIME ${formatStat('time', best?.time ?? r.time)}    HIGH SCORE ${thousands(best?.score ?? r.score)}` : 'NOT CLEARED YET').setTint(r ? P.white : P.gray);
  }

  /** Sandbox is offered once a level has been won the regular way. */
  private get sandboxOpen(): boolean {
    return !!Progress.data.last[this.sel];
  }

  private toggleSandbox() {
    if (this.walking || !this.sandboxOpen) return;
    Progress.sandbox = !Progress.sandbox;
    Sfx.of(this).play('select', { vol: 0.6 });
    this.drawSandbox();
  }

  private drawSandbox() {
    const open = this.sandboxOpen;
    const on = Progress.sandbox;
    this.sandboxBtn.setText(`[T] SANDBOX ${on ? 'ON' : 'OFF'}`).setTint(on ? P.yellow : P.silver).setVisible(open);
    this.sandboxBack.setPosition(GAME_WIDTH - 3, 3).setSize(this.sandboxBtn.width + 6, this.sandboxBtn.height + 6).setVisible(open);
  }

  private play() {
    if (this.walking) return;
    Sfx.of(this).play('select');
    const sandbox = this.sandboxOpen && Progress.sandbox;
    wipe(this, () => this.scene.start('Game', { level: this.sel, sandbox }));
  }

  update() {
    if (this.walking) return;
    const max = Math.min(Progress.unlocked, LEVELS.length);
    if (this.input2.pressed('left') && this.sel > 1) this.select(this.sel - 1);
    if (this.input2.pressed('right') && this.sel < max) this.select(this.sel + 1);
    if (this.input2.pressed('start')) this.play();
    if (this.input2.pressed('menu')) wipe(this, () => this.scene.start('Title'));
  }
}
