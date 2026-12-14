import * as Phaser from 'phaser';
import { Controls, type Action } from '../config/controls';

const GAME_CODES = /^(Key[ADSEKLJRQGFMW]|Space|Arrow\w+|Digit\d|Numpad\d)$/;

/** Maps the keyboard to game actions (see config/controls.ts). */
export class InputMap {
  private keys = new Map<Action, Phaser.Input.Keyboard.Key[]>();

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) throw new Error('Keyboard input unavailable');
    // Ctrl is the punch key: stop Ctrl+S / Ctrl+D / Ctrl+E… from opening browser dialogs.
    // (Phaser only prevents defaults for unmodified keys. Ctrl+W/T/N can't be blocked by any page.)
    const block = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && GAME_CODES.test(e.code)) e.preventDefault();
    };
    window.addEventListener('keydown', block);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', block));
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
