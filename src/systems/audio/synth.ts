/**
 * Tiny offline synthesizer: every sound effect is rendered from a recipe into an
 * AudioBuffer the first time it's played. No audio files to ship. To replace a
 * sound with a recorded one later, load it into the cache under the same key
 * (see Sfx.ts) and the recipe is skipped.
 */

export type Wave = 'sine' | 'square' | 'saw' | 'triangle' | 'noise';

/** One voice of a recipe. Frequencies & cutoffs sweep linearly from start to end. */
export interface Layer {
  wave: Wave;
  /** Start / end pitch in Hz (ignored for noise). */
  f0?: number;
  f1?: number;
  /** Seconds. */
  at?: number;
  dur: number;
  attack?: number;
  /** 0..1 */
  vol?: number;
  /** One-pole low-pass cutoff sweep (Hz). */
  lp0?: number;
  lp1?: number;
  /** Pitch wobble: depth (fraction of pitch) and rate (Hz). */
  vibDepth?: number;
  vibRate?: number;
  /** Amplitude flutter (wet, gurgly): rate in Hz. */
  flutter?: number;
  /** Random amplitude crackle 0..1 (rubble). */
  crackle?: number;
  /** Exponential decay shape: higher = punchier. Default 3. */
  curve?: number;
  /** Overdrive (soft clipping) before the low-pass: 0 clean, ~4-10 crunchy guitar. */
  drive?: number;
}

export type Recipe = Layer[];

export function render(ctx: BaseAudioContext, recipe: Recipe): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.ceil(sr * Math.max(...recipe.map((l) => (l.at ?? 0) + l.dur)) + sr * 0.02);
  const buf = ctx.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  for (const l of recipe) renderLayer(out, sr, l);
  // normalise to a sane peak
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0.95) for (let i = 0; i < len; i++) out[i] *= 0.95 / peak;
  return buf;
}

function renderLayer(out: Float32Array, sr: number, l: Layer) {
  const start = Math.floor((l.at ?? 0) * sr);
  const n = Math.floor(l.dur * sr);
  const f0 = l.f0 ?? 220;
  const f1 = l.f1 ?? f0;
  const atk = Math.max(1, Math.floor((l.attack ?? 0.004) * sr));
  const vol = l.vol ?? 0.5;
  const curve = l.curve ?? 3;
  let phase = 0;
  let lp = 0;
  let crack = 1;
  for (let i = 0; i < n && start + i < out.length; i++) {
    const t = i / n;
    const time = i / sr;
    // envelope: short attack, exponential-ish decay
    const env = (i < atk ? i / atk : 1) * Math.pow(1 - t, curve);
    let f = f0 + (f1 - f0) * t;
    if (l.vibDepth) f *= 1 + l.vibDepth * Math.sin(time * Math.PI * 2 * (l.vibRate ?? 6));
    phase += f / sr;
    const p = phase % 1;
    let s: number;
    switch (l.wave) {
      case 'sine':
        s = Math.sin(p * Math.PI * 2);
        break;
      case 'square':
        s = p < 0.5 ? 1 : -1;
        break;
      case 'saw':
        s = p * 2 - 1;
        break;
      case 'triangle':
        s = 1 - 4 * Math.abs(p - 0.5);
        break;
      default:
        s = Math.random() * 2 - 1;
    }
    if (l.drive) s = Math.tanh(s * l.drive) / Math.tanh(l.drive);
    if (l.lp0) {
      const cut = l.lp0 + ((l.lp1 ?? l.lp0) - l.lp0) * t;
      const k = 1 - Math.exp((-2 * Math.PI * cut) / sr);
      lp += (s - lp) * k;
      s = lp;
    }
    if (l.flutter) s *= 0.55 + 0.45 * Math.sin(time * Math.PI * 2 * l.flutter);
    if (l.crackle) {
      if (Math.random() < 0.002) crack = 1 + Math.random() * 3 * l.crackle;
      crack += (1 - crack) * 0.01;
      s *= crack;
    }
    out[start + i] += s * env * vol;
  }
}

