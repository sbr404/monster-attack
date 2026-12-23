import type * as Phaser from 'phaser';
import { MusicTuning } from '../../config/game';
import { MUSIC_FILES, SONGS, type Song, type SongId } from '../../content/music';
import { INSTRUMENTS, makeKit, type Instrument } from './instruments';
import { midi } from '../../content/music/notation';

const STORAGE_KEY = 'forty-foot-fury-music-muted';

/** One playing loop: a looping source and a gain per layer, all into `out`. */
interface Playing {
  id: SongId;
  out: GainNode;
  sources: AudioBufferSourceNode[];
  layers: GainNode[];
}

/**
 * The music (songs are data in `src/content/music/`). Each song's layers are rendered once in an OfflineAudioContext
 * into buffers (loops are folded so they repeat seamlessly), then played as looping sources started together, so
 * timing is sample-exact. `setLevel` fades layers in and out (the rampage tracks build with the action), `setDuck`
 * holds the music down (cutscenes, mini-games), `dip` ducks it for a moment under a big hit, and `jingle` plays a
 * one-shot over (or instead of) the loop. One instance per game (`Music.of`); silent without Web Audio.
 */
export class Music {
  private static instance: Music | null = null;
  private cache = new Map<SongId, Promise<AudioBuffer[]>>();
  private master: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private dipGain: GainNode | null = null;
  private cur: Playing | null = null;
  /** The loop that should be playing (started once the audio is unlocked and rendered). */
  private want: SongId | null = null;
  private level = 0;
  /** Playback speed of the loop (Giga's slow motion plays it slower and deeper). */
  private rate = 1;
  muted: boolean;

  private constructor(private ctx: AudioContext | null) {
    this.muted = localStorage.getItem(STORAGE_KEY) === '1';
    if (!ctx) return;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : MusicTuning.volume;
    this.duckGain = ctx.createGain();
    this.dipGain = ctx.createGain();
    this.dipGain.connect(this.duckGain).connect(this.master).connect(ctx.destination);
    // browsers start audio suspended until the first click / key: start the wanted loop once it runs
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'running' && this.want && this.cur?.id !== this.want) this.start(this.want);
    });
  }

  static of(scene: Phaser.Scene): Music {
    if (!Music.instance) {
      const ctx = (scene.sound as unknown as { context?: AudioContext }).context ?? null;
      Music.instance = new Music(ctx);
      // dev: window.music for playtests
      if (import.meta.env.DEV) (window as unknown as { music: Music }).music = Music.instance;
    }
    return Music.instance;
  }

  toggleMute(): boolean {
    return this.setMuted(!this.muted);
  }

  setMuted(v: boolean): boolean {
    this.muted = v;
    localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : MusicTuning.volume, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  /** Render songs ahead of time (no wait when they're first played). */
  prepare(...ids: SongId[]) {
    for (const id of ids) this.buffers(id);
  }

  /** Loop a song (crossfading from the current one); the same song keeps playing. */
  play(id: SongId) {
    this.want = id;
    if (this.cur?.id === id) return;
    this.start(id);
  }

  /** Fade the loop out. */
  stop(fade = MusicTuning.fade) {
    this.want = null;
    this.release(fade);
  }

  /** Intensity: layers up to `n` play (0 = the base layer only). */
  setLevel(n: number) {
    if (n === this.level) return;
    this.level = n;
    if (!this.cur || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.cur.layers.forEach((g, i) => g.gain.setTargetAtTime(i <= n ? 1 : 0, t, MusicTuning.layerFade / 3));
  }

  /** Play the loop at `r` times its speed (and pitch), gliding there. */
  setRate(r: number) {
    if (r === this.rate) return;
    this.rate = r;
    if (!this.cur || !this.ctx) return;
    const t = this.ctx.currentTime;
    for (const s of this.cur.sources) s.playbackRate.setTargetAtTime(r, t, MusicTuning.rateGlide / 3);
  }

  /** Hold the music at `v` (1 = full) until changed. */
  setDuck(v: number) {
    if (!this.duckGain || !this.ctx || v === this.duckTarget) return;
    this.duckTarget = v;
    this.duckGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.12);
  }
  private duckTarget = 1;

  /** A moment's duck under a big sound: down to `depth`, back over `sec`. */
  dip(depth = MusicTuning.dip, sec = MusicTuning.dipTime) {
    if (!this.dipGain || !this.ctx) return;
    const g = this.dipGain.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(depth, t + 0.04);
    g.linearRampToValueAtTime(1, t + sec);
  }

  /**
   * A one-shot over the loop (ducked under it), or with `stop` instead of it. False when it can't play (muted, no
   * audio, still locked), so the caller can fall back to a sound effect.
   */
  jingle(id: SongId, o: { stop?: boolean } = {}): boolean {
    const ctx = this.ctx;
    if (o.stop) this.stop(0.15);
    if (!ctx || this.muted || ctx.state !== 'running' || !this.dipGain) return false;
    const target = this.dipGain;
    void this.buffers(id).then(([buf]) => {
      if (!buf) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = MusicTuning.jingle;
      src.connect(g).connect(this.master!);
      src.start();
      if (!o.stop && this.cur) {
        const t = ctx.currentTime;
        target.gain.cancelScheduledValues(t);
        target.gain.setValueAtTime(target.gain.value, t);
        target.gain.linearRampToValueAtTime(MusicTuning.underJingle, t + 0.08);
        target.gain.setValueAtTime(MusicTuning.underJingle, t + buf.duration - 0.4);
        target.gain.linearRampToValueAtTime(1, t + buf.duration + 0.3);
      }
    });
    return true;
  }

  private start(id: SongId) {
    const ctx = this.ctx;
    if (!ctx || !this.dipGain || ctx.state !== 'running') return;
    void this.buffers(id).then((bufs) => {
      if (this.want !== id || this.cur?.id === id || ctx.state !== 'running') return;
      const fadeIn = this.cur ? MusicTuning.fade : 0.05;
      this.release(MusicTuning.fade);
      const t = ctx.currentTime + 0.05;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0, t);
      out.gain.linearRampToValueAtTime(1, t + fadeIn);
      out.connect(this.dipGain!);
      const layers: GainNode[] = [];
      const sources = bufs.map((buf, i) => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.playbackRate.value = this.rate;
        const g = ctx.createGain();
        g.gain.value = i <= this.level ? 1 : 0;
        src.connect(g).connect(out);
        src.start(t);
        layers.push(g);
        return src;
      });
      this.cur = { id, out, sources, layers };
    });
  }

  private release(fade: number) {
    const p = this.cur;
    if (!p || !this.ctx) return;
    this.cur = null;
    const t = this.ctx.currentTime;
    p.out.gain.cancelScheduledValues(t);
    p.out.gain.setValueAtTime(p.out.gain.value, t);
    p.out.gain.linearRampToValueAtTime(0, t + fade);
    for (const s of p.sources) s.stop(t + fade + 0.05);
    setTimeout(() => p.out.disconnect(), (fade + 0.2) * 1000);
  }

  private buffers(id: SongId): Promise<AudioBuffer[]> {
    let p = this.cache.get(id);
    if (!p) {
      const files = MUSIC_FILES[id];
      const render = () => (this.ctx ? renderSong(SONGS[id], MusicTuning.sampleRate) : Promise.resolve([]));
      p = this.ctx && files ? this.load(id, files).catch(render) : render();
      this.cache.set(id, p);
    }
    return p;
  }

  /** A song from real audio files (`MUSIC_FILES`): `music/<id>.ogg`, then `<id>-1.ogg`… for its layers. */
  private async load(id: SongId, layers: number): Promise<AudioBuffer[]> {
    const ctx = this.ctx!;
    const names = Array.from({ length: layers }, (_, i) => (i ? `${id}-${i}` : id));
    return Promise.all(
      names.map(async (n) => {
        const res = await fetch(`${import.meta.env.BASE_URL}music/${n}.ogg`);
        if (!res.ok) throw new Error(`music/${n}.ogg: ${res.status}`);
        return ctx.decodeAudioData(await res.arrayBuffer());
      }),
    );
  }
}

