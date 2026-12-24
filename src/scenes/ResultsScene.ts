import * as Phaser from 'phaser';
import RAW_VERBS from '../content/verbs.txt?raw';

/** What she did to the city (`src/content/verbs.txt`, one picked at random). */
const VERBS = RAW_VERBS.split(/\r?\n/).map((l) => l.trim().toUpperCase()).filter((l) => l && !l.startsWith('#'));
import { makeShout, ShoutSize } from '../assets/art/shout';
import { getCharacter } from '../config/characters';
import { GAME_HEIGHT, GAME_WIDTH, RES } from '../config/game';
import { getLevel, LEVELS } from '../config/levels';
import { Palette as P } from '../config/palette';
import { InputMap } from '../systems/Input';
import { Sfx } from '../systems/audio/Sfx';
import { Music } from '../systems/audio/Music';
import type { LevelResult, ResultKey } from '../systems/Progress';
import { pixelView } from '../systems/View';import { navHints } from '../systems/NavHints';
import { soundToggle } from '../systems/SoundToggle';
import { wipe } from './WipeScene';
import { panel, subtitle } from '../systems/Panel';



/** The stat rows, in order (shared with the end screen). */
export const RESULT_ROWS: [string, ResultKey][] = [
  ['SCORE', 'score'],
  ['SMASHED', 'kills'],
  ['EATEN', 'eaten'],
  ['BUILDINGS LEVELED', 'leveled'],
  ['CARS WRECKED', 'wrecked'],
  ['BEST COMBO', 'bestCombo'],
  ['MINI-GAMES WON', 'minigames'],
  ['TIME', 'time'],
];

export function formatStat(k: ResultKey, v: number): string {
  if (k === 'time') return `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  if (k === 'bestCombo') return `X${v}`;
  return String(v);
}

/**
 * After a won level: over the frozen, ruined street, the stats count up one row at a time
 * (records flagged NEW BEST). Enter: on to the map (or the end after the last level).
 */
export class ResultsScene extends Phaser.Scene {
  private input2!: InputMap;
  private level = 1;
  private sandbox = false;
  private shown = 0;
  private rows: { value: Phaser.GameObjects.BitmapText; best?: Phaser.GameObjects.BitmapText; key: ResultKey; target: number }[] = [];
  private counting = true;

  constructor() {
    super('Results');
  }

  create(data: { level: number; result: LevelResult; records: ResultKey[]; sandbox?: boolean }) {
    Music.of(this).play('theme');
    pixelView(this);
    this.input2 = new InputMap(this);
    this.level = data.level;
    this.sandbox = !!data.sandbox;
    this.rows = [];
    this.shown = 0;
    this.counting = true;
    const def = getLevel(data.level);
    const giant = getCharacter(data.result.character);

    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, P.ink, 0.82).setOrigin(0);
    // shout plates hang from the top edge
    const titleKey = makeShout(this, 'LEVEL CLEARED!', { size: ShoutSize.big, depth: 3 });
    const title = this.add.image(GAME_WIDTH / 2, 0, titleKey).setOrigin(0.5, 0).setScale(2 / RES);
    this.time.delayedCall(60, () => title.setScale(1 / RES));
    subtitle(this, GAME_WIDTH / 2, (this.textures.get(titleKey).getSourceImage().height as number) / RES, `${giant.name} ${VERBS[(Math.random() * VERBS.length) | 0] ?? 'FLATTENED'} ${def.name}`, giant.nameColor);
    // a sandbox run is only for fun: stamped, and not saved
    if (this.sandbox) this.add.bitmapText(GAME_WIDTH / 2, 54, 'font', 'SANDBOX - NOT SAVED').setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.yellow);

    const y0 = 74;
    // wide enough for NEW BEST! past the values
    const pw = 280;
    const px = Math.round((GAME_WIDTH - pw) / 2);
    panel(this, px, y0 - 14, pw, RESULT_ROWS.length * 13 + 24, 'high');
    RESULT_ROWS.forEach(([label, key], i) => {
      const y = y0 + i * 13;
      const lbl = this.add.bitmapText(px + 20, y, 'font', label).setLetterSpacing(-1).setTint(P.silver).setVisible(false);
      const value = this.add.bitmapText(px + 214, y, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(key === 'score' ? P.yellow : P.white);
      const best = data.records.includes(key) ? this.add.bitmapText(px + 220, y, 'font', 'NEW BEST!').setLetterSpacing(-1).setTint(P.yellow).setVisible(false) : undefined;
      this.rows.push({ value, best, key, target: data.result[key] });
      // rows come in one after another, each value rolling up
      this.time.delayedCall(350 + i * 260, () => this.reveal(i, lbl));
    });
    soundToggle(this, { key: false });
    navHints(this, { next: () => this.proceed() });
    this.time.addEvent({ delay: 300, loop: true, callback: () => this.rows.forEach((r) => r.best?.active && r.best.visible && r.best.setTint(r.best.tintTopLeft === P.yellow ? P.white : P.yellow)) });
  }

  private reveal(i: number, lbl: Phaser.GameObjects.BitmapText) {
    const r = this.rows[i];
    if (!r || this.shown > i) return;
    lbl.setVisible(true);
    Sfx.of(this).play('tick', { vol: 0.5 });
    const counter = { v: 0 };
    this.tweens.add({
      targets: counter,
      v: r.target,
      duration: r.target > 0 && r.key !== 'time' ? 450 : 1,
      onUpdate: () => r.value.setText(formatStat(r.key, Math.round(counter.v))),
      onComplete: () => this.settle(i),
    });
  }

  private settle(i: number) {
    const r = this.rows[i];
    r.value.setText(formatStat(r.key, r.target));
    if (r.best) {
      r.best.setVisible(true);
      Sfx.of(this).play('perfect', { vol: 0.6 });
    }
    this.shown = Math.max(this.shown, i + 1);
    if (this.shown >= this.rows.length) this.counting = false;
  }

  update() {
    if (this.input2.pressed('start')) this.proceed();
  }

  /** Enter / the Proceed icon: skips the roll-up, else goes on to the map (or the end). */
  private proceed() {
    if (this.counting) {
      // skip the roll-up: everything at once
      this.tweens.killAll();
      this.time.removeAllEvents();
      this.children.list.forEach((o) => o instanceof Phaser.GameObjects.BitmapText && o.setVisible(true));
      for (let i = 0; i < this.rows.length; i++) this.settle(i);
      this.counting = false;
      return;
    }
    wipe(this, () => {
      this.scene.stop('UI');
      this.scene.stop('Game');
      if (this.sandbox) this.scene.start('Map', { at: this.level });
      else if (this.level >= LEVELS.length) this.scene.start('End');
      else this.scene.start('Map', { from: this.level });
    });
  }
}
