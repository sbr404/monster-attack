import type * as Phaser from 'phaser';
import { GAME_WIDTH } from '../../config/game';
import { RECIPES, render, type SfxKey } from './synth';

export interface PlayOpts {
  /** World x: pans left/right and fades with distance from the camera centre. */
  x?: number;
  vol?: number;
  /** Playback-rate multiplier (pitch). A little random variation is added anyway. */
  rate?: number;
}

/** Minimum gap between two plays of the same sound (ms), so a 200-blood splash isn't 200 splats. */
const MIN_GAP: Partial<Record<SfxKey, number>> = {
  splat: 70,
  squish: 60,
  scream: 140,
  crumble: 110,
  glass: 90,
  crunch: 80,
  punch: 50,
  rumble: 300,
  siren: 1500,
  rifle: 40,
  turret: 50,
};
const MAX_VOICES = 24;
const STORAGE_KEY = 'monster-attack-muted';

/**
 * Sound effects, played straight on Phaser's Web Audio context. Buffers are
 * synthesised from `RECIPES` on first use. One instance per game (`Sfx.of`).
 */
export class Sfx {
  private static instance: Sfx | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private last = new Map<SfxKey, number>();
  private voices = 0;
  private warming = false;
  private master: GainNode | null = null;
  private camera: Phaser.Cameras.Scene2D.Camera | null = null;
  muted: boolean;

  private constructor(private ctx: AudioContext | null) {
    this.muted = localStorage.getItem(STORAGE_KEY) === '1';
    if (ctx) {
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(ctx.destination);
    }
  }

  /** The game's sound player (no-op if the browser has no Web Audio). */
  static of(scene: Phaser.Scene): Sfx {
    if (!Sfx.instance) {
      const ctx = (scene.sound as unknown as { context?: AudioContext }).context ?? null;
      Sfx.instance = new Sfx(ctx);
    }
    return Sfx.instance;
  }

  /** The camera used for panning / distance (the game scene's). */
  listen(camera: Phaser.Cameras.Scene2D.Camera) {
    this.camera = camera;
  }

  toggleMute(): boolean {
    return this.setMuted(!this.muted);
  }

  setMuted(v: boolean): boolean {
    this.muted = v;
    localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.02);
    return this.muted;
  }

  /** Synthesises the buffers not made yet, one every few frames in the background, so no first play hitches. */
  private warm() {
    if (this.warming || !this.ctx) return;
    this.warming = true;
    const ctx = this.ctx;
    const keys = (Object.keys(RECIPES) as SfxKey[]).filter((k) => !this.buffers.has(k));
    const next = () => {
      const k = keys.shift();
      if (!k) return;
      if (!this.buffers.has(k)) this.buffers.set(k, render(ctx, RECIPES[k]));
      setTimeout(next, 60);
    };
    setTimeout(next, 60);
  }

  play(key: SfxKey, o: PlayOpts = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted || ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.last.get(key) ?? -1e9) < (MIN_GAP[key] ?? 35)) return;
    if (this.voices >= MAX_VOICES) return;
    this.last.set(key, now);

    let vol = o.vol ?? 1;
    let pan = 0;
    if (o.x !== undefined && this.camera) {
      const view = this.camera.worldView;
      const cx = view.centerX || this.camera.midPoint.x;
      const dx = (o.x - cx) / (GAME_WIDTH / 2);
      pan = Math.max(-0.8, Math.min(0.8, dx * 0.7));
      if (Math.abs(dx) > 1) vol *= Math.max(0.15, 1 - (Math.abs(dx) - 1) * 0.8); // off screen: quieter
    }

    this.warm();
    let buf = this.buffers.get(key);
    if (!buf) {
      buf = render(ctx, RECIPES[key]);
      this.buffers.set(key, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = (o.rate ?? 1) * (0.92 + Math.random() * 0.16);
    const gain = ctx.createGain();
    gain.gain.value = vol;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    src.connect(gain).connect(panner).connect(this.master);
    this.voices++;
    src.onended = () => {
      this.voices--;
      panner.disconnect();
    };
    src.start();
  }
}