/** Tokens of a part (all its bars, one token a 16th). */
const tokensOf = (bars: string[]) => bars.join(' ').trim().split(/\s+/);

/** Render a song: one buffer per layer (a loop's ringing tail is folded back onto its start). */
export async function renderSong(song: Song, sampleRate: number): Promise<AudioBuffer[]> {
  const step = 60 / song.bpm / 4;
  const parts = song.parts.map((p) => ({ p, tokens: tokensOf(p.bars) }));
  const steps = song.steps ?? Math.max(...parts.map((x) => x.tokens.length));
  const len = Math.round(steps * step * sampleRate);
  const loop = song.loop !== false;
  const top = Math.max(0, ...song.parts.map((p) => p.layer ?? 0));
  const out: AudioBuffer[] = [];
  for (let layer = 0; layer <= top; layer++) {
    const tail = Math.ceil(2 * sampleRate);
    const c = new OfflineAudioContext(1, len + tail, sampleRate);
    const kit = makeKit(c);
    for (const { p, tokens } of parts.filter((x) => (x.p.layer ?? 0) === layer)) {
      const inst: Instrument = INSTRUMENTS[p.inst];
      const bus = c.createGain();
      bus.gain.value = p.vol ?? 1;
      bus.connect(c.destination);
      const input = inst.setup ? inst.setup(c, kit, bus) : bus;
      for (let i = 0; i < steps; i++) {
        const tok = tokens[i % tokens.length];
        if (tok === '.' || tok === '-') continue;
        const t = i * step;
        if (inst.hit) {
          for (const ch of tok) inst.hit(c, kit, input, ch, t);
          continue;
        }
        let hold = 1;
        while (i + hold < steps && tokens[(i + hold) % tokens.length] === '-') hold++;
        for (const n of tok.split('+')) inst.note?.(c, kit, input, 440 * Math.pow(2, (midi(n) - 69) / 12), t, hold * step);
      }
    }
    const raw = await c.startRendering();
    if (!loop) {
      out.push(raw);
      continue;
    }
    const buf = new AudioBuffer({ length: len, sampleRate, numberOfChannels: 1 });
    const src = raw.getChannelData(0);
    const dst = buf.getChannelData(0);
    dst.set(src.subarray(0, len));
    for (let i = len; i < src.length; i++) dst[(i - len) % len] += src[i];
    out.push(buf);
  }
  return out;
}
