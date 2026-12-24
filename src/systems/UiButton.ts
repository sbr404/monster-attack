import * as Phaser from 'phaser';
import { largeLabel } from '../assets/art/shout';
import { RES } from '../config/game';
import { Palette as P } from '../config/palette';
import { Sfx } from './audio/Sfx';

/** `primary`: the red button (the main action); `default`: the steel one. */
export type ButtonKind = 'primary' | 'default';

/** Drawn at half size: the canvas has `RES` (2) pixels per game pixel, so the art still lands 1:1 on screen pixels. */
export const BUTTON_SCALE = 0.5;
/** The plate inside its 168x44 cell (the rest is the selection glow), in game pixels as drawn. */
export const BUTTON_W = 160 * BUTTON_SCALE;
export const BUTTON_H = 36 * BUTTON_SCALE;
/** Label: large tier (VT323), canvas px per font pixel (2: one font pixel = one game pixel). */
const LABEL_PX = 2;
/** How long the pressed frame shows before the click goes through (ms). */
const PRESS_MS = 110;
/** The label sits this far above the plate's middle and sinks by it while pressed (one art pixel). */
const LIFT = BUTTON_SCALE;

/**
 * A menu button from `ui/buttons.png` (sheet `buttons`): frame = column (primary 0, default 1) + 2 x state
 * (normal, selected, pressed). The label is large-tier VT323 (`largeLabel`), white with an ink outline, sunk 1 px while pressed.
 * Hovering selects it (`onHover` lets the scene move its keyboard selection); click or `press()` fires `onClick`.
 */
export class UiButton {
  readonly plate: Phaser.GameObjects.Image;
  readonly label: Phaser.GameObjects.Image;
  private readonly col: number;
  private selected = false;
  private down = false;

  constructor(
    private scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    kind: ButtonKind,
    private onClick: () => void,
    onHover?: () => void,
  ) {
    this.col = kind === 'primary' ? 0 : 1;
    this.plate = scene.add.image(x, y, 'buttons', this.col).setScale(BUTTON_SCALE);
    this.label = scene.add.image(x, y - LIFT, largeLabel(scene, text, LABEL_PX, P.white)).setScale(1 / RES);
    this.plate
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => (onHover ? onHover() : this.setSelected(true)))
      .on('pointerout', () => !onHover && this.setSelected(false))
      .on('pointerdown', () => this.press());
  }

  setSelected(on: boolean) {
    this.selected = on;
    this.redraw();
  }

  /** Shows the pressed frame for a moment, then clicks. */
  press() {
    if (this.down) return;
    this.down = true;
    this.redraw();
    Sfx.of(this.scene).play('select');
    this.scene.time.delayedCall(PRESS_MS, () => {
      this.down = false;
      if (this.plate.active) this.redraw();
      this.onClick();
    });
  }

  setDepth(d: number) {
    this.plate.setDepth(d);
    this.label.setDepth(d);
    return this;
  }

  private redraw() {
    this.plate.setFrame(this.col + 2 * (this.down ? 2 : this.selected ? 1 : 0));
    this.label.y = this.plate.y - LIFT + (this.down ? LIFT : 0);
  }
}