/** A run of short notes (fanfares, chimes). */
const notes = (wave: Wave, freqs: number[], step: number, dur: number, vol = 0.3): Recipe =>
  freqs.map((f, i) => ({ wave, f0: f, at: i * step, dur: i === freqs.length - 1 ? dur * 2.5 : dur, vol, curve: 1.5, lp0: 3500 }));

/** A distorted guitar power chord (root, fifth, octave); `mute` = palm-muted chug. */
const power = (root: number, at: number, dur: number, mute = false, vol = 0.16): Recipe => {
  const lp = mute ? 700 : 2600;
  const curve = mute ? 3 : 0.8;
  return [
    { wave: 'saw', f0: root, at, dur, vol, drive: 7, lp0: lp, curve },
    { wave: 'saw', f0: root * 1.0045, at, dur, vol: vol * 0.7, drive: 7, lp0: lp, curve },
    { wave: 'saw', f0: root * 1.5, at, dur, vol: vol * 0.8, drive: 7, lp0: lp, curve },
    { wave: 'saw', f0: root * 2.003, at, dur, vol: vol * 0.5, drive: 6, lp0: lp, curve },
  ];
};
const kick = (at: number, vol = 0.9): Recipe => [{ wave: 'sine', f0: 130, f1: 38, at, dur: 0.16, vol, curve: 2 }];
const snare = (at: number): Recipe => [
  { wave: 'noise', at, dur: 0.14, vol: 0.45, lp0: 5000, lp1: 2000, curve: 2.5 },
  { wave: 'triangle', f0: 190, f1: 150, at, dur: 0.08, vol: 0.4 },
];

