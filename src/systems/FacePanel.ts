import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Palette as P } from '../config/palette';

/**
 * Her face (64x64, or 80x80 for a portrait drawn that big; bigger ones and sheet frames cropped to the middle 64) in a comic-panel frame: ink and white border, a drop
 * shadow and stripes behind her in the mood's colours. Built about its centre (so it can pop and tilt); `W` is its size.
 */
export function facePanel(scene: Phaser.Scene, key: string, mood: 'gloat' | 'happy' | 'angry', frame?: number): { box: Phaser.GameObjects.Container; W: number; face: Phaser.GameObjects.Image } {
  // (a sheet's frame, e.g. the chewing mouth strip, else the whole image)
  const tex = frame === undefined ? scene.textures.get(key).getSourceImage() : scene.textures.getFrame(key, frame);
  const S = frame === undefined && tex.width >= 80 && tex.height >= 80 ? 80 : 64;
  const B = 4; // ink, white, white, ink
  const W = S + B * 2;
  const back = mood === 'angry' ? P.bloodLight : mood === 'gloat' ? P.yellow : P.pink;
  const shade = mood === 'angry' ? P.blood : mood === 'gloat' ? P.orange : P.dusk;
  const rect = (c: number, x: number, y: number, w: number, h: number) =>
    scene.add.image(x, y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(w, h).setTint(c).setTintMode(Phaser.TintModes.FILL);
  const h = W / 2;
  const parts: Phaser.GameObjects.GameObject[] = [
    rect(P.ink, -h + 2, -h + 2, W, W), // drop shadow
    rect(P.ink, -h, -h, W, W),
    rect(P.white, -h + 1, -h + 1, W - 2, W - 2),
    rect(P.ink, -h + 3, -h + 3, W - 6, W - 6),
    rect(back, -h + B, -h + B, S, S),
  ];
  // comic stripes behind her
  for (let i = 0; i < S / 16; i++) parts.push(rect(shade, -h + B, -h + B + 6 + i * 16, S, 4));
  const cx = Math.max(0, (tex.width - S) >> 1);
  const cy = Math.max(0, (tex.height - S) >> 1);
  const face = scene.add.image(-h + B - cx, -h + B - cy, key, frame).setOrigin(0).setCrop(cx, cy, S, S);
  parts.push(face);
  return { box: scene.add.container(0, 0, parts), W, face };
}
