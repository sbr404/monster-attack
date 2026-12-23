import * as Phaser from 'phaser';
import { Music } from './audio/Music';
import { Sfx } from './audio/Sfx';

/** `ui/sound.png` (texture `sound`): the speaker on (left) and muted (right), 36x36 each, drawn at a quarter size. */
const W = 36;
const SCALE = 0.25;
const MARGIN = 4;
const DEPTH = 50;

/** Everything off (sound effects and music)? The M key in a level can also turn just the music off. */
export const allMuted = (scene: Phaser.Scene) => Sfx.of(scene).muted && Music.of(scene).muted;

/**
 * The sound on / off button in the top left corner of the menu screens: clicking it (or M) mutes or unmutes
 * everything (`key: false`: no M, over a level whose HUD owns it). Returns the button, so a screen can move it.
 */
export function soundToggle(scene: Phaser.Scene, at: { x?: number; y?: number; key?: boolean } = {}): Phaser.GameObjects.Image {
  const tex = scene.textures.get('sound');
  if (!tex.has('on')) {
    tex.add('on', 0, 0, 0, W, W);
    tex.add('off', 0, W, 0, W, W);
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  const img = scene.add
    .image(at.x ?? MARGIN, at.y ?? MARGIN, 'sound', allMuted(scene) ? 'off' : 'on')
    .setOrigin(0)
    .setScale(SCALE)
    .setDepth(DEPTH)
    .setInteractive({ useHandCursor: true });
  const toggle = () => {
    const off = !allMuted(scene);
    Sfx.of(scene).setMuted(off);
    Music.of(scene).setMuted(off);
    img.setFrame(off ? 'off' : 'on');
  };
  img.on('pointerdown', toggle);
  // (not over a level: its HUD owns M there)
  if (at.key !== false) {
    scene.input.keyboard?.on('keydown-M', toggle);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.keyboard?.off('keydown-M', toggle));
  }
  return img;
}
