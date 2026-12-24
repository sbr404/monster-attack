import type * as Phaser from 'phaser';
import { Palette as P } from '../../config/palette';

export type Pt = readonly [number, number];

/**
 * A comic panel background (`systems/ComicView`): a polygon (in a `w` x `h` texture, transparent outside it)
 * filled with `base`, action lines bursting from `focus` in `lines`, halftone dots in `dots` that grow towards the
 * edges, and a 2 px ink border. Drawn on a canvas, then snapped to hard pixels and to the colours used (palette only).
 */
export function comicPanel(scene: Phaser.Scene, w: number, h: number, poly: readonly Pt[], focus: Pt, base: number, lines: number, dots: number): string {
  const key = `comicPanel:${w}x${h}:${poly.join(';')}:${base}:${lines}:${dots}`;
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, w, h)!;
  const c = t.getContext();
  const path = () => {
    c.beginPath();
    poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };
  c.save();
  path();
  c.clip();
  c.fillStyle = hex(base);
  c.fillRect(0, 0, w, h);
  // halftone: a grid of dots, bigger the further from the focus
  const [fx, fy] = focus;
  const far = Math.hypot(Math.max(fx, w - fx), Math.max(fy, h - fy));
  c.fillStyle = hex(dots);
  for (let y = 0; y < h; y += 4)
    for (let x = (y / 4) % 2 ? 2 : 0; x < w; x += 4) {
      const r = (Math.hypot(x - fx, y - fy) / far) * 2.2;
      if (r < 0.6) continue;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  // action lines from the focus out past the edges
  c.fillStyle = hex(lines);
  const R = Math.hypot(w, h) * 1.2;
  const n = 44;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + ((i * 7) % 5) * 0.012;
    const da = 0.012 + ((i * 3) % 4) * 0.008;
    const r0 = 18 + ((i * 5) % 6) * 6;
    c.beginPath();
    c.moveTo(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0);
    c.lineTo(fx + Math.cos(a - da) * R, fy + Math.sin(a - da) * R);
    c.lineTo(fx + Math.cos(a + da) * R, fy + Math.sin(a + da) * R);
    c.closePath();
    c.fill();
  }
  // the ink border: a 4 px stroke on the clipped path leaves 2 px inside
  path();
  c.lineWidth = 4;
  c.strokeStyle = hex(P.ink);
  c.stroke();
  c.restore();
  snap(c, w, h, [base, lines, dots, P.ink]);
  t.refresh();
  return key;
}

/** Hard alpha and only the given colours (nearest), so the canvas's smoothing leaves no stray colours. */
function snap(c: CanvasRenderingContext2D, w: number, h: number, colours: number[]) {
  const img = c.getImageData(0, 0, w, h);
  const d = img.data;
  const rgb = colours.map((k) => [(k >> 16) & 255, (k >> 8) & 255, k & 255]);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) {
      d[i + 3] = 0;
      continue;
    }
    d[i + 3] = 255;
    let best = rgb[0];
    let bd = Infinity;
    for (const k of rgb) {
      const dd = (d[i] - k[0]) ** 2 + (d[i + 1] - k[1]) ** 2 + (d[i + 2] - k[2]) ** 2;
      if (dd < bd) (bd = dd), (best = k);
    }
    d[i] = best[0];
    d[i + 1] = best[1];
    d[i + 2] = best[2];
  }
  c.putImageData(img, 0, 0);
}

/** A plain filled polygon (`fill` null: just the border) with an ink border `ink` px wide inside it (the column's white back, masks, panel frames). */
export function comicShape(scene: Phaser.Scene, w: number, h: number, poly: readonly Pt[], fill: number | null, ink: number): string {
  const key = `comicShape:${w}x${h}:${poly.join(';')}:${fill}:${ink}`;
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, w, h)!;
  const c = t.getContext();
  c.save();
  c.beginPath();
  poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.clip();
  if (fill !== null) {
    c.fillStyle = hex(fill);
    c.fillRect(0, 0, w, h);
  }
  if (ink) {
    c.lineWidth = ink * 2;
    c.strokeStyle = hex(P.ink);
    c.stroke();
  }
  c.restore();
  snap(c, w, h, fill === null ? [P.ink] : [fill, P.ink]);
  t.refresh();
  return key;
}

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
