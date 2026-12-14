/**
 * Hit-stop: freeze gameplay for a few frames on impact so hits feel heavy.
 * The scene asks `tick()` once per frame; while it returns true, gameplay,
 * physics, tweens, timers and particles are skipped (camera shake keeps going).
 */
export class HitStop {
  private frames = 0;

  /** Request a freeze of `n` frames (pillar: 2–4). Overlapping requests don't stack. */
  trigger(n: number) {
    this.frames = Math.max(this.frames, Math.min(6, Math.round(n)));
  }

  get active() {
    return this.frames > 0;
  }

  /** Call once per frame. Returns true if this frame is frozen. */
  tick(): boolean {
    if (this.frames <= 0) return false;
    this.frames--;
    return true;
  }
}
