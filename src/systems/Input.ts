import * as Phaser from 'phaser';
import { Controls, type Action } from '../config/controls';

/** Maps the keyboard to game actions (see config/controls.ts). */
export class InputMap {
  private keys = new Map<Action, Phaser.Input.Keyboard.Key[]>();

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) throw new Error('Keyboard input unavailable');
    for (const action of Object.keys(Controls) as Action[]) {
      this.keys.set(
        action,
        Controls[action].map((name) => kb.addKey(Phaser.Input.Keyboard.KeyCodes[name as keyof typeof Phaser.Input.Keyboard.KeyCodes], true)),
      );
    }
  }

  down(a: Action): boolean {
    return this.keys.get(a)!.some((k) => k.isDown);
  }

  /** True only on the frame the key went down. */
  pressed(a: Action): boolean {
    return this.keys.get(a)!.some((k) => Phaser.Input.Keyboard.JustDown(k));
  }

  /** -1, 0 or 1. */
  axisX(): number {
    return (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
  }

  axisY(): number {
    return (this.down('down') ? 1 : 0) - (this.down('up') ? 1 : 0);
  }
}
