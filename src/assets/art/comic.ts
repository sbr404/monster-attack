import type * as Phaser from 'phaser';
import { Palette as P } from '../../config/palette';

/**
 * Comic page backgrounds (`systems/Comics`): white on transparent, tinted per panel.
 * `comicDots`: a halftone tile (8x8, two dots, offset rows) for a TileSprite.
 * `comicLines:<w>x<h>`: action lines bursting from the middle of a panel of that size.
 */
export function comicDots(scene: Phaser.Scene): string {
  const key = 'comicDots';
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, 8, 8)!;
  const c = t.getContext();
  c.fillStyle = hex(P.white);
  for (const [x, y] of [[1, 1], [5, 5]] as const) c.fillRect(x, y, 2, 2);
  t.refresh();
  return key;
}

export function comicLines(scene: Phaser.Scene, w: number, h: number): string {
  const key = `comicLines:${w}x${h}`;
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, w, h)!;
  const c = t.getContext();
  c.fillStyle = hex(P.white);
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.hypot(w, h);
  // thin wedges from just off the middle out past the corners (hard edges: no smoothing)
  c.imageSmoothingEnabled = false;
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 3) * 0.04;
    const da = 0.035 + (i % 2) * 0.02;
    const r0 = 10 + (i % 4) * 5;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a - da) * R, cy + Math.sin(a - da) * R);
    c.lineTo(cx + Math.cos(a + da) * R, cy + Math.sin(a + da) * R);
    c.closePath();
    c.fill();
  }
  // snap to hard pixels
  const img = c.getImageData(0, 0, w, h);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 127 ? 255 : 0;
  c.putImageData(img, 0, 0);
  t.refresh();
  return key;
}

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