/** Every sound in the game. Keys are what game code passes to `Sfx.play`. */
export const RECIPES = {
  // --- giant
  swing: [{ wave: 'noise', dur: 0.2, attack: 0.06, vol: 0.35, lp0: 500, lp1: 2600, curve: 2 }],
  woosh: [{ wave: 'noise', dur: 0.4, attack: 0.15, vol: 0.5, lp0: 300, lp1: 2200, curve: 1.6 }],
  // an assault rifle: a short, tight crack (fired in bursts)
  rifle: [
    { wave: 'noise', dur: 0.05, vol: 0.55, lp0: 7000, lp1: 1500, curve: 5 },
    { wave: 'square', f0: 220, f1: 90, dur: 0.04, vol: 0.2, curve: 4 },
  ],
  // the riot van's roof turret: heavier, a thump under the crack
  turret: [
    { wave: 'noise', dur: 0.09, vol: 0.7, lp0: 4000, lp1: 600, curve: 4 },
    { wave: 'sine', f0: 120, f1: 50, dur: 0.1, vol: 0.6, curve: 3 },
  ],
  // a finger-flick like a whip: a rising whoosh, then the crack at its tip
  flick: [
    { wave: 'noise', dur: 0.13, attack: 0.1, vol: 0.5, lp0: 500, lp1: 6000, curve: 0.4 },
    { wave: 'noise', at: 0.12, dur: 0.04, vol: 0.9, lp0: 10000, lp1: 3000, curve: 6 },
    { wave: 'square', at: 0.12, f0: 2400, f1: 900, dur: 0.03, vol: 0.2, curve: 4 },
  ],
  // a tiny's head puffing up in her fist: a rubbery rising squeak
  puff: [
    { wave: 'square', f0: 300, f1: 900, dur: 0.16, vol: 0.18, curve: 1.5 },
    { wave: 'sine', f0: 600, f1: 1400, dur: 0.14, vol: 0.2 },
  ],
  punch: [
    { wave: 'noise', dur: 0.14, vol: 0.7, lp0: 1600, lp1: 250 },
    { wave: 'sine', f0: 140, f1: 45, dur: 0.18, vol: 0.8 },
  ],
  jump: [
    { wave: 'noise', dur: 0.18, attack: 0.03, vol: 0.3, lp0: 300, lp1: 1400 },
    { wave: 'sine', f0: 70, f1: 130, dur: 0.15, vol: 0.4 },
  ],
  land: [
    { wave: 'sine', f0: 110, f1: 38, dur: 0.3, vol: 0.9, curve: 2.5 },
    { wave: 'noise', dur: 0.2, vol: 0.5, lp0: 400, lp1: 80 },
  ],
  stomp: [
    { wave: 'sine', f0: 95, f1: 30, dur: 0.55, vol: 1, curve: 2.2 },
    { wave: 'noise', dur: 0.45, vol: 0.8, lp0: 700, lp1: 60, crackle: 0.5 },
  ],
  boom: [
    { wave: 'sine', f0: 75, f1: 24, dur: 1.4, vol: 1, curve: 1.8 },
    { wave: 'noise', dur: 1.5, vol: 0.9, lp0: 900, lp1: 40, crackle: 1, curve: 1.6 },
  ],
  // a cartoon glint: a bright ding with a shimmer on it
  gleam: [
    { wave: 'sine', f0: 2300, f1: 2500, dur: 0.4, vol: 0.22, vibDepth: 0.02, vibRate: 28, curve: 2.5 },
    { wave: 'sine', f0: 3500, f1: 3700, at: 0.06, dur: 0.35, vol: 0.14, vibDepth: 0.03, vibRate: 32, curve: 2.5 },
  ],
  power: [
    { wave: 'saw', f0: 80, f1: 420, dur: 1.1, attack: 0.6, vol: 0.25, lp0: 400, lp1: 2400, curve: 0.6, vibDepth: 0.04, vibRate: 11 },
    { wave: 'noise', dur: 1.1, attack: 0.8, vol: 0.25, lp0: 200, lp1: 1500, curve: 0.5 },
  ],
  chomp: [
    { wave: 'noise', dur: 0.06, vol: 0.7, lp0: 2200, lp1: 600 },
    { wave: 'noise', at: 0.09, dur: 0.08, vol: 0.8, lp0: 1800, lp1: 400 },
    { wave: 'sine', f0: 160, f1: 80, dur: 0.18, vol: 0.4 },
  ],
  // a wet, crunchy chew: teeth, gristle, a little bone
  chew: [
    { wave: 'noise', dur: 0.1, vol: 0.6, lp0: 1600, lp1: 300, flutter: 35 },
    { wave: 'noise', at: 0.03, dur: 0.07, vol: 0.45, lp0: 5000, lp1: 1800, crackle: 1 },
    { wave: 'sine', f0: 140, f1: 70, dur: 0.12, vol: 0.45, curve: 2 },
  ],
  // one enormous swallow: a gulp, then it slides all the way down
  swallow: [
    { wave: 'sine', f0: 340, f1: 90, dur: 0.32, vol: 0.9, curve: 1.4 },
    { wave: 'noise', at: 0.05, dur: 0.3, vol: 0.4, lp0: 900, lp1: 200, flutter: 30 },
    { wave: 'sine', f0: 180, f1: 30, at: 0.3, dur: 0.9, vol: 1, curve: 1.6, vibDepth: 0.15, vibRate: 9 },
    { wave: 'noise', at: 0.35, dur: 0.8, vol: 0.3, lp0: 400, lp1: 80, flutter: 14 },
  ],
  // a long, rattling, satisfied belch
  zap: [
    { wave: 'noise', dur: 0.32, vol: 0.5, lp0: 6000, lp1: 1500, crackle: 1 },
    { wave: 'saw', f0: 900, f1: 180, dur: 0.28, vol: 0.18, lp0: 2500 },
  ],
  burp: [
    { wave: 'saw', f0: 92, f1: 64, dur: 0.85, attack: 0.04, vol: 0.7, lp0: 750, lp1: 280, vibDepth: 0.1, vibRate: 23, flutter: 27, curve: 1.1 },
    { wave: 'square', f0: 46, f1: 34, dur: 0.8, attack: 0.05, vol: 0.3, lp0: 400, flutter: 19, curve: 1.2 },
    { wave: 'noise', dur: 0.8, attack: 0.03, vol: 0.25, lp0: 600, lp1: 150, flutter: 31, curve: 1.3 },
  ],
  // a hungry stomach: a long wobbling gurgle, up then down
  growl: [
    { wave: 'sine', f0: 70, f1: 115, dur: 0.5, attack: 0.05, vol: 0.65, vibDepth: 0.2, vibRate: 14, flutter: 18, curve: 1 },
    { wave: 'sine', f0: 125, f1: 58, at: 0.42, dur: 0.65, vol: 0.6, vibDepth: 0.25, vibRate: 11, flutter: 22, curve: 1.2 },
    { wave: 'noise', dur: 1.05, attack: 0.1, vol: 0.3, lp0: 320, lp1: 110, flutter: 25, curve: 1.3 },
  ],
  glug: [
    { wave: 'sine', f0: 320, f1: 170, dur: 0.09, vol: 0.5, curve: 1 },
    { wave: 'sine', f0: 280, f1: 150, at: 0.12, dur: 0.1, vol: 0.5, curve: 1 },
    { wave: 'noise', dur: 0.25, vol: 0.15, lp0: 500, flutter: 22 },
  ],
  slurp: [
    { wave: 'noise', dur: 0.5, attack: 0.06, vol: 0.55, lp0: 350, lp1: 2600, flutter: 30, curve: 1.2 },
    { wave: 'sine', f0: 260, f1: 720, dur: 0.4, attack: 0.04, vol: 0.3, flutter: 18, curve: 1 },
  ],
  // --- carnage
  splat: [
    { wave: 'noise', dur: 0.16, vol: 0.7, lp0: 2600, lp1: 350, flutter: 40 },
    { wave: 'sine', f0: 260, f1: 70, dur: 0.12, vol: 0.4 },
  ],
  squish: [
    { wave: 'noise', dur: 0.24, vol: 0.7, lp0: 900, lp1: 180, flutter: 28 },
    { wave: 'sine', f0: 190, f1: 55, dur: 0.2, vol: 0.5 },
  ],
  scream: [{ wave: 'saw', f0: 950, f1: 700, dur: 0.38, attack: 0.03, vol: 0.13, lp0: 2800, vibDepth: 0.06, vibRate: 9, curve: 1.2 }],
  crunch: [
    { wave: 'noise', dur: 0.3, vol: 0.7, lp0: 4500, lp1: 1200, crackle: 1 },
    { wave: 'square', f0: 95, f1: 55, dur: 0.22, vol: 0.25, lp0: 900 },
  ],
  crumble: [{ wave: 'noise', dur: 0.45, vol: 0.5, lp0: 1100, lp1: 200, crackle: 1, curve: 2 }],
  glass: [
    { wave: 'sine', f0: 2600, dur: 0.12, vol: 0.18, curve: 4 },
    { wave: 'sine', f0: 3300, at: 0.03, dur: 0.1, vol: 0.15, curve: 4 },
    { wave: 'noise', dur: 0.12, vol: 0.25, lp0: 7000, lp1: 3000 },
  ],
  rumble: [
    { wave: 'noise', dur: 1.3, attack: 0.05, vol: 0.9, lp0: 260, lp1: 60, crackle: 0.8, curve: 1.6 },
    { wave: 'sine', f0: 48, f1: 34, dur: 1.2, vol: 0.6, curve: 1.6 },
  ],
  // a pistol: a sharp crack
  shot: [
    { wave: 'noise', dur: 0.09, vol: 0.55, lp0: 6000, lp1: 1200, curve: 5 },
    { wave: 'square', f0: 220, f1: 60, dur: 0.06, vol: 0.25, curve: 4 },
  ],
  // a squad car's wail, two rising sweeps
  siren: [
    { wave: 'square', f0: 620, f1: 980, dur: 0.45, vol: 0.12, lp0: 2600, curve: 0.4 },
    { wave: 'square', f0: 620, f1: 980, at: 0.45, dur: 0.45, vol: 0.12, lp0: 2600, curve: 0.4 },
  ],
  honk: [
    { wave: 'square', f0: 330, dur: 0.24, vol: 0.18, lp0: 2200, curve: 0.5 },
    { wave: 'square', f0: 415, dur: 0.24, vol: 0.18, lp0: 2200, curve: 0.5 },
  ],
  // --- UI / mini-games
  tick: [{ wave: 'sine', f0: 1050, dur: 0.05, vol: 0.3 }],
  perfect: notes('square', [880, 1320], 0.06, 0.08, 0.2),
  good: notes('square', [660, 880], 0.06, 0.07, 0.18),
  miss: [{ wave: 'square', f0: 160, f1: 95, dur: 0.25, vol: 0.22, lp0: 1200, curve: 1 }],
  // a huge breath in: roaring wind that rises and rises
  inhale: [
    { wave: 'noise', dur: 3.3, attack: 2.6, vol: 0.75, lp0: 250, lp1: 4200, curve: 0.5 },
    { wave: 'saw', f0: 55, f1: 160, dur: 3.3, attack: 2.4, vol: 0.18, lp0: 300, lp1: 900, curve: 0.6, vibDepth: 0.06, vibRate: 7 },
  ],
  // ...and one enormous swallow
  gulp: [
    { wave: 'sine', f0: 320, f1: 70, dur: 0.35, vol: 0.9, curve: 1.6 },
    { wave: 'sine', f0: 140, f1: 40, at: 0.22, dur: 0.6, vol: 1, curve: 2 },
    { wave: 'noise', at: 0.2, dur: 0.4, vol: 0.4, lp0: 700, lp1: 120, crackle: 0.6 },
  ],
  fanfare: notes('square', [523, 659, 784, 1047], 0.08, 0.09, 0.22),
  // mini-game won: a heavy metal riff. Palm-muted chugs, power-chord stabs, a held
  // E5 with a screaming lead bend over it, drums and a crash cymbal to finish
  victory: [
    // chug chug chug chug  G5  A5  chug chug  D5 ... E5!
    ...[0, 0.11, 0.22, 0.33].flatMap((t) => [...power(82.4, t, 0.1, true), ...kick(t, 0.7)]),
    ...power(98, 0.44, 0.2),
    ...snare(0.44),
    ...power(110, 0.66, 0.2),
    ...kick(0.66),
    ...[0.88, 0.99].flatMap((t) => [...power(82.4, t, 0.1, true), ...kick(t, 0.7)]),
    ...power(73.4, 1.1, 0.16),
    ...snare(1.1),
    ...power(82.4, 1.32, 1.9, false, 0.2),
    ...kick(1.32, 1),
    // crash
    { wave: 'noise', at: 1.32, dur: 1.6, vol: 0.32, lp0: 9000, lp1: 2500, curve: 1.6 },
    // lead: bend up into a high E and scream it with wide vibrato
    { wave: 'saw', f0: 587, f1: 659, at: 1.32, dur: 0.16, vol: 0.11, drive: 9, lp0: 3500, curve: 0.2 },
    { wave: 'saw', f0: 659, at: 1.48, dur: 1.7, vol: 0.11, drive: 9, lp0: 3500, curve: 1.1, vibDepth: 0.025, vibRate: 6.5 },
    { wave: 'saw', f0: 1318, at: 1.48, dur: 1.5, vol: 0.04, drive: 9, lp0: 4500, curve: 1.4, vibDepth: 0.025, vibRate: 6.5 },
  ],
  // lab barrel chugged: a bubbling, rising, wobbling mutation
  mutate: [
    { wave: 'saw', f0: 70, f1: 420, dur: 1.4, attack: 0.05, vol: 0.3, lp0: 400, lp1: 2400, curve: 0.8, vibDepth: 0.08, vibRate: 9, drive: 4 },
    { wave: 'square', f0: 140, f1: 840, dur: 1.4, vol: 0.12, lp0: 800, lp1: 3000, curve: 0.8, vibDepth: 0.1, vibRate: 13 },
    { wave: 'noise', dur: 1.2, vol: 0.3, lp0: 300, lp1: 1500, flutter: 18, curve: 1 },
    { wave: 'sine', f0: 120, f1: 35, at: 1.2, dur: 0.6, vol: 0.9, curve: 2 },
  ],
  select: [{ wave: 'square', f0: 620, dur: 0.05, vol: 0.2, lp0: 3000 }],
} satisfies Record<string, Recipe>;

export type SfxKey = keyof typeof RECIPES;
