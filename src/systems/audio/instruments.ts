/**
 * The music's instruments, built from Web Audio nodes inside an OfflineAudioContext (systems/audio/Music.ts renders
 * every track into buffers once). A pitched instrument plays one note (`note`); the drum kit plays one hit per
 * letter (`hit`: k kick, s snare, h hat, o open hat, c clap, x crash, t tom).
 */

export interface Kit {
  noise: AudioBuffer;
  /** Soft-clip curve for overdrive. */
  drive: Float32Array<ArrayBuffer>;
  /** Filters shared by every note of a part (cheaper than one per note), by output and name. */
  shared: Map<AudioNode, Map<string, AudioNode>>;
}

/** A node shared by every note sent to `out` (made once by `make`, which wires it into `out`). */
function shared(kit: Kit, out: AudioNode, key: string, make: () => AudioNode): AudioNode {
  let m = kit.shared.get(out);
  if (!m) kit.shared.set(out, (m = new Map()));
  let n = m.get(key);
  if (!n) m.set(key, (n = make()));
  return n;
}

/** A filter shared by a part's notes, feeding `out`. */
const sharedFilter = (c: BaseAudioContext, kit: Kit, out: AudioNode, type: BiquadFilterType, f: number, q = 0.7) =>
  shared(kit, out, `${type}${f}`, () => {
    const b = filter(c, type, f, q);
    b.connect(out);
    return b;
  });

export interface Instrument {
  /** Optional per-part chain (e.g. one overdrive for every guitar note); returns the node notes connect to. */
  setup?: (c: BaseAudioContext, kit: Kit, out: AudioNode) => AudioNode;
  note?: (c: BaseAudioContext, kit: Kit, out: AudioNode, f: number, t: number, dur: number) => void;
  hit?: (c: BaseAudioContext, kit: Kit, out: AudioNode, ch: string, t: number) => void;
}

export function makeKit(c: BaseAudioContext): Kit {
  const noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const drive = new Float32Array(1024);
  for (let i = 0; i < drive.length; i++) {
    const x = (i / (drive.length - 1)) * 2 - 1;
    drive[i] = Math.tanh(x * 4) / Math.tanh(4);
  }
  return { noise, drive, shared: new Map() };
}

/** Attack, decay to sustain, hold to the note's end, release. */
function env(g: AudioParam, t: number, dur: number, peak: number, a: number, d: number, sus: number, rel: number) {
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(peak, t + a);
  g.linearRampToValueAtTime(peak * sus, t + a + d);
  const end = Math.max(t + a + d, t + dur);
  g.setValueAtTime(peak * sus, end);
  g.linearRampToValueAtTime(0, end + rel);
  return end + rel;
}

function osc(c: BaseAudioContext, type: OscillatorType, f: number, t: number, end: number, detune = 0) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = detune;
  o.start(t);
  o.stop(end + 0.01);
  return o;
}

function noiseSrc(c: BaseAudioContext, kit: Kit, t: number, len: number) {
  const s = c.createBufferSource();
  s.buffer = kit.noise;
  s.start(t, Math.random() * 0.5);
  s.stop(t + len);
  return s;
}

function filter(c: BaseAudioContext, type: BiquadFilterType, f: number, q = 0.7) {
  const b = c.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

/** Vibrato that fades in after `delay` s (long notes). */
function vibrato(c: BaseAudioContext, target: AudioParam, f: number, t: number, end: number, depth: number, delay: number, rate = 5.5) {
  if (end - t < delay + 0.05) return;
  const lfo = osc(c, 'sine', rate, t, end);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t + delay);
  g.gain.linearRampToValueAtTime(f * depth, Math.min(end, t + delay + 0.3));
  lfo.connect(g).connect(target);
}

