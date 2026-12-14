import * as Phaser from 'phaser';
import { Depth, GAME_WIDTH, GROUND_Y, MonsterTuning, WORLD_WIDTH } from '../config/game';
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

/** The street: one level, three buildings, a crowd and a very hungry monster. */
export class GameScene extends Phaser.Scene {
  private monster!: Monster;
  private crowd!: CrowdSystem;
  private destruction!: DestructionSystem;
  private fxLayer!: ParticleSystem;
  private decalLayer!: ParticleSystem;
  private camFx!: CameraFx;
  private hitStop!: HitStop;
  private frozen = false;
  private skylineFar!: Phaser.GameObjects.TileSprite;
  private skylineNear!: Phaser.GameObjects.TileSprite;
  private gameOver = false;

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
    this.registry.set('hp', MonsterTuning.maxHp);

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
    this.destruction = new DestructionSystem(this, fx, this.camFx, this.hitStop, popups, events);

    this.destruction.addBuilding(220, 10, 6, 'brick', 1);
    this.destruction.addBuilding(470, 8, 8, 'concrete', 2);
    this.destruction.addBuilding(700, 12, 7, 'office', 3);
    this.destruction.addBuilding(1000, 9, 5, 'brick', 4);

    this.crowd = new CrowdSystem(this, fx, popups, this.camFx, this.hitStop, events, this.destruction);

    this.monster = new Monster(this, 100, GROUND_Y - 60, {
      input,
      destruction: this.destruction,
      crowd: this.crowd,
      fx,
      cam: this.camFx,
      hitStop: this.hitStop,
      popups,
      events,
    });
    this.camFx.snapTo(this.monster.x);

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
    this.camFx.update(dt, this.monster.x, this.monster.facing);
    const sx = this.cameras.main.scrollX;
    this.skylineFar.tilePositionX = Math.round(sx * 0.15);
    this.skylineNear.tilePositionX = Math.round(sx * 0.35);
    if (this.frozen) return;

    this.monster.update(dt);
    this.crowd.update(dt, this.monster.x);
    this.destruction.update(this.time.now);
    this.decalLayer.update(dt);
    this.fxLayer.update(dt);
    this.chunkHits();

    this.registry.set('hp', Math.ceil(this.monster.hp));
    this.registry.set('particles', this.fxLayer.alive + this.decalLayer.alive);

    if (this.monster.dead && !this.gameOver) {
      this.gameOver = true;
      this.time.delayedCall(1600, () => this.scene.launch('GameOver', { score: this.registry.get('score') }));
    }
  }

  /** Fast-moving Matter chunks crush people and bonk the monster. */
  private chunkHits() {
    for (const { img } of this.destruction.chunks) {
      const body = img.body as MatterJS.BodyType;
      if (body.speed < 1.5) continue;
      for (const c of this.crowd.inRect(img.x - 7, img.y - 7, 14, 14, false)) this.crowd.squish(c);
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
