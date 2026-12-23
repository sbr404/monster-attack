import * as Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';
import { Sfx } from '../systems/audio/Sfx';
import { pixelView } from '../systems/View';

/** Wipe: bands of ink slide in from the left, staggered top to bottom (a slanted edge), then on off to the right. */
const BANDS = 8;
/** Red stripe on each band's two ends (game px), and how far the bands overshoot the screen. */
const EDGE = 3;
const PAD = 12;
const COVER_MS = 240;
const REVEAL_MS = 260;
/** Delay between two bands (ms): the slant. */
const STAGGER = 22;
/** Hold while covered (ms), so the new screen has set itself up before it shows. */
const HOLD = 70;

/**
 * Screen transitions (launched by Boot, always on top): `wipe(scene, fn)` covers the screen, runs `fn` (the scene
 * switch) underneath, then uncovers. A wipe asked for while one runs is ignored.
 */
export class WipeScene extends Phaser.Scene {
  private bands: Phaser.GameObjects.Container[] = [];
  private busy = false;

  constructor() {
    super('Wipe');
  }

  create() {
    pixelView(this);
    const h = Math.ceil(GAME_HEIGHT / BANDS);
    const w = GAME_WIDTH + 2 * PAD;
    this.bands = [];
    for (let i = 0; i < BANDS; i++) {
      const strip = (x: number, wd: number, c: number) => this.add.image(x, 0, '__WHITE').setOrigin(0).setDisplaySize(wd, h).setTint(c);
      const c = this.add.container(0, i * h, [strip(0, w, P.ink), strip(0, EDGE, P.blood), strip(w - EDGE, EDGE, P.blood)]);
      c.setVisible(false);
      this.bands.push(c);
    }
  }

  /** Off-screen left / covering / off-screen right x of a band. */
  private static readonly AT = { left: -(GAME_WIDTH + 3 * PAD), cover: -PAD, right: GAME_WIDTH + PAD };

  run(fn: () => void) {
    if (this.busy) return;
    this.busy = true;
    this.scene.bringToTop();
    Sfx.of(this).play('woosh', { vol: 0.6 });
    const at = WipeScene.AT;
    let left = BANDS;
    this.bands.forEach((b, i) => {
      b.setVisible(true).setX(at.left);
      this.tweens.add({
        targets: b,
        x: at.cover,
        duration: COVER_MS,
        delay: i * STAGGER,
        ease: 'Quad.easeIn',
        onComplete: () => --left === 0 && this.covered(fn),
      });
    });
  }

  private covered(fn: () => void) {
    fn();
    this.scene.bringToTop();
    this.time.delayedCall(HOLD, () => {
      const at = WipeScene.AT;
      let left = BANDS;
      this.bands.forEach((b, i) =>
        this.tweens.add({
          targets: b,
          x: at.right,
          duration: REVEAL_MS,
          delay: i * STAGGER,
          ease: 'Quad.easeOut',
          onComplete: () => {
            b.setVisible(false);
            if (--left === 0) this.busy = false;
          },
        }),
      );
    });
  }
}

/** Switch screens behind a wipe (`fn` does the switch); without the Wipe scene running, just switches. */
export function wipe(scene: Phaser.Scene, fn: () => void) {
  const w = scene.scene.get('Wipe') as WipeScene | null;
  if (w && w.scene.isActive()) w.run(fn);
  else fn();
}
