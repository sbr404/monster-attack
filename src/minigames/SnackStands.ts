import type * as Phaser from 'phaser';
import { toneOf } from '../config/characters';
import { Assets } from '../assets/AssetLoader';
import { GRAB_HAND, STANDS } from '../assets/art/stomach';
import { Depth } from '../config/game';
import { StomachTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import { miniFace, type MiniGameHost } from './MiniGame';
import { makeSirenGlow, SIREN_GLOW } from '../assets/art/police';
import { Effects } from '../systems/particles/Effects';
import { ParticleSystem } from '../systems/particles/ParticleSystem';

const BASE = Depth.monster + 8;
const D = { back: BASE, glow: BASE + 0.02, smoke: BASE + 0.05, face: BASE + 0.1, front: BASE + 0.2, stain: BASE + 0.3, fans: BASE + 0.4, shadow: BASE + 0.5, hand: Depth.particles + 0.6, carried: Depth.particles + 0.7 }; // the hand above blood and bits
const STAIN_KEY = 'standsStain';
const TINIES = ['tiny0', 'tiny1', 'tiny2', 'tiny3', 'tiny4'];
/** The fingertips in the `fist_<skin>` frames (32x48): where the hand grabs. */
const TIP = { x: 16, y: 44 };

interface Blob {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface Fan {
  x: number;
  y: number;
  /** Offset from its patch, or (loose) the spot it's walking to. */
  ox: number;
  oy: number;
  blob: number;
  bob: Phaser.GameObjects.Bob;
  ph: number;
  panic: number;
}

type HandState = 'hover' | 'dip' | 'carry' | 'bite' | 'back';

/**
 * Stadium Snack's left half: the stands packed with fans in denser and looser patches, her face over the far rim and
 * her hand hovering over the crowd (steered with WASD). E grabs everyone under it: the hand carries the handful up to
 * her mouth, she bites (blood and bits rain on the stands) and `swallow(n)` gets them `T.swallowDelay` s later.
 */
export class SnackStands {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private fans: Fan[] = [];
  private blobs: Blob[] = [];
  private blitter: Phaser.GameObjects.Blitter;
  private hand: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private face: Phaser.GameObjects.Image | null = null;
  private chewer: Phaser.GameObjects.Image | null = null;
  private carried: Phaser.GameObjects.Image[] = [];
  private stainTex: Phaser.Textures.CanvasTexture;
  private stainDirty = false;
  private handKey: string;
  /** The drawn grab hand's first frame for her skin (`GRAB_HAND`), -1 without it. */
  private grab: number;
  /** The hand's grip point (origin y, frame px); the open hand sits `openLift` px higher. */
  private gripY = 0;
  /** The hand's target on the crowd (its shadow), view px. */
  private tx = 0;
  private ty = 0;
  private mouth = { x: 0, y: 0 };
  private state: HandState = 'hover';
  private t = 0;
  private cool = 0;
  private held = 0;
  private time = 0;
  /** The front frame's (rim, seats, stains) top in the world: `T.standsLift` above the panel's. */
  private fy: number;
  private glows: Phaser.GameObjects.Image[] = [];
  private smoke: ParticleSystem;
  private smokeFx: Effects;
  private puffT = T.smoke.map(() => Math.random() * 0.1);
  /** Fans grabbed so far. */
  grabbed = 0;

  /** The crowd's area, x relative to the panel, y in the world. */
  private area: { x0: number; y0: number; x1: number; y1: number };

  /** `x0`, `y0`: the panel's top-left in the world. */
  constructor(
    private h: MiniGameHost,
    private x0: number,
    private y0: number,
    private swallow: (n: number) => void,
  ) {
    const S0 = STANDS.area;
    this.fy = y0 - T.standsLift;
    this.area = { x0: S0.x0, x1: S0.x1, y0: S0.y0 + this.fy, y1: S0.y1 + this.fy };
    const { scene, monster } = h;
    const def = monster.def;
    const A = this.area;
    this.add(scene.add.image(x0, y0, 'stands', Assets.frame('stands', 'back')).setOrigin(0).setDepth(D.back));
    // the floodlights' glow and the smoke rising behind her
    this.glows = T.lights.at.map(([lx, ly]) => {
      const g = this.add(scene.add.image(x0 + lx, y0 + ly, makeSirenGlow(scene)).setScale(T.lights.scale / SIREN_GLOW.res).setTint(P.yellow).setBlendMode('ADD').setAlpha(T.lights.alpha).setDepth(D.glow));
      // kept inside the panel: cut off where it would spill over the edges
      const k = g.scaleX;
      const left = Math.max(0, g.width / 2 - lx / k);
      const right = Math.min(g.width, g.width / 2 + (STANDS.w - lx) / k);
      return g.setCrop(left, 0, right - left, g.height);
    });
    this.smoke = new ParticleSystem(scene, 300, D.smoke);
    this.smokeFx = new Effects(scene, this.smoke, this.smoke);
    for (let k = 0; k < 120; k++) this.puff(1 / 30); // already up when the round starts
    // her face over the far rim, mouth just above it
    const face0 = miniFace(scene, def);
    const faceKey = face0.key;
    const mouthY = y0 + STANDS.rim - 18;
    if (scene.textures.exists(faceKey)) {
      const tex = scene.textures.get(faceKey).getSourceImage() as HTMLImageElement;
      const m = face0.mouth ?? { x: Math.round(tex.width / 2), y: Math.round(tex.height * 0.75) };
      const fx = Math.round(x0 + STANDS.w / 2 - tex.width);
      const fy = mouthY - m.y * 2;
      this.face = this.add(scene.add.image(fx, fy, faceKey).setOrigin(0).setScale(2).setDepth(D.face));
      this.mouth = { x: fx + m.x * 2, y: mouthY };
    } else this.mouth = { x: x0 + STANDS.w / 2, y: mouthY };
    this.add(scene.add.image(x0, this.fy, 'stands', Assets.frame('stands', 'front')).setOrigin(0).setDepth(D.front));
    this.stainTex = (scene.textures.exists(STAIN_KEY) ? scene.textures.get(STAIN_KEY) : scene.textures.createCanvas(STAIN_KEY, STANDS.w, STANDS.h)) as Phaser.Textures.CanvasTexture;
    this.stainTex.getContext().clearRect(0, 0, STANDS.w, STANDS.h);
    this.stainTex.refresh();
    this.add(scene.add.image(x0, this.fy, STAIN_KEY).setOrigin(0).setDepth(D.stain));

    // the crowd: patches of fans, the rest loose
    for (let i = 0; i < T.blobs; i++) {
      const r = T.blobR[0] + Math.random() * (T.blobR[1] - T.blobR[0]);
      this.blobs.push({ x: A.x0 + r + Math.random() * (A.x1 - A.x0 - 2 * r), y: A.y0 + r * 0.6 + Math.random() * (A.y1 - A.y0 - 1.2 * r), vx: 0, vy: 0, r });
    }
    this.blitter = this.add(scene.add.blitter(x0, y0, 'particles').setDepth(D.fans));
    const weight = this.blobs.reduce((s, b) => s + b.r * b.r, 0);
    for (let i = 0; i < T.fans; i++) {
      let blob = -1;
      if (Math.random() < T.clustered) {
        let k = Math.random() * weight;
        blob = this.blobs.findIndex((b) => (k -= b.r * b.r) < 0);
        if (blob < 0) blob = this.blobs.length - 1;
      }
      const f: Fan = { x: 0, y: 0, ox: 0, oy: 0, blob, bob: this.blitter.create(0, 0, Assets.frame('particles', TINIES[(Math.random() * TINIES.length) | 0])), ph: Math.random(), panic: 0 };
      this.place(f);
      if (blob >= 0) {
        f.x = this.blobs[blob].x + f.ox;
        f.y = this.blobs[blob].y + f.oy;
      } else {
        f.x = f.ox;
        f.y = f.oy;
      }
      this.fans.push(f);
    }

    // her hand, hovering over its shadow
    this.handKey = `fist_${def.skin}`;
    this.tx = x0 + STANDS.w / 2;
    this.ty = (A.y0 + A.y1) / 2;
    this.shadow = this.add(scene.add.image(0, 0, this.handKey, Assets.frame(this.handKey, 'shadow')).setOrigin(0.5, 45 / 48).setDepth(D.shadow).setAlpha(0.5));
    // the drawn grab hand (open / fist, by skin), else the procedural fist
    this.grab = scene.textures.exists(GRAB_HAND.key) ? toneOf(def) * 2 : -1;
    this.hand = this.add(
      this.grab >= 0
        ? scene.add.image(0, 0, GRAB_HAND.key, this.grab).setOrigin(GRAB_HAND.grip.x, GRAB_HAND.grip.y).setDepth(D.hand)
        : scene.add.image(0, 0, this.handKey, Assets.frame(this.handKey, 'open')).setOrigin(TIP.x / 32, TIP.y / 48).setDepth(D.hand),
    );
    this.gripY = this.hand.displayOriginY;
    this.setHand(false);
  }

  /** Open hand or fist. */
  private setHand(fist: boolean) {
    if (this.grab >= 0) this.hand.setFrame(this.grab + (fist ? 1 : 0));
    else this.hand.setFrame(Assets.frame(this.handKey, fist ? 'fist' : 'open'));
    // the open hand hovers a little higher than the fist grabs
    this.hand.setDisplayOrigin(this.hand.displayOriginX, this.gripY + (fist ? 0 : T.openLift));
  }

  private add<O extends Phaser.GameObjects.GameObject>(o: O): O {
    this.objs.push(o);
    return o;
  }

  get left(): number {
    return this.fans.length;
  }

  /** A fan's spot: somewhere in its patch, or (loose) anywhere in the stands. */
  private place(f: Fan) {
    const A = this.area;
    if (f.blob >= 0) {
      const b = this.blobs[f.blob];
      const a = Math.random() * Math.PI * 2;
      const d = b.r * Math.sqrt(Math.random());
      f.ox = Math.cos(a) * d;
      f.oy = Math.sin(a) * d * 0.6;
    } else {
      f.ox = this.x0 + A.x0 + Math.random() * (A.x1 - A.x0);
      f.oy = A.y0 + Math.random() * (A.y1 - A.y0);
    }
  }

  /** The smoke plumes: puffs on their timers, then the particles move. */
  private puff(dt: number) {
    T.smoke.forEach((p, i) => {
      if ((this.puffT[i] -= dt) > 0) return;
      this.puffT[i] += p.every;
      this.smokeFx.smokePuff(this.x0 + p.x, this.y0 + p.y, true, p.wind, p.rise);
    });
    this.smoke.update(dt);
  }

  update(dt: number, ax: number, ay: number, grab: boolean) {
    this.time += dt;
    this.puff(dt);
    for (const g of this.glows) g.setAlpha(T.lights.alpha * (1 - Math.random() * T.lights.flicker));
    this.cool -= dt;
    this.moveHand(dt, ax, ay, grab);
    this.moveCrowd(dt);
    if (this.stainDirty) {
      this.stainTex.refresh();
      this.stainDirty = false;
    }
  }

  // ------------------------------------------------------------------ the hand

  private moveHand(dt: number, ax: number, ay: number, grab: boolean) {
    const A = this.area;
    const x0 = this.x0;
    this.t += dt;
    if (this.state === 'hover') {
      this.tx = Math.max(x0 + A.x0, Math.min(x0 + A.x1, this.tx + ax * T.handSpeed * dt));
      this.ty = Math.max(A.y0, Math.min(A.y1, this.ty + ay * T.handSpeed * dt));
      if (grab && this.cool <= 0) this.go('dip');
    }
    const bob = Math.round(Math.sin(this.time * 3) * 1.5);
    const hoverY = this.ty - T.hover + bob;
    switch (this.state) {
      case 'hover':
        this.hand.setPosition(Math.round(this.tx), Math.round(hoverY));
        break;
      case 'dip': {
        const k = Math.min(1, this.t / T.dipTime);
        this.hand.setPosition(Math.round(this.tx), Math.round(hoverY + (this.ty - hoverY) * k));
        if (k >= 1) this.close();
        break;
      }
      case 'carry': {
        const k = Math.min(1, this.t / T.carryTime);
        const e = k * k * (3 - 2 * k);
        // up and over to her mouth, fist held just below it
        const x = this.tx + (this.mouth.x - this.tx) * e;
        const y = this.ty + (this.mouth.y + 12 - this.ty) * e - Math.sin(k * Math.PI) * 14;
        this.hand.setPosition(Math.round(x), Math.round(y));
        this.wriggle();
        if (k >= 1) this.bite();
        break;
      }
      case 'bite':
        this.hand.setPosition(Math.round(this.mouth.x), Math.round(this.mouth.y + 12));
        if (this.t >= 0.15) this.go('back');
        break;
      case 'back': {
        const k = Math.min(1, this.t / T.backTime);
        const e = k * k * (3 - 2 * k);
        this.hand.setPosition(Math.round(this.mouth.x + (this.tx - this.mouth.x) * e), Math.round(this.mouth.y + 12 + (hoverY - this.mouth.y - 12) * e));
        if (k >= 1) {
          this.go('hover');
          this.cool = T.grabCool;
        }
        break;
      }
    }
    this.shadow.setVisible(this.state === 'hover' || this.state === 'dip').setPosition(Math.round(this.tx), Math.round(this.ty));
  }

  private go(s: HandState) {
    this.state = s;
    this.t = 0;
  }

  /** The fingers close: everyone under them (nearest first, at most `T.grabMax`) is in her fist. */
  private close() {
    const { scene, popups, sfx } = this.h;
    const ry = T.grabR * 0.6;
    const under = this.fans
      .map((f) => ({ f, d: ((f.x - this.tx) / T.grabR) ** 2 + ((f.y - this.ty) / ry) ** 2 }))
      .filter((o) => o.d <= 1)
      .sort((a, b) => a.d - b.d)
      .slice(0, T.grabMax);
    if (!under.length) {
      popups.text('MISS', this.tx, this.ty - 26, P.white, 1, 8);
      sfx.play('woosh', { vol: 0.4 });
      this.go('back');
      this.t = T.backTime * 0.5;
      return;
    }
    const gone = new Set(under.map((o) => o.f));
    for (const f of gone) f.bob.destroy();
    this.fans = this.fans.filter((f) => !gone.has(f));
    this.held = gone.size;
    this.grabbed += this.held;
    this.setHand(true);
    sfx.play('squish', { vol: 0.6 });
    popups.text(`${this.held}`, this.tx, this.ty - 30, P.yellow, 1, 8);
    // a few of them dangle from her fist on the way up
    for (let i = 0; i < Math.min(6, this.held); i++) {
      this.carried.push(this.add(scene.add.image(0, 0, 'particles', Assets.frame('particles', TINIES[i % TINIES.length])).setDepth(D.carried)));
    }
    this.h.fx.blood(this.tx, this.ty, 6 + this.held, 60, 0, 0.6);
    this.go('carry');
  }

  private wriggle() {
    const k = Math.floor(this.time * 10);
    this.carried.forEach((c, i) => c.setPosition(this.hand.x - 9 + i * 4, this.hand.y - 4 + ((k + i) % 2)));
  }

  /** Chomp: the handful's gone, the stands get rained on, and the stomach gets them a moment later. */
  private bite() {
    const { fx, sfx, cam, scene } = this.h;
    const n = this.held;
    this.held = 0;
    for (const c of this.carried) c.destroy();
    this.carried = [];
    this.setHand(false);
    sfx.play('chomp', { vol: 0.9 });
    sfx.play('crunch', { vol: 0.6 });
    cam.shake(0.15);
    const { x, y } = this.mouth;
    fx.blood(x, y, 20 + n * 2, 110, 0, 0.5);
    fx.bloodJet(x, y + 4, 8 + n, 90, Math.PI, 0.9);
    if (n >= 10) fx.gibs(x, y, (Math.random() * 5) | 0, 0, 90);
    this.chew();
    scene.time.delayedCall(T.swallowDelay * 1000, () => this.swallow(n));
    this.go('bite');
  }

  /** Her chewing close-up (`mouth_<id>`, its mouth on hers) stands in for the face a few chomps; else the face bobs. */
  private chew() {
    const { scene, monster } = this.h;
    const def = monster.def;
    const key = `mouth_${def.id}`;
    let k = 0;
    if (def.mouth && scene.textures.exists(key)) {
      this.chewer ??= this.add(scene.add.image(0, 0, key, 1).setOrigin(0).setScale(2).setDepth(D.face));
      this.chewer.setPosition(Math.round(this.mouth.x - def.mouth.x * 2), Math.round(this.mouth.y - def.mouth.y * 2)).setFrame(1).setVisible(true);
      this.face?.setVisible(false);
    }
    const ev = scene.time.addEvent({
      delay: T.chewMs,
      repeat: T.chews * 2 - 1,
      callback: () => {
        k++;
        if (this.chewer?.visible) this.chewer.setFrame(k % 2 ? 0 : 1);
        else this.face?.setScale(2, k % 2 ? 2 : 2.06);
        if (ev.getRepeatCount() === 0) {
          this.chewer?.setVisible(false);
          this.face?.setVisible(true).setScale(2);
        }
      },
    });
  }

  // ------------------------------------------------------------------ the crowd

  private moveCrowd(dt: number) {
    const A = this.area;
    const x0 = this.x0;
    const hand = this.state === 'hover' || this.state === 'dip';
    for (const b of this.blobs) {
      b.vx += (Math.random() - 0.5) * T.blobDrift * 8 * dt;
      b.vy += (Math.random() - 0.5) * T.blobDrift * 8 * dt;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > T.blobDrift) {
        b.vx *= T.blobDrift / sp;
        b.vy *= T.blobDrift / sp;
      }
      let fx = 0;
      let fy = 0;
      const dx = b.x - this.tx;
      const dy = (b.y - this.ty) / 0.6;
      const d = Math.hypot(dx, dy);
      if (hand && d < T.fleeR + b.r) {
        fx = (dx / (d || 1)) * T.blobFlee;
        fy = (dy / (d || 1)) * T.blobFlee * 0.6;
      }
      b.x = Math.max(x0 + A.x0 + b.r * 0.5, Math.min(x0 + A.x1 - b.r * 0.5, b.x + (b.vx + fx) * dt));
      b.y = Math.max(A.y0 + b.r * 0.3, Math.min(A.y1 - b.r * 0.3, b.y + (b.vy + fy) * dt));
      if (b.x <= x0 + A.x0 + b.r * 0.5 || b.x >= x0 + A.x1 - b.r * 0.5) b.vx = -b.vx;
      if (b.y <= A.y0 + b.r * 0.3 || b.y >= A.y1 - b.r * 0.3) b.vy = -b.vy;
    }
    const hop = this.time * 3;
    for (const f of this.fans) {
      let gx: number;
      let gy: number;
      if (f.blob >= 0) {
        gx = this.blobs[f.blob].x + f.ox;
        gy = this.blobs[f.blob].y + f.oy;
      } else {
        gx = f.ox;
        gy = f.oy;
        if (Math.random() < T.rejoin * dt) {
          f.blob = this.nearestBlob(f.x, f.y);
          this.place(f);
        } else if (Math.abs(gx - f.x) + Math.abs(gy - f.y) < 1) this.place(f);
      }
      let vx = gx - f.x;
      let vy = gy - f.y;
      const l = Math.hypot(vx, vy);
      if (l > 0) {
        const s = Math.min(l / dt, T.fanSpeed) / l;
        vx *= s;
        vy *= s;
      }
      f.panic = Math.max(0, f.panic - dt);
      if (hand) {
        const dx = f.x - this.tx;
        const dy = (f.y - this.ty) / 0.6;
        const d = Math.hypot(dx, dy);
        if (d < T.fleeR) {
          const k = (1 - d / T.fleeR) * T.fanFlee;
          vx += (dx / (d || 1)) * k;
          vy += (dy / (d || 1)) * k * 0.6;
          f.panic = 0.4;
        }
      }
      f.x = Math.max(x0 + A.x0, Math.min(x0 + A.x1, f.x + vx * dt));
      f.y = Math.max(A.y0, Math.min(A.y1, f.y + vy * dt));
      // cheering (and, near the hand, panicking) fans hop
      const up = (hop * (f.panic > 0 ? 3 : 1) + f.ph) % 1 < 0.5 ? 0 : 1;
      f.bob.setPosition(Math.round(f.x - x0) - 4, Math.round(f.y - this.y0) - 6 - up);
    }
  }

  private nearestBlob(x: number, y: number): number {
    let best = -1;
    let bd = Infinity;
    this.blobs.forEach((b, i) => {
      const d = (b.x - x) ** 2 + (b.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  // ------------------------------------------------------------------ blood on the stands

  /** Where a drop falling at (x, y) lands on the stands (view px). */
  floorAt(y: number): number {
    const top = this.fy + STANDS.rim + 8;
    return Math.max(top, Math.min(this.area.y1 + 4, y + 16 + Math.random() * 70));
  }

  /** A drop lands: a pixel of blood stays on the seats. */
  stain(x: number, y: number, tint: number) {
    const ctx = this.stainTex.getContext();
    ctx.fillStyle = `#${tint.toString(16).padStart(6, '0')}`;
    ctx.fillRect(Math.round(x - this.x0), Math.round(y - this.fy), Math.random() < 0.3 ? 2 : 1, 1);
    this.stainDirty = true;
  }

  destroy() {
    for (const o of this.objs) o.destroy();
    this.smoke.blitter.destroy();
    this.objs = [];
    this.fans = [];
  }
}
