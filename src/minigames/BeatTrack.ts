/** How a press was judged. */
export type Judgement = 'perfect' | 'good' | 'miss';

export interface BeatTrackConfig {
  /** Number of beats. */
  beats: number;
  /** Seconds between the first two beats; each next gap is multiplied by `accel` down to `minGap`. */
  firstGap: number;
  accel: number;
  minGap: number;
  /** The hit window is this fraction of the current gap (capped below by `minWindow`, s). */
  window: number;
  minWindow: number;
  /** First `perfect` fraction of a window counts as PERFECT. */
  perfect: number;
  /** Misses allowed before the track fails. */
  lives: number;
  /** Delay before the first beat (s). */
  lead: number;
  /** A press with nothing to hit costs no life, but locks the button this long (s), so mashing loses. */
  whiffLock: number;
}

export interface Beat {
  index: number;
  at: number;
  window: number;
  /** null = still open. */
  result: Judgement | null;
}

/**
 * A reusable rhythm track: beats that speed up, a hit window per beat, judging of
 * presses, misses and lives. Mini-games add the visuals: `onBeat` when a beat opens,
 * `onJudge` when it's hit or missed.
 */
export class BeatTrack {
  readonly beats: Beat[] = [];
  perfects = 0;
  goods = 0;
  misses = 0;
  private t = 0;
  private next = 0;
  private lock = 0;

  onBeat: (b: Beat) => void = () => {};
  onJudge: (b: Beat, j: Judgement) => void = () => {};
  /** Pressed with nothing to hit (no penalty except the lock). */
  onWhiff: () => void = () => {};

  constructor(readonly cfg: BeatTrackConfig) {
    let at = cfg.lead;
    let gap = cfg.firstGap;
    for (let i = 0; i < cfg.beats; i++) {
      this.beats.push({ index: i, at, window: Math.max(cfg.minWindow, gap * cfg.window), result: null });
      at += gap;
      gap = Math.max(cfg.minGap, gap * cfg.accel);
    }
  }

  get failed(): boolean {
    return this.misses >= this.cfg.lives;
  }

  /** All beats judged (or the track failed). */
  get over(): boolean {
    return this.failed || this.beats.every((b) => b.result !== null);
  }

  /** The beat currently open for a hit, if any. */
  get open(): Beat | null {
    return this.beats.find((b) => b.result === null && this.t >= b.at && this.t <= b.at + b.window) ?? null;
  }

  update(dt: number) {
    if (this.over) return;
    this.t += dt;
    this.lock = Math.max(0, this.lock - dt);
    while (this.next < this.beats.length && this.t >= this.beats[this.next].at) this.onBeat(this.beats[this.next++]);
    // windows that closed without a press
    for (const b of this.beats) {
      if (b.result === null && this.t > b.at + b.window) {
        b.result = 'miss';
        this.misses++;
        this.onJudge(b, 'miss');
        if (this.failed) return;
      }
    }
  }

  /** Still stumbling from a whiff. */
  get locked(): boolean {
    return this.lock > 0;
  }

  /** The player pressed the action button. null = ignored or a whiff. */
  press(): Judgement | null {
    if (this.over || this.lock > 0) return null;
    const b = this.open;
    if (!b) {
      // stomped on nothing
      this.lock = this.cfg.whiffLock;
      this.onWhiff();
      return null;
    }
    const j: Judgement = this.t - b.at <= b.window * this.cfg.perfect ? 'perfect' : 'good';
    b.result = j;
    if (j === 'perfect') this.perfects++;
    else this.goods++;
    this.onJudge(b, j);
    return j;
  }
}
