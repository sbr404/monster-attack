import * as Phaser from 'phaser';
import { makeShout } from '../assets/art/shout';
import { getCharacter } from '../config/characters';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { getLevel, LEVELS } from '../config/levels';
import { Palette as P } from '../config/palette';
import { InputMap } from '../systems/Input';
import { Sfx } from '../systems/audio/Sfx';
import type { LevelResult, ResultKey } from '../systems/Progress';
import { pixelView } from '../systems/View';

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
  private shown = 0;
  private rows: { value: Phaser.GameObjects.BitmapText; best?: Phaser.GameObjects.BitmapText; key: ResultKey; target: number }[] = [];
  private counting = true;
  private prompt!: Phaser.GameObjects.BitmapText;

  constructor() {
    super('Results');
  }

  create(data: { level: number; result: LevelResult; records: ResultKey[] }) {
    pixelView(this);
    this.input2 = new InputMap(this);
    this.level = data.level;
    this.rows = [];
    this.shown = 0;
    this.counting = true;
    const def = getLevel(data.level);
    const giant = getCharacter(data.result.character);

    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, P.ink, 0.82).setOrigin(0);
    const title = this.add.image(GAME_WIDTH / 2, 24, makeShout(this, 'LEVEL CLEARED!', { size: 26, depth: 3 })).setOrigin(0.5).setScale(2);
    this.time.delayedCall(60, () => title.setScale(1));
    this.add.bitmapText(GAME_WIDTH / 2, 44, 'font', `${giant.name} FLATTENED ${def.name}`).setOrigin(0.5, 0).setLetterSpacing(-1).setTint(giant.nameColor);

    const y0 = 60;
    RESULT_ROWS.forEach(([label, key], i) => {
      const y = y0 + i * 13;
      const lbl = this.add.bitmapText(96, y, 'font', label).setLetterSpacing(-1).setTint(P.silver).setVisible(false);
      const value = this.add.bitmapText(288, y, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(key === 'score' ? P.yellow : P.white);
      const best = data.records.includes(key) ? this.add.bitmapText(294, y, 'font', 'NEW BEST!').setLetterSpacing(-1).setTint(P.yellow).setVisible(false) : undefined;
      this.rows.push({ value, best, key, target: data.result[key] });
      // rows come in one after another, each value rolling up
      this.time.delayedCall(350 + i * 260, () => this.reveal(i, lbl));
    });
    this.prompt = this.add
      .bitmapText(GAME_WIDTH / 2, GAME_HEIGHT - 22, 'font', data.level >= LEVELS.length ? 'PRESS ENTER' : 'PRESS ENTER FOR THE MAP')
      .setOrigin(0.5, 0)
      .setLetterSpacing(-1)
      .setVisible(false);
    this.time.addEvent({ delay: 400, loop: true, callback: () => !this.counting && this.prompt.setVisible(!this.prompt.visible) });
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
    if (!this.input2.pressed('start')) return;
    if (this.counting) {
      // skip the roll-up: everything at once
      this.tweens.killAll();
      this.time.removeAllEvents();
      this.children.list.forEach((o) => o instanceof Phaser.GameObjects.BitmapText && o !== this.prompt && o.setVisible(true));
      for (let i = 0; i < this.rows.length; i++) this.settle(i);
      this.counting = false;
      this.prompt.setVisible(true);
      this.time.addEvent({ delay: 400, loop: true, callback: () => this.prompt.setVisible(!this.prompt.visible) });
      return;
    }
    this.scene.stop('UI');
    this.scene.stop('Game');
    if (this.level >= LEVELS.length) this.scene.start('End');
    else this.scene.start('Map', { from: this.level });
  }
}
