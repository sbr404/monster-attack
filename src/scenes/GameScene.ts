import * as Phaser from 'phaser';
import { News } from '../systems/News';
import { CivilianTuning, Depth, GAME_WIDTH, GROUND_Y, MonsterTuning, SubwayTuning, WORLD_WIDTH } from '../config/game';
import { getCharacter } from '../config/characters';
import { Monster } from '../entities/Monster';
import { CameraFx } from '../systems/CameraFx';
import { CrowdSystem } from '../systems/CrowdSystem';
import { DestructionSystem } from '../systems/destruction/DestructionSystem';
import { GameEvents } from '../systems/GameEvents';
import { HitStop } from '../systems/HitStop';
import { InputMap } from '../systems/Input';
import { Effects } from '../systems/particles/Effects';
import { ParticleSystem } from '../systems/particles/ParticleSystem';
import { Popups } from '../systems/Popups';
import { TrafficSystem } from '../systems/TrafficSystem';
import { Sfx } from '../systems/audio/Sfx';
import { ComboSystem } from '../systems/ComboSystem';
import { SubwayEntrance } from '../entities/SubwayEntrance';
import { MiniGameRunner } from '../minigames/MiniGame';

/** The street: one level, three buildings, a crowd and a very hungry monster. */
export class GameScene extends Phaser.Scene {
  private monster!: Monster;
  private crowd!: CrowdSystem;
  private traffic!: TrafficSystem;
  private destruction!: DestructionSystem;
  private fxLayer!: ParticleSystem;
  private decalLayer!: ParticleSystem;
  private camFx!: CameraFx;
  private hitStop!: HitStop;
  private frozen = false;
  private skylineFar!: Phaser.GameObjects.TileSprite;
  private skylineNear!: Phaser.GameObjects.TileSprite;
  private gameOver = false;
  private combo!: ComboSystem;
  private runner!: MiniGameRunner;
  private entrances: SubwayEntrance[] = [];

  constructor() {
    super({
      key: 'Game',
      physics: {
        default: 'arcade',
        arcade: { gravity: { x: 0, y: MonsterTuning.gravity } },
        matter: { gravity: { x: 0, y: 0.55 }, enableSleeping: true },
      },
    });
  }

  create() {
    this.gameOver = false;
    this.frozen = false;
    this.registry.set('score', 0);
    this.registry.set('kills', 0);
    this.registry.set('eaten', 0);
    this.registry.set('hp', MonsterTuning.maxHp);
    this.registry.set('cinematic', false);

    // --- backdrop (parallax layers are camera-fixed TileSprites scrolled by hand)
    this.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0).setDepth(Depth.sky);
    this.skylineFar = this.add.tileSprite(0, GROUND_Y - 110 + 4, GAME_WIDTH, 110, 'skylineFar').setOrigin(0).setScrollFactor(0).setDepth(Depth.skyline);
    this.skylineNear = this.add.tileSprite(0, GROUND_Y - 110 + 14, GAME_WIDTH, 110, 'skylineNear').setOrigin(0).setScrollFactor(0).setDepth(Depth.skyline);
    this.add.tileSprite(0, GROUND_Y, WORLD_WIDTH, 20, 'street').setOrigin(0).setDepth(Depth.buildings - 1);

    this.physics.world.setBounds(0, -400, WORLD_WIDTH, GROUND_Y + 400);

    // --- systems
    const events = new GameEvents();
    const input = new InputMap(this);
    this.hitStop = new HitStop();
    this.camFx = new CameraFx(this.cameras.main);
    this.decalLayer = new ParticleSystem(this, 2000, Depth.decals);
    this.fxLayer = new ParticleSystem(this, 5000, Depth.particles);
    const fx = new Effects(this, this.fxLayer, this.decalLayer);
    const popups = new Popups(this);
    const sfx = Sfx.of(this);
    sfx.listen(this.cameras.main);
    fx.sfx = sfx;
    popups.sfx = sfx;
    this.destruction = new DestructionSystem(this, fx, this.camFx, this.hitStop, popups, events);

    this.buildCity();
    // blood (and other sticky particles) splatter onto facades
    this.fxLayer.wallHit = (x, y, tint) => this.destruction.stainAt(x, y, tint);

    this.crowd = new CrowdSystem(this, fx, popups, this.camFx, this.hitStop, events, this.destruction);

    this.traffic = new TrafficSystem(this, fx, popups, this.camFx, this.hitStop, events, this.destruction, this.crowd);

    const character = getCharacter(this.registry.get('character'));
    this.monster = new Monster(this, 100, GROUND_Y - 10, character, {
      input,
      destruction: this.destruction,
      crowd: this.crowd,
      traffic: this.traffic,
      fx,
      cam: this.camFx,
      hitStop: this.hitStop,
      popups,
      events,
    });
    this.camFx.snapTo(this.monster.x);

    // combos & the commentator
    this.combo = new ComboSystem(this.registry, events, sfx, () => ({ x: this.monster.x, y: this.monster.body.y - 10 }));

    // subway entrances: commuters come and go; stomp one for Subway Rush
    this.entrances = SubwayTuning.entrances.map((x) => new SubwayEntrance(this, x));
    this.runner = new MiniGameRunner({
      scene: this,
      monster: this.monster,
      input,
      fx,
      sfx,
      popups,
      cam: this.camFx,
      hitStop: this.hitStop,
      events,
      crowd: this.crowd,
      traffic: this.traffic,
      destruction: this.destruction,
    });
    events.onT('stomp', (x, _y, r) => {
      if (this.runner.active) return;
      const e = this.entrances.find((k) => !k.spent && Math.abs(k.x - x) < k.reach + r);
      if (e) this.runner.start(e.play());
    });

