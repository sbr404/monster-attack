import { hex } from '../config/palette';

/**
 * Tiny pixel-plotting helper used by the procedural placeholder art.
 * All coordinates are integers relative to the current frame origin.
 */
export class Pen {
  ox = 0;
  oy = 0;

  constructor(
    readonly ctx: CanvasRenderingContext2D,
    public w: number,
    public h: number,
  ) {}

  /** Move the origin to a frame cell. */
  at(ox: number, oy: number, w: number, h: number): this {
    this.ox = ox;
    this.oy = oy;
    this.w = w;
    this.h = h;
    return this;
  }

  px(x: number, y: number, c: number): this {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    this.ctx.fillStyle = hex(c);
    this.ctx.fillRect(this.ox + x, this.oy + y, 1, 1);
    return this;
  }

  /** Erase a rect back to transparent. */
  clear(x: number, y: number, w: number, h: number): this {
    this.ctx.clearRect(this.ox + Math.max(0, x), this.oy + Math.max(0, y), Math.min(w, this.w - x), Math.min(h, this.h - y));
    return this;
  }

  rect(x: number, y: number, w: number, h: number, c: number): this {
    x = Math.round(x);
    y = Math.round(y);
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(this.w, x + w);
    const y1 = Math.min(this.h, y + h);
    if (x1 <= x0 || y1 <= y0) return this;
    this.ctx.fillStyle = hex(c);
    this.ctx.fillRect(this.ox + x0, this.oy + y0, x1 - x0, y1 - y0);
    return this;
  }

  hline(x: number, y: number, len: number, c: number): this {
    return this.rect(x, y, len, 1, c);
  }

  vline(x: number, y: number, len: number, c: number): this {
    return this.rect(x, y, 1, len, c);
  }

  /** Filled pixel ellipse (centre + radii, may be fractional). */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: number): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / (rx + 0.35);
        const dy = (y - cy) / (ry + 0.35);
        if (dx * dx + dy * dy <= 1) this.px(x, y, c);
      }
    }
    return this;
  }

  /** Thick line made of square dabs (good for limbs). */
  line(x0: number, y0: number, x1: number, y1: number, c: number, thick = 1): this {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const r = Math.floor(thick / 2);
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / steps);
      const y = Math.round(y0 + ((y1 - y0) * i) / steps);
      this.rect(x - r, y - r, thick, thick, c);
    }
    return this;
  }

  /** Draw a pattern of characters → colours. '.' or ' ' is transparent. */
  pattern(x: number, y: number, rows: string[], colors: Record<string, number>): this {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === '.' || ch === ' ') continue;
        const c = colors[ch];
        if (c !== undefined) this.px(x + i, y + j, c);
      }
    });
    return this;
  }

  /**
   * Add a 1px outline in colour `c` around every opaque pixel of the
   * current frame (4-neighbourhood). Call after drawing the fills.
   */
  outline(c: number): this {
    const { ctx, ox, oy, w, h } = this;
    const img = ctx.getImageData(ox, oy, w, h);
    const a = img.data;
    const solid = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
    const marks: number[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (solid(x, y)) continue;
        if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) marks.push(x, y);
      }
    }
    ctx.fillStyle = hex(c);
    for (let i = 0; i < marks.length; i += 2) ctx.fillRect(ox + marks[i], oy + marks[i + 1], 1, 1);
    return this;
  }
}

/** Deterministic PRNG so generated art is stable between runs. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}