export const INSTRUMENTS = {
  /** Driving saw bass with a plucky filter. */
  bass: {
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      // a bright click on the attack (a short, quieter octave up), the body through one shared low-pass
      const end = env(g.gain, t, dur * 0.92, 0.5, 0.004, 0.08, 0.75, 0.04);
      osc(c, 'sawtooth', f, t, end).connect(g);
      const sub = c.createGain();
      sub.gain.value = 0.6;
      osc(c, 'square', f / 2, t, end).connect(sub).connect(g);
      g.connect(sharedFilter(c, _k, out, 'lowpass', 900, 3));
      if (dur < 0.12) return; // (fast runs: no click, much cheaper to render)
      const click = c.createGain();
      const cend = env(click.gain, t, 0.01, 0.18, 0.002, 0.05, 0, 0.01);
      osc(c, 'sawtooth', f * 2, t, cend).connect(click).connect(sharedFilter(c, _k, out, 'lowpass', 2600));
    },
  },
  /** Overdriven power-chord guitar (one drive for the whole part, so chords grind together). */
  guitar: {
    setup(c, kit, out) {
      const pre = c.createGain();
      pre.gain.value = 1.6;
      const sh = c.createWaveShaper();
      sh.curve = kit.drive;
      const lp = filter(c, 'lowpass', 2600, 0.9);
      const post = c.createGain();
      post.gain.value = 0.32;
      pre.connect(sh).connect(lp).connect(post).connect(out);
      return pre;
    },
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      const end = env(g.gain, t, dur * 0.95, 0.4, 0.003, 0.15, 0.7, 0.06);
      osc(c, 'sawtooth', f, t, end, -7).connect(g);
      osc(c, 'sawtooth', f, t, end, 7).connect(g);
      g.connect(out);
    },
  },
  /** The lead: square with delayed vibrato. */
  lead: {
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      const end = env(g.gain, t, dur * 0.95, 0.22, 0.008, 0.1, 0.7, 0.05);
      const o = osc(c, 'square', f, t, end);
      vibrato(c, o.frequency, f, t, end, 0.012, 0.18);
      o.connect(g).connect(sharedFilter(c, _k, out, 'lowpass', 3800));
    },
  },
  /** Surf lead: a twangy pulse with a fast pitch scoop and a wide vibrato. */
  surf: {
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      const end = env(g.gain, t, dur * 0.95, 0.2, 0.004, 0.2, 0.55, 0.08);
      const o = osc(c, 'square', f, t, end);
      o.frequency.setValueAtTime(f * 0.97, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.04);
      vibrato(c, o.frequency, f, t, end, 0.02, 0.12, 6.5);
      const o2 = osc(c, 'triangle', f * 2, t, end);
      const g2 = c.createGain();
      g2.gain.value = 0.5;
      o.connect(g);
      o2.connect(g2).connect(g);
      g.connect(sharedFilter(c, _k, out, 'lowpass', 3200, 2));
    },
  },
  /** A gritty lead: overdriven saw and square an octave apart, a quick scoop and a growl of vibrato (rock solos). */
  grit: {
    setup(c, kit, out) {
      const sh = c.createWaveShaper();
      sh.curve = kit.drive;
      const lp = filter(c, 'lowpass', 2900, 1.2);
      const post = c.createGain();
      post.gain.value = 0.55;
      sh.connect(lp).connect(post).connect(out);
      return sh;
    },
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      const end = env(g.gain, t, dur * 0.92, 0.9, 0.006, 0.12, 0.75, 0.05);
      const o = osc(c, 'sawtooth', f, t, end);
      o.frequency.setValueAtTime(f * 0.96, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.05);
      vibrato(c, o.frequency, f, t, end, 0.018, 0.2, 5);
      o.connect(g);
      const g2 = c.createGain();
      g2.gain.value = 0.4;
      osc(c, 'square', f * 2, t, end).connect(g2).connect(g);
      g.connect(out);
    },
  },
  /** A cheesy, menacing combo organ: square and saw drawbars, a fast tremolo, a little grit (level 2's hospital). */
  organ: {
    setup(c, kit, out) {
      const sh = c.createWaveShaper();
      sh.curve = kit.drive;
      const trem = c.createGain();
      trem.gain.value = 0.75;
      const lfo = c.createOscillator();
      lfo.frequency.value = 6.5;
      const depth = c.createGain();
      depth.gain.value = 0.25;
      lfo.connect(depth).connect(trem.gain);
      lfo.start();
      const lp = filter(c, 'lowpass', 3400);
      const post = c.createGain();
      post.gain.value = 0.5;
      sh.connect(trem).connect(lp).connect(post).connect(out);
      return sh;
    },
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      const end = env(g.gain, t, dur * 0.95, 0.6, 0.004, 0.05, 0.9, 0.04);
      osc(c, 'square', f, t, end).connect(g);
      const g2 = c.createGain();
      g2.gain.value = 0.5;
      osc(c, 'sawtooth', f * 2, t, end).connect(g2).connect(g);
      const g3 = c.createGain();
      g3.gain.value = 0.35;
      osc(c, 'sine', f / 2, t, end).connect(g3).connect(g);
      g.connect(out);
    },
  },
  /** Short square pluck (arpeggios). */
  pluck: {
    note(c, _k, out, f, t) {
      const g = c.createGain();
      const end = env(g.gain, t, 0.01, 0.16, 0.002, 0.11, 0, 0.02);
      osc(c, 'square', f, t, end).connect(g).connect(sharedFilter(c, _k, out, 'lowpass', 2800));
    },
  },
  /** Skanking chord stab (offbeat chops). */
  chop: {
    note(c, _k, out, f, t) {
      const g = c.createGain();
      const end = env(g.gain, t, 0.05, 0.12, 0.002, 0.06, 0.3, 0.03);
      osc(c, 'sawtooth', f, t, end).connect(g).connect(sharedFilter(c, _k, out, 'highpass', 500));
    },
  },
  /** A siren-like alarm line: each note swells up a fourth and back. */
  alarm: {
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      const end = env(g.gain, t, dur, 0.1, 0.05, 0.1, 0.8, 0.05);
      const o = osc(c, 'square', f, t, end);
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 1.335, t + dur / 2);
      o.frequency.linearRampToValueAtTime(f, t + dur);
      o.connect(g).connect(sharedFilter(c, _k, out, 'lowpass', 2400));
    },
  },
  /** Warm detuned pad (held chords in the jingles). */
  pad: {
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      const end = env(g.gain, t, dur, 0.12, 0.06, 0.2, 0.8, 0.4);
      osc(c, 'sawtooth', f, t, end, -9).connect(g);
      osc(c, 'sawtooth', f, t, end, 9).connect(g);
      g.connect(sharedFilter(c, _k, out, 'lowpass', 1600));
    },
  },
  /** Bell-ish chime: sine plus a quieter octave, long ring. */
  chime: {
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      const end = env(g.gain, t, 0.01, 0.25, 0.002, Math.max(0.3, dur), 0, 0.2);
      osc(c, 'sine', f, t, end).connect(g);
      const g2 = c.createGain();
      g2.gain.value = 0.35;
      osc(c, 'triangle', f * 2, t, end).connect(g2).connect(g);
      g.connect(out);
    },
  },
  /** A comic sad trombone: dark saw, scooped in, wobbling more the longer it's held. */
  trombone: {
    note(c, _k, out, f, t, dur) {
      const g = c.createGain();
      const end = env(g.gain, t, dur * 0.95, 0.3, 0.04, 0.1, 0.85, 0.15);
      const o = osc(c, 'sawtooth', f, t, end);
      o.frequency.setValueAtTime(f * 0.95, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.06);
      vibrato(c, o.frequency, f, t, end, 0.035, 0.25, 4.5);
      o.connect(g).connect(sharedFilter(c, _k, out, 'lowpass', 900, 1.5));
    },
  },
  drums: {
    hit(c, kit, out, ch, t) {
      const g = c.createGain();
      switch (ch) {
        case 'k': {
          const o = osc(c, 'sine', 150, t, t + 0.3);
          o.frequency.setValueAtTime(150, t);
          o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
          g.gain.setValueAtTime(0.9, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
          o.connect(g);
          break;
        }
        case 's': {
          noiseSrc(c, kit, t, 0.22).connect(g);
          g.gain.setValueAtTime(0.5, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
          g.connect(sharedFilter(c, kit, out, 'bandpass', 1900));
          const o = osc(c, 'triangle', 200, t, t + 0.1);
          o.frequency.exponentialRampToValueAtTime(140, t + 0.1);
          const og = c.createGain();
          og.gain.setValueAtTime(0.3, t);
          og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
          o.connect(og).connect(out);
          return;
        }
        case 'h':
        case 'o': {
          const len = ch === 'h' ? 0.05 : 0.28;
          noiseSrc(c, kit, t, len + 0.02).connect(g);
          g.gain.setValueAtTime(ch === 'h' ? 0.16 : 0.14, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + len);
          g.connect(sharedFilter(c, kit, out, 'highpass', 7500));
          return;
        }
        case 'c': {
          noiseSrc(c, kit, t, 0.2).connect(g);
          g.connect(sharedFilter(c, kit, out, 'bandpass', 1300, 1.2));
          for (let i = 0; i < 3; i++) {
            g.gain.setValueAtTime(0.5, t + i * 0.012);
            g.gain.exponentialRampToValueAtTime(0.05, t + i * 0.012 + 0.01);
          }
          g.gain.setValueAtTime(0.45, t + 0.036);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
          return;
        }
        case 'x': {
          noiseSrc(c, kit, t, 1.3).connect(g);
          g.gain.setValueAtTime(0.22, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
          g.connect(sharedFilter(c, kit, out, 'highpass', 4200));
          return;
        }
        case 'm': {
          // a metallic clank (level 3's factory): two inharmonic squares, ringing briefly
          const bp = sharedFilter(c, kit, out, 'bandpass', 1500, 2);
          for (const f of [523, 827]) osc(c, 'square', f, t, t + 0.16).connect(g);
          g.gain.setValueAtTime(0.18, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
          g.connect(bp);
          return;
        }
        case 't': {
          const o = osc(c, 'sine', 200, t, t + 0.3);
          o.frequency.exponentialRampToValueAtTime(90, t + 0.25);
          g.gain.setValueAtTime(0.6, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
          o.connect(g);
          break;
        }
        default:
          return;
      }
      g.connect(out);
    },
  },
} satisfies Record<string, Instrument>;

export type InstKey = keyof typeof INSTRUMENTS;