    events.onT('kill', (n, eaten) => {
      this.registry.inc(eaten ? 'eaten' : 'kills', n);
      this.monster.addCharge(n);
    });
    events.onT('busted', () => News.breaking(this.registry, 'bus'));
    events.onT('busted', () => this.time.delayedCall(350, () => !this.monster.dead && this.monster.say('bus')));

    // Esc: back to the title screen
    this.input.keyboard?.on('keydown-ESC', () => {
      this.scene.stop('GameOver');
      this.scene.start('Title');
    });
    // G + 1..9: growth level (1 = normal size)
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (m && input.down('grow') && !this.monster.dead) this.monster.growLevel(Number(m[1]));
    });
    events.onT('score', (points, x, y) => {
      this.registry.inc('score', points);
      if (points >= 50) popups.score(points, x, y);
    });

    this.scene.launch('UI');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      events.removeAllListeners();
      this.scene.stop('UI');
    });
  }

  update(_time: number, delta: number) {
    const dt = Math.min(delta, 50) / 1000;
    this.setFrozen(this.hitStop.tick());
    this.camFx.update(dt, this.monster.x, this.monster.facing, this.monster.body.y);
    const sx = this.cameras.main.scrollX;
    this.skylineFar.tilePositionX = Math.round(sx * 0.15);
    this.skylineNear.tilePositionX = Math.round(sx * 0.35);
    // when the camera rises, the skyline sinks a little (parallax)
    const sy = Math.min(0, this.camFx.scrollY);
    this.skylineFar.y = GROUND_Y - 110 + 4 - Math.round(sy * 0.15);
    this.skylineNear.y = GROUND_Y - 110 + 14 - Math.round(sy * 0.3);
    if (this.frozen) return;

    this.monster.update(dt);
    this.runner.update(dt);
    this.combo.update(dt);
    this.updateEntrances(dt);
    this.crowd.update(dt, this.monster.x);
    this.traffic.update(dt, this.monster.x);
    this.destruction.update(this.time.now);
    this.decalLayer.update(dt);
    this.fxLayer.update(dt);
    this.chunkHits();

    this.registry.set('hp', Math.ceil(this.monster.hp));
    this.registry.set('super', this.monster.superCharge);
    this.registry.set('superMax', this.monster.def.superAttack.kills);
    this.registry.set('particles', this.fxLayer.alive + this.decalLayer.alive);

    if (this.monster.dead && !this.gameOver) {
      this.gameOver = true;
      this.time.delayedCall(1600, () => this.scene.launch('GameOver', { score: this.registry.get('score'), name: this.monster.def.name }));
    }
  }

  /** Lay out the street: a row of buildings of random size and style with gaps between. */
  private buildCity() {
    const rnd = new Phaser.Math.RandomDataGenerator(['grumblor-street']);
    const styles = ['brick', 'concrete', 'office'] as const;
    let x = 190;
    let seed = 1;
    while (true) {
      const style = styles[rnd.between(0, 2)];
      const cols = style === 'office' ? rnd.between(9, 13) : rnd.between(6, 11);
      const floors = style === 'office' ? rnd.between(6, 9) : rnd.between(4, 8);
      if (x + cols * 8 > WORLD_WIDTH - 120) break;
      this.destruction.addBuilding(x, cols, floors, style, seed++);
      x += cols * 8 + rnd.between(10, 36);
    }
  }

  /** Commuters drift up out of the subway now and then. */
  private updateEntrances(dt: number) {
    const camX = this.cameras.main.scrollX;
    const m = this.monster;
    const foot = m.stompReach();
    for (const e of this.entrances) {
      e.showPrompt(!this.runner.active && m.canStomp && Math.abs(e.x - foot.x) < e.reach + foot.r, this.time.now);
      if (e.spent || this.runner.active) continue;
      e.emerge -= dt;
      if (e.emerge > 0) continue;
      e.emerge = 3 + Math.random() * 5;
      if (e.x < camX - 40 || e.x > camX + GAME_WIDTH + 40 || this.crowd.all.length >= CivilianTuning.maxAlive) continue;
      const c = this.crowd.spawn(e.x + Phaser.Math.Between(-8, 8));
      c.dir = Math.random() < 0.5 ? -1 : 1;
    }
  }

  /** Fast-moving Matter chunks crush people and bonk the monster. */
  private chunkHits() {
    for (const { img } of this.destruction.chunks) {
      const body = img.body as MatterJS.BodyType;
      if (body.speed < 1.5) continue;
      for (const c of this.crowd.inRect(img.x - 7, img.y - 7, 14, 14, false)) this.crowd.squish(c);
      for (const v of this.traffic.inRect(img.x - 7, img.y - 7, 14, 14, ['drive'])) this.traffic.stomp(v, img.x - 7, img.x + 7);
      const mb = this.monster.body;
      if (body.velocity.y > 1.5 && img.x > mb.x && img.x < mb.right && img.y > mb.y && img.y < mb.bottom) {
        this.monster.takeDamage(6, img.x);
      }
    }
  }

  /** Hit-stop: freeze physics, tweens, timers and animations (camera shake keeps running). */
  private setFrozen(f: boolean) {
    if (f === this.frozen) return;
    this.frozen = f;
    if (f) {
      this.physics.pause();
      this.matter.pause();
      this.tweens.pauseAll();
      this.time.paused = true;
      this.anims.pauseAll();
    } else {
      this.physics.resume();
      this.matter.resume();
      this.tweens.resumeAll();
      this.time.paused = false;
      this.anims.resumeAll();
    }
  }
}
