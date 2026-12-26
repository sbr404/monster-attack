import * as Phaser from 'phaser';
import type { BackdropLayer } from '../config/backdrops';
import { Music } from '../systems/audio/Music';
import { levelMusic } from '../content/music';
import { StreetDamage } from '../systems/StreetDamage';
import { Palette } from '../config/palette';
import { News } from '../systems/News';
import { ArmyTuning, CameraTuning, ComicTuning, CenterpieceTuning, CivilianTuning, Depth, DriveInTuning, GAME_HEIGHT, GAME_WIDTH, GROUND_Y, LabTuning, LevelTuning, MonsterTuning, RES, StadiumTuning, SwatTuning, TutorialTuning, World, MusicTuning } from '../config/game';
import { getLevel, type LevelDef } from '../config/levels';
import { CUTSCENES } from '../content/cutscenes';
import { Cutscene } from '../systems/Cutscene';
import { LevelStats } from '../systems/LevelStats';
import { Tutorial } from '../systems/Tutorial';
import { Reactions } from '../systems/Reactions';
import { Progress } from '../systems/Progress';
import type { BuildingStyle } from '../assets/art/tiles';
import { ApartmentTuning, ElTrainTuning, GarageTuning, LunchTuning, SkyBarTuning } from '../config/minigames';
import { cutLines, getCharacter } from '../config/characters';
import { Monster, quirkDebug } from '../entities/Monster';
import { CameraFx } from '../systems/CameraFx';
import { CrowdSystem } from '../systems/CrowdSystem';
import { DestructionSystem } from '../systems/destruction/DestructionSystem';
import { GameEvents } from '../systems/GameEvents';
import { HitStop } from '../systems/HitStop';
import { LevelEnd } from '../systems/LevelEnd';
import { DriveIn } from '../systems/DriveIn';
import { InputMap } from '../systems/Input';
import { Effects } from '../systems/particles/Effects';
import { ParticleSystem } from '../systems/particles/ParticleSystem';
import { Popups } from '../systems/Popups';
import { TrafficSystem } from '../systems/TrafficSystem';
import { Sfx } from '../systems/audio/Sfx';
import { ComboSystem } from '../systems/ComboSystem';
import { SubwayEntrance } from '../entities/SubwayEntrance';
import { GooFlood } from '../systems/GooFlood';
import { Stampede } from '../systems/Stampede';
import { PoliceSystem } from '../systems/PoliceSystem';
import { ArmySystem, lineSpan } from '../systems/ArmySystem';
import { Projectiles } from '../systems/Projectiles';
import { DevHud } from '../systems/DevHud';
import { PropSystem } from '../systems/PropSystem';
import { MiniGameRunner, type Interactable } from '../minigames/MiniGame';
import { RooftopBar } from '../entities/RooftopBar';
import { Garage } from '../entities/Garage';
import { ElStation } from '../entities/ElStation';
import { Flat } from '../entities/Flat';
import { SnackSpot } from '../entities/SnackSpot';
import { ComicSpot } from '../entities/ComicSpot';
import { comicPage, showComic } from '../systems/Comics';
import { ComicCues } from '../systems/ComicCues';
import { randomScream } from '../systems/Popups';
import { StadiumSnack } from '../minigames/StadiumSnack';
import { OfficeTower } from '../entities/OfficeTower';
import { Barrel, type BarrelDeps } from '../entities/Barrel';
import { ScienceLab } from '../entities/ScienceLab';
import type { Building } from '../entities/Building';
import { wipe } from './WipeScene';


/** One level of the campaign (`config/levels.ts`): a street, a crowd and a very hungry monster. Intro cutscene, play, outro cutscene, results. */
export class GameScene extends Phaser.Scene {
  private monster!: Monster;
  private crowd!: CrowdSystem;
  private traffic!: TrafficSystem;
  props!: PropSystem;
  private floods: GooFlood[] = [];
  /** Level 4's finale: the fans pouring out of the stadium. */
  stampede: Stampede | null = null;
  /** Level 1's drive-in cinema: the screen she walks through and the lot behind it. */
  driveIn: DriveIn | null = null;
  /** Level 4: Stadium Snack lost (the level is won all the same, as a FUMBLE!). */
  private fumble = false;
  police!: PoliceSystem;
  army!: ArmySystem;
  /** The street's end: the blocker, the drop-in once the goal is met, the walk to the set piece. */
  end: LevelEnd | null = null;
  /** A `finale` level's centerpiece is through (the stampede's over, or the flood's had its moment). */
  private finaleDone = false;
  /** Level 4: Stadium Snack as the finale (started a third of the way into the stampede). */
  private snack: StadiumSnack | null = null;
  /** Level 4: the lead-in to Stadium Snack has started. */
  private snackLeadIn = false;
  private barrelDeps!: BarrelDeps;
  /** Level 2: the hospital's isotope vault once it's down (the flask comes from here), and whether she drank it. */
  private vaultAt: { x: number; y: number } | null = null;
  private isotopesIn = false;
  private flaskIn = 0;
  projectiles!: Projectiles;
  private dev!: DevHud;
  private destruction!: DestructionSystem;
  private fxLayer!: ParticleSystem;
  private decalLayer!: ParticleSystem;
  private camFx!: CameraFx;
  private hitStop!: HitStop;
  private frozen = false;
  private sky!: Phaser.GameObjects.Image;
  /** The backdrop's scrolling layers (clouds, far, near) with their settings (`config/backdrops.ts`). */
  private layers: { sprite: Phaser.GameObjects.TileSprite; def: BackdropLayer; h: number }[] = [];
  private gameOver = false;
  private won = false;
  /** Sandbox run (no dying, nothing saved). */
  private sandbox = false;
  private level = 1;
  private def!: LevelDef;
  private stats!: LevelStats;
  private tutorial: Tutorial | null = null;
  private reactions!: Reactions;
  /** The intro / outro playing (the giant is locked meanwhile). */
  private cutscene: Cutscene | null = null;
  private input2!: InputMap;
  private sfx!: Sfx;
  /** Storeys standing when the city was built (win = most of them gone). */
  private storeys = 1;
  private combo!: ComboSystem;
  private runner!: MiniGameRunner;
  private entrances: SubwayEntrance[] = [];
  private bars: RooftopBar[] = [];
  private towers: OfficeTower[] = [];
  private garages: Garage[] = [];
  private flats: Flat[] = [];
  /** Buildings picked for Apartment Squish (while planning, then built). */
  private flatPlans = new Set<object>();
  private flatBuildings: Building[] = [];
  /** Radioactive barrels on the street (the giant picks them up from here). */
  readonly barrels: Barrel[] = [];
  lab: ScienceLab | null = null;
  private labBuilding: Building | null = null;
  /** Everything a stomp (F) can start a mini-game from. */
  private interactables: Interactable[] = [];
  private fx!: Effects;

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

  create(data?: { level?: number; sandbox?: boolean }) {
    this.gameOver = false;
    this.frozen = false;
    this.won = false;
    this.finaleDone = false;
    this.fumble = false;
    this.snack = null;
    this.snackLeadIn = false;
    this.vaultAt = null;
    this.isotopesIn = false;
    this.floods = [];
    this.def = getLevel(data?.level ?? 1);
    this.level = this.def.id;
    // the level's rampage track, from its calm layer
    const music = Music.of(this);
    music.setLevel(0);
    music.setDuck(1);
    music.setRate(1);
    music.play(levelMusic(this.level));
    // the lab's barrel: render the Mega track ahead
    if (this.def.lab) music.prepare('mega');
    this.cutscene = null;
    World.width = this.def.width;
    World.crowd = this.def.crowd;
    World.traffic = this.def.traffic;
    World.quietUntil = this.def.layout?.quietUntil ?? 0;
    World.trafficFrom = this.def.layout?.trafficFrom ?? 0;
    World.trafficDir = this.def.layout?.trafficDir ?? 0;
    World.end = this.def.drivein ? this.def.drivein.sign : (this.def.blocker?.x ?? World.width);
    World.spawnEnd = this.def.drivein ? this.def.drivein.screen : Infinity;
    this.registry.set('level', this.level);
    // sandbox (map toggle, won levels only): no dying, no losing mini-games, results not saved
    this.sandbox = !!data?.sandbox && !this.def.test;
    this.registry.set('sandbox', this.sandbox);
    this.registry.set('levelName', this.def.name);
    this.registry.set('fansLeft', null);
    this.registry.set('carsLeft', null);
    this.stampede = null;
    // every level starts from zero (its results are kept in the save)
    this.registry.set('score', 0);
    this.registry.set('kills', 0);
    this.registry.set('eaten', 0);
    this.registry.set('cityDestroyed', 0);
    this.registry.set('hp', getCharacter(this.registry.get('character')).tuning.maxHp);
    this.registry.set('cinematic', false);
    this.registry.set('portrait', null);

    // --- backdrop (parallax layers are camera-fixed TileSprites scrolled by hand)
    // (each layer draws the level's own PNG if it loaded, else its base layer)
    const tex = (l: BackdropLayer) => (this.textures.exists(l.tex) ? l.tex : l.fallback);
    const bd = this.def.backdrop;
    this.sky = this.add.image(0, 0, tex(bd.sky)).setScrollFactor(0).setDepth(Depth.sky);
    this.layers = (['clouds', 'far', 'near'] as const).map((name) => {
      const key = tex(bd[name]);
      const h = this.textures.get(key).getSourceImage().height;
      const sprite = this.add.tileSprite(0, 0, GAME_WIDTH, h, key).setOrigin(0).setScrollFactor(0).setDepth(Depth.skyline);
      return { sprite, def: bd[name], h };
    });
    // (taller than the 20 px street: zoomed out, the camera drops and the band below it sits behind the ticker)
    // (the street runs `CameraTuning.apron` px past both ends, for a zoomed-out view at the edges)
    const apron = CameraTuning.apron;
    this.add.tileSprite(-apron, GROUND_Y, World.width + apron * 2, 20 + CameraTuning.tickerH * 3, 'street').setOrigin(0).setDepth(Depth.buildings - 1);
    // grass and gravel stretches over it
    for (const g of this.def.ground ?? []) {
      this.add.tileSprite(g.from, GROUND_Y, g.to - g.from, 20 + CameraTuning.tickerH * 3, g.kind).setOrigin(0).setDepth(Depth.buildings - 0.9);
    }

    this.physics.world.setBounds(0, -400, World.width, GROUND_Y + 400);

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
    this.fxLayer.roofAt = (x) => this.destruction.roofAt(x);

    this.crowd = new CrowdSystem(this, fx, popups, this.camFx, this.hitStop, events, this.destruction);

    this.traffic = new TrafficSystem(this, fx, popups, this.camFx, this.hitStop, events, this.destruction, this.crowd);
    this.props = new PropSystem(this, fx, popups, this.camFx, events, this.crowd, this.traffic, this.destruction, this.def);
    // riot vans take more stomps the weaker she is
    const power = getCharacter(this.registry.get('character')).stats.power - 1;
    this.traffic.vanStomps = SwatTuning.vanStomps[power];
    this.traffic.tankStomps = ArmyTuning.tankStomps[power];

    // the street takes a beating: craters under stomps, cracks where things come down
    const street = new StreetDamage(this);
    events.onT('stomp', (x, y, r) => {
      if (y > GROUND_Y - 6) street.crater(x, r / 22);
    });
    events.onT('leveled', (x) => {
      street.mark('crack1', x);
      Music.of(this).dip();
    });
    events.onT('wrecked', (x) => street.mark('crack0', x));

    const character = getCharacter(this.registry.get('character'));
    this.monster = new Monster(this, 100, GROUND_Y - 10, character, {
      street,
      barrels: this.barrels,
      input,
      destruction: this.destruction,
      crowd: this.crowd,
      traffic: this.traffic,
      props: this.props,
      fx,
      cam: this.camFx,
      hitStop: this.hitStop,
      popups,
      events,
    });
    this.monster.sandbox = this.sandbox;
    this.camFx.snapTo(this.monster.x);

    // combos & the commentator
    this.combo = new ComboSystem(this.registry, events, sfx, () => ({ x: this.monster.x, y: this.monster.body.y - 10 }));

    // subway entrances: commuters come and go; stomp one for Subway Rush
    this.entrances = this.def.subway.map((x) => new SubwayEntrance(this, x));
    this.barrelDeps = { fx, destruction: this.destruction, crowd: this.crowd, popups, events };
    if (this.labBuilding) this.lab = new ScienceLab(this, this.labBuilding, this.barrelDeps, this.barrels);
    this.bars = this.placeBars();
    this.towers = this.placeTowers();
    this.garages = this.destruction.buildings.filter((b) => b.style === 'garage').map((b) => new Garage(this, b));
    this.flats = this.flatBuildings.map((b) => new Flat(this, b));
    const stations = this.def.eltrain.map((x) => new ElStation(this, x));
    // mini-game buildings stand up to supers (until they've been played)
    for (const m of [...this.bars, ...this.towers, ...this.garages, ...this.flats]) m.building.minigame = m;
    const snacks = (this.def.snack ?? []).map((x) => new SnackSpot(this, x));
    this.interactables = [...this.entrances, ...this.bars, ...this.towers, ...this.garages, ...this.flats, ...stations, ...snacks];
    this.fx = fx;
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
    const comics = (this.def.comic ?? []).map((d, i) => new ComicSpot(this, d.x, d.page, i % 2 === 1));
    this.registry.set('comic', null); // (so the first page is a change UIScene hears)
    const cues = new ComicCues({
      registry: this.registry,
      textures: this.textures,
      events,
      def: this.monster.def,
      now: () => this.time.now / 1000,
      quiet: () => this.won || !!this.runner.active || !!this.registry.get('cinematic') || this.monster.giga > 0,
      style: () => this.destruction.buildingAt(this.monster.x)?.style ?? this.destruction.buildings.find((b) => !b.leveled)?.style,
      scream: randomScream,
    });
    this.events.once('shutdown', () => cues.destroy());
    events.onT('stomp', (x, _y, r) => {
      if (this.runner.active) return;
      // (the nearest marker in reach)
      const spot = comics.filter((k) => Math.abs(k.x - x) < k.reach + r).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      if (spot) {
        showComic(this.registry, comicPage(this.monster.def, this.textures, spot.next(), randomScream, this.destruction.buildingAt(this.monster.x)?.style ?? this.destruction.buildings.find((b) => !b.leveled)?.style));
        this.hitStop.trigger(ComicTuning.hitStop);
        return;
      }
      const e = this.interactables.find((k) => !k.spent && Math.abs(k.x - x) < k.reach + r && (k.canTrigger?.(this.monster) ?? true));
      if (e) {
        this.runner.start(e.play());
        events.emitT('act', 'mini');
      }
    });

    this.police = new PoliceSystem(this.registry, this.cameras.main, this.def.forces, this.crowd, this.traffic, this.monster, fx, popups, events, () => this.cityDestroyed());
    this.projectiles = new Projectiles(this, fx, popups, this.camFx, events, this.monster, this.crowd, this.traffic, this.props, this.destruction, street);
    this.army = new ArmySystem(this.registry, this.cameras.main, this.def.forces, this.def.armyLines ?? [], this.crowd, this.traffic, this.props, this.monster, fx, popups, this.projectiles, events);
    this.end = this.def.blocker ? new LevelEnd(this, this.def, this.monster, this.camFx, this.hitStop, fx, popups) : null;
    this.driveIn = this.def.drivein ? new DriveIn(this, this.def, this.monster, this.traffic, this.crowd, fx, popups, this.camFx, this.hitStop) : null;
    this.dev = new DevHud({
      scene: this,
      def: this.def,
      monster: this.monster,
      destruction: this.destruction,
      crowd: this.crowd,
      traffic: this.traffic,
      police: this.police,
      army: this.army,
      projectiles: this.projectiles,
      props: this.props,
      combo: this.combo,
      street,
      fxLayer: this.fxLayer,
      decalLayer: this.decalLayer,
      interactables: () => this.interactables,
      storeys: () => this.storeys,
    });

    events.onT('kill', (n, eaten) => {
      this.registry.inc(eaten ? 'eaten' : 'kills', n);
      this.monster.addCharge(n);
    });
    events.onT('busted', () => News.breaking(this.registry, 'bus'));
    events.onT('act', (k) => k === 'super' && Music.of(this).dip());
    events.onT('hospital', (x) => {
      // the patients run for it (gowns flapping), the isotope flask tumbles out of the vault
      this.vaultAt = this.props.vault({ x });
      for (let i = 0; i < CenterpieceTuning.patients; i++) {
        const c = this.crowd.spawn(x - 60 + Math.random() * 120);
        c.panic(this.monster.x, 6 + Math.random() * 4);
      }
      this.tossFlask();
      News.breaking(this.registry, 'hospital');
      this.time.delayedCall(600, () => !this.monster.dead && this.monster.say('laugh'));
    });
    events.onT('isotopes', () => {
      this.isotopesIn = true;
      News.breaking(this.registry, 'isotope');
      const pool = cutLines(this.monster.def, 'isotope');
      if (pool.length) this.time.delayedCall(900, () => !this.monster.dead && this.monster.sayText(pool[(Math.random() * pool.length) | 0]));
      if (this.def.finale) this.time.delayedCall(CenterpieceTuning.isotopeWin * 1000, () => (this.finaleDone = true));
    });
    events.onT('stampede', (x) => {
      this.stampede = new Stampede(this.registry, x, this.crowd, fx, popups, events);
      News.breaking(this.registry, 'stadium');
      popups.comment('STAMPEDE!', x, GROUND_Y - 130);
      this.time.delayedCall(600, () => !this.monster.dead && this.monster.say('laugh'));
    });
    events.onT('flood', (x) => {
      if (this.def.finale) this.time.delayedCall(CenterpieceTuning.floodWin * 1000, () => (this.finaleDone = true));
      this.floods.push(new GooFlood(this, x, fx, popups, events, this.crowd, this.monster, this.destruction.buildings.map((b) => b.doorX)));
      News.breaking(this.registry, 'chemplant');
      popups.comment('TOXIC!', x, GROUND_Y - 120);
      this.time.delayedCall(600, () => !this.monster.dead && this.monster.say('laugh'));
    });
    events.onT('busted', () => this.time.delayedCall(350, () => !this.monster.dead && this.monster.say('bus')));

    // Esc: back to the campaign map
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.won) return; // the results screen has it
      wipe(this, () => {
        this.scene.stop('GameOver');
        this.scene.start(this.def.test ? 'Title' : 'Map');
      });
    });
    // G + 1..9, 0: growth level (1 = normal size, 0 = level 10 = twice the size)
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
      if (m && input.down('grow') && !this.monster.dead) this.monster.growLevel(Number(m[1]) || 10);
    });
    // Dev cheats (numpad, or comma + number row): 1 god mode, 2 kill everything on screen and blow up its buildings, 3 win the mini-game, 4 fill the super,
    // 5 mega mutation, 6 force a quirk, 7 win the level, 8 wanted level up (past 4: back to 0, held)
    let comma = false;
    this.input.keyboard?.on('keyup-COMMA', () => (comma = false));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.code === 'Comma') comma = true;
      const m = this.monster;
      if (m.dead || input.down('grow')) return;
      const digit = /^(?:Numpad|Digit)([0-9])$/.exec(e.code);
      if (!digit || (e.code.startsWith('Digit') && !comma)) return;
      switch (`Numpad${digit[1]}`) {
        case 'Numpad1':
          m.god = !m.god;
          popups.text(m.god ? 'GOD MODE ON' : 'GOD MODE OFF', m.x, m.body.y - 14, Palette.yellow, 1, 16);
          break;
        case 'Numpad2':
          if (!this.runner.active) m.cheatNuke();
          break;
        case 'Numpad3':
          this.runner.active?.cheatWin();
          break;
        case 'Numpad4':
          m.addCharge(m.def.superAttack.kills);
          break;
        case 'Numpad5':
          m.startMega();
          break;
        case 'Numpad7':
          // with a blocker: the goal (the drop-in), then the set piece; pressed again, straight to the win
          if (this.end && !this.end.open) this.reachGoal();
          else this.win();
          break;
        case 'Numpad8': {
          const w = this.police.cheatStep();
          popups.text(w === null ? 'NO POLICE HERE' : `WANTED ${w}${w === 0 ? ' (HELD)' : ''}`, m.x, m.body.y - 14, Palette.yellow, 1, 16);
          break;
        }
        case 'Numpad6': {
          // cycle the forced signature quirk: off -> each of hers -> off
          const qs = m.def.quirks;
          const i = quirkDebug.force ? qs.indexOf(quirkDebug.force) : -1;
          quirkDebug.force = i + 1 < qs.length ? qs[i + 1] : null;
          popups.text(quirkDebug.force ? `QUIRK: ${quirkDebug.force.toUpperCase()}` : 'QUIRK: RANDOM', m.x, m.body.y - 14, Palette.yellow, 1, 16);
          break;
        }
      }
    });
    this.stats = new LevelStats(this.registry, events);
    this.reactions = new Reactions(this.registry, events, this.monster.def, this.textures);
    this.tutorial = this.def.tutorial
      ? new Tutorial(this.registry, events, this.def.tutorial, {
          crowd: this.crowd,
          traffic: this.traffic,
          charge: () => this.monster.addCharge(this.monster.def.superAttack.kills),
          miniLeft: (id, x) => this.miniLeft(id, x),
        })
      : null;
    this.input2 = input;
    this.sfx = sfx;
    this.playCutscene(this.def.intro, () => {});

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
    // a comic page covers the right of the screen: keep her centred in what's left
    this.camFx.aside = this.registry.get('comicOn') ? (ComicTuning.width + ComicTuning.lean) / 2 : 0;
    this.camFx.update(dt, this.monster.x, this.monster.facing, this.monster.giga > 0 ? GROUND_Y : this.monster.body.y, this.monster.giga > 0 ? 2 : this.monster.size);
    this.placeBackdrop();
    this.dev.update(dt);
    if (this.frozen) return;

    this.cutscene?.update(dt);
    this.reactions.update(dt, this.monster.hp, this.monster.def.tuning.maxHp);
    this.tutorial?.update(dt, this.monster.x, this.monster.facing, !!this.cutscene || !!this.runner.active || this.won || this.monster.dead);
    if (!this.cutscene && !this.won && !this.monster.dead) this.stats.update(dt);
    this.monster.update(dt);
    this.runner.update(dt);
    this.combo.update(dt);
    this.updateEntrances(dt);
    this.crowd.update(dt, this.monster.x);
    this.traffic.update(dt, this.monster.x);
    const free = !this.cutscene && !this.runner.active && !this.won && !this.monster.dead && !this.monster.locked;
    this.end?.update(dt, free);
    this.driveIn?.update(dt, free);
    // the way out is open: the police and the army stand down
    const fighting = free && !this.end?.open;
    this.police.update(dt, fighting);
    this.army.update(dt, fighting, free);
    // nothing stays in the air through a mini-game, a cutscene or the stand-down (a rocket would cross the set)
    if (!fighting) this.projectiles.clear();
    this.projectiles.update(dt);
    this.props.update(dt);
    for (const f of this.floods) f.update(dt);
    this.floods = this.floods.filter((f) => !f.done);
    this.stampede?.update(dt);
    this.updateSnack(free);
    this.destruction.update(this.time.now);
    this.decalLayer.update(dt);
    this.fxLayer.update(dt);
    this.chunkHits();

    this.registry.set('hp', Math.ceil(this.monster.hp));
    this.registry.set('super', this.monster.superCharge);
    this.registry.set('superMax', this.monster.def.superAttack.kills);
    this.registry.set('particles', this.fxLayer.alive + this.decalLayer.alive);

    // the city falls: 90% wrecked wins the level
    const gone = this.cityDestroyed();
    this.registry.set('cityDestroyed', gone);
    this.updateMusic(gone);
    // a finale level (the stadium) is won when the last fan is out instead
    const goal = gone >= (this.def.winRatio ?? LevelTuning.winRatio);
    if (this.end) {
      // goal met: off to the street's end (once she's free); the set piece (or the finale) ends the level
      if (goal && !this.end.open && free) this.reachGoal();
      if (this.driveIn ? this.driveIn.done : this.def.finale ? this.finaleDone || !!this.stampede?.done : this.end.arrived) this.win();
    } else if (this.def.finale ? this.finaleDone || !!this.stampede?.done : goal) this.win();

    if (this.monster.dead && !this.gameOver) {
      this.gameOver = true;
      Music.of(this).stop(1.2);
      this.time.delayedCall(1600, () => this.scene.launch('GameOver', { score: this.registry.get('score'), name: this.monster.def.name, level: this.level }));
    }
  }

  /** Share of the city wrecked (0..1): storeys gone, plus 1% per `killsPerPercent` people killed (up to `killCap`). The win goal and the wanted level both read it. */
  /**
   * Level 4's finale: a `StadiumTuning.snackAt` share of the fans out, the street freezes and Stadium Snack starts
   * where she stands; when it's over (won or lost) the rest of the stampede is cleared and the level is won.
   */
  private updateSnack(free: boolean) {
    const st = this.stampede;
    if (!st || !this.def.finale || this.finaleDone) return;
    if (!this.snack) {
      if (free && !st.done && st.out >= StadiumTuning.snackAt && !this.snackLeadIn) {
        // the stampede freezes, a short lead-in (`snack-in`), then the mini-game fades in
        st.paused = true;
        this.snackLeadIn = true;
        this.playCutscene('snack-in', () => {
          this.snack = new StadiumSnack(this.monster.x, true);
          this.runner.start(this.snack);
        });
      }
      return;
    }
    if (this.snack.done && this.runner.active !== this.snack) {
      st.clear();
      this.finaleDone = true;
      // lost: the level is still hers, but it's a FUMBLE! (its own beat on the street, the outro's card says so)
      this.fumble = !this.snack.won;
    }
  }

  /** The rampage track builds with the action (wrecked share or wanted level) and ducks under cutscenes and mini-games. */
  private updateMusic(gone: number) {
    // won: the level's loop has stopped for the fanfare and stays off
    if (this.won) return;
    const music = Music.of(this);
    const at = MusicTuning.layerAt;
    const wanted = this.registry.get('wanted') ?? 0;
    // a mini-game plays its own track (the rampage picks up again after it)
    const mini = this.runner.active;
    if (mini) {
      music.setRate(1);
      music.play(mini.music);
      music.setLevel(mini.musicLevel);
      music.setDuck(MusicTuning.duckMini);
      return;
    }
    // Mega: her power-up track (Giga: the same, slowed down with her)
    const m = this.monster;
    music.setRate(m.giga > 0 ? MusicTuning.gigaRate : 1);
    if (m.mega > 0 || m.giga > 0) {
      music.play('mega');
      music.setLevel(0);
      music.setDuck(this.registry.get('cinematic') === 'cut' ? MusicTuning.duckCut : 1);
      return;
    }
    music.play(levelMusic(this.level));
    music.setLevel(gone >= at.wrecked[1] || wanted >= at.wanted[1] ? 2 : gone >= at.wrecked[0] || wanted >= at.wanted[0] ? 1 : 0);
    music.setDuck(this.registry.get('cinematic') === 'cut' ? MusicTuning.duckCut : 1);
  }

  private cityDestroyed() {
    const standing = this.destruction.buildings.reduce((n, b) => n + b.floors.length, 0);
    const people = (this.registry.get('kills') ?? 0) + (this.registry.get('eaten') ?? 0);
    return Math.min(1, 1 - standing / this.storeys + Math.min(LevelTuning.killCap, people / LevelTuning.killsPerPercent / 100));
  }

  /** A "NEW:" tutorial step's mini-game (by step id): is one still there to play near `x`? */
  private miniLeft(id: string, x: number): boolean {
    const kinds: Record<string, readonly Interactable[]> = {
      newGarage: this.garages,
      newBar: this.bars,
      newLunch: this.towers,
      newSubway: this.entrances,
      newTrain: this.interactables.filter((m) => m instanceof ElStation),
      newFlat: this.flats,
    };
    const list = kinds[id];
    if (!list) return true;
    return list.some((m) => !m.spent && Math.abs(m.x - x) < TutorialTuning.miniRange);
  }

  /** Run a cutscene (`content/cutscenes.ts`); an unknown id just calls `then`. */
  private playCutscene(id: string, then: () => void) {
    // her own version of the scene (`intro-1.maxine`), else the shared one
    let script = CUTSCENES[`${id}.${this.monster.def.id}`] ?? CUTSCENES[id];
    if (!script) return then();
    // a fumbled finale: its cards say so
    if (this.fumble) script = script.map((st) => (st.do === 'card' && st.sub === 'TOUCHDOWN!' ? { ...st, sub: 'FUMBLE!' } : st));
    const d = this.def;
    // the set piece: the drive-in's sign, else the level's big centerpiece (the hospital, the plant, the stadium)
    const big = d.layout?.centerpieces?.filter((c) => c.kind !== 'statue').at(-1);
    const landmark = d.drivein ? d.drivein.sign + DriveInTuning.signFocus : (big?.x ?? null);
    this.cutscene = new Cutscene({ scene: this, monster: this.monster, cam: this.camFx, input: this.input2, sfx: this.sfx, level: d, landmark, army: this.army }, script, () => {
      this.cutscene = null;
      then();
    });
  }

  /** The city has fallen (or the dev cheat says so): outro, then the results. */
  /** Level 2: an isotope flask flies out of the hospital's vault, towards her. */
  private tossFlask() {
    if (!this.vaultAt) return;
    this.flaskIn = 0;
    const b = new Barrel(this, this.vaultAt.x, this.vaultAt.y, this.barrelDeps, true);
    const [vx, vy] = CenterpieceTuning.flaskToss;
    b.launch(vx * (this.monster.x < this.vaultAt.x ? 1 : -1), vy);
    this.barrels.push(b);
    this.barrelDeps.popups.comment('ISOTOPES!', this.vaultAt.x, this.vaultAt.y - 30);
  }

  /** The goal is met: the camera goes to the blocker, she drops in in front of it. */
  private reachGoal() {
    if (!this.end || this.end.open || this.won || this.monster.dead || this.runner.active || this.cutscene) return;
    this.army.withdraw();
    this.end.reach(() => {});
  }

  private win() {
    if (this.won || this.monster.dead || this.runner.active || this.cutscene) return;
    this.won = true;
    this.monster.god = true; // no starving on the victory lap
    // a fumbled finale: FUMBLE!, her facepalm, then the outro as usual
    if (this.fumble) return this.playCutscene('fumble', () => this.outro());
    this.outro();
  }

  /** The win's fanfare and outro, then the results. */
  private outro() {
    this.time.delayedCall(LevelTuning.winDelay * 1000, () => {
      Music.of(this).jingle('clear', { stop: true });
      // the city is hers: the ground shakes and the camera tips over for the pose and the fanfare
      this.camFx.shake(LevelTuning.winShake);
      this.camFx.lensHit(0.8);
      this.camFx.mood(this.monster.facing * LevelTuning.winTilt, LevelTuning.winLens, LevelTuning.winMood);
      this.playCutscene(this.def.outro, () => this.showResults());
    });
  }

  /** Level won: save the result, freeze the street and put the results on top. */
  private showResults() {
    // the test street keeps no score: straight back to the title
    if (this.def.test) return this.scene.start('Title');
    const result = this.stats.result(this.monster.def.id);
    const records = this.sandbox ? [] : Progress.complete(this.level, result);
    this.scene.pause();
    this.scene.launch('Results', { level: this.level, result, records, sandbox: this.sandbox });
  }

  /** Lay out the street from the level's zones: a row of buildings of random size and style with gaps between. */
  private buildCity() {
    // (left over from the last level otherwise: a stale lab and its sign)
    this.labBuilding = null;
    this.lab = null;
    this.flatPlans.clear();
    this.flatBuildings = [];
    const rnd = new Phaser.Math.RandomDataGenerator([this.def.seed]);
    const subway = this.def.subway;
    let x = 190;
    let seed = 1;
    const plan: { x: number; cols: number; floors: number; style: BuildingStyle; shopFront?: boolean }[] = this.def.layout ? this.def.layout.buildings.map((b) => ({ ...b })) : [];
    while (!this.def.layout) {
      const zone = this.def.zones.find((z) => x < z.until * World.width) ?? this.def.zones[this.def.zones.length - 1];
      const style = zone.styles[rnd.between(0, zone.styles.length - 1)];
      const tall = style === 'office';
      const [c0, c1] = zone.cols ?? (tall ? [9, 13] : [6, 11]);
      const [f0, f1] = zone.floors ?? (tall ? [6, 9] : [4, 8]);
      const [g0, g1] = zone.gap ?? [10, 36];
      const cols = rnd.between(c0, c1);
      const floors = rnd.between(f0, f1);
      if (x + cols * 8 > (this.def.blocker ? this.def.blocker.x - 80 : World.width - 120)) break;
      plan.push({ x, cols, floors, style });
      x += cols * 8 + rnd.between(g0, g1);
    }
    // a tall tower where each El Train's track ends (the train drives off behind it); whatever stood there moves out
    const towers = new Set<(typeof plan)[number]>();
    for (const sx of this.def.eltrain) {
      const { cols, floors, gap } = ElTrainTuning.tower;
      const tx = Math.round(sx) + Math.round(ElTrainTuning.trainW / 2) + 30 - 2;
      for (let i = plan.length - 1; i >= 0; i--) {
        const p = plan[i];
        if (p.x < tx + cols * 8 + gap && p.x + p.cols * 8 > tx - gap) plan.splice(i, 1);
      }
      const t = { x: tx, cols, floors, style: 'office' as BuildingStyle };
      plan.push(t);
      towers.add(t);
    }
    // the army's defense lines stand in the open: nothing built around them
    for (const d of this.def.armyLines ?? []) {
      const { from, to } = lineSpan(d);
      for (let i = plan.length - 1; i >= 0; i--) {
        const p = plan[i];
        if (!towers.has(p) && p.x < to + ArmyTuning.clearing && p.x + p.cols * 8 > from - ArmyTuning.clearing) plan.splice(i, 1);
      }
    }
    // one of them (somewhere along the street, picked fresh each game) is the science lab
    const labAt = this.def.labAt ?? LabTuning.minX + Math.random() * (World.width - LabTuning.minX - 300);
    const lab = !this.def.lab
      ? undefined
      : plan
          .filter((p) => p.cols >= 7 && subway.every((e) => e < p.x - 20 || e > p.x + p.cols * 8 + 20))
          .sort((a, b) => Math.abs(a.x - labAt) - Math.abs(b.x - labAt))[0];
    if (lab) {
      lab.style = 'lab';
      lab.floors = Math.min(lab.floors, 6);
    }
    // Happy Food Corp.: the tall office tower nearest each Lunch Break target gets the white-and-blue look
    for (const tx of this.def.towers) {
      const corp = plan
        .filter((p) => p.style === 'office' && subway.every((e) => e < p.x - LunchTuning.avoid || e > p.x + p.cols * 8 + LunchTuning.avoid))
        .sort((a, b) => Math.abs(a.x + a.cols * 4 - tx) - Math.abs(b.x + b.cols * 4 - tx))[0];
      if (!corp) continue;
      corp.style = 'corp';
      corp.floors = Math.max(corp.floors, LunchTuning.minFloors + 1);
    }
    // parking garages: the nearest wide enough, ordinary building to each target
    for (const gx of this.def.garages) {
      const g = plan
        .filter((p) => p !== lab && p.style !== 'corp' && p.style !== 'garage' && p.cols >= GarageTuning.minCols)
        .filter((p) => subway.every((e) => e < p.x - GarageTuning.avoid || e > p.x + p.cols * 8 + GarageTuning.avoid))
        .sort((a, b) => Math.abs(a.x + a.cols * 4 - gx) - Math.abs(b.x + b.cols * 4 - gx))[0];
      if (!g) continue;
      g.style = 'garage';
      g.floors = Phaser.Math.Clamp(g.floors, GarageTuning.floors[0], GarageTuning.floors[1]);
    }
    // Apartment Squish: the nearest ordinary building to each target becomes an apartment block
    for (const ax of this.def.apartments) {
      const a = plan
        .filter((p) => p !== lab && !['corp', 'garage'].includes(p.style) && p.cols >= ApartmentTuning.minCols)
        .filter((p) => subway.every((e) => e < p.x - ApartmentTuning.avoid || e > p.x + p.cols * 8 + ApartmentTuning.avoid))
        .sort((a, b) => Math.abs(a.x + a.cols * 4 - ax) - Math.abs(b.x + b.cols * 4 - ax))[0];
      if (!a) continue;
      a.style = 'apartment';
      a.floors = Phaser.Math.Clamp(a.floors, ApartmentTuning.floors[0], ApartmentTuning.floors[1]);
      this.flatPlans.add(a);
    }
    for (const p of plan) {
      const b = this.destruction.addBuilding(p.x, p.cols, p.floors, p.style, seed++ + this.level * 1000, p.shopFront && p.style !== 'garage');
      if (p === lab) this.labBuilding = b;
      // in front of the El Train's deck and train
      if (towers.has(p)) b.setDepth(ElStation.towerDepth);
      if (this.flatPlans.has(p)) this.flatBuildings.push(b);
    }
    // (counted from what was built: houses add an attic storey)
    this.storeys = Math.max(1, this.destruction.buildings.reduce((n, b) => n + b.floors.length, 0));
  }

  /** A Sky High Bar on the low building nearest each target x (away from the subway). */
  private placeBars(): RooftopBar[] {
    const used = new Set<object>();
    const out: RooftopBar[] = [];
    for (const tx of this.def.bars) {
      const pick = this.destruction.buildings
        .filter((b) => !used.has(b) && b !== this.labBuilding && b.style !== 'corp' && b.style !== 'garage' && b.floors.length <= SkyBarTuning.maxFloors && b.width >= 56)
        .filter((b) => this.def.subway.every((e) => e < b.x - SkyBarTuning.avoid || e > b.right + SkyBarTuning.avoid))
        .sort((a, b) => Math.abs(a.x + a.width / 2 - tx) - Math.abs(b.x + b.width / 2 - tx))[0];
      if (!pick) continue;
      used.add(pick);
      out.push(new RooftopBar(this, pick));
    }
    return out;
  }

  /** A Lunch Break tower on the tall office building nearest each target x (not the bar's, not by the subway). */
  private placeTowers(): OfficeTower[] {
    const used = new Set<object>(this.bars.map((b) => b.building));
    const out: OfficeTower[] = [];
    for (const tx of this.def.towers) {
      const pick = this.destruction.buildings
        .filter((b) => !used.has(b) && b.style === 'corp')
        .filter((b) => this.def.subway.every((e) => e < b.x - LunchTuning.avoid || e > b.right + LunchTuning.avoid))
        .sort((a, b) => Math.abs(a.x + a.width / 2 - tx) - Math.abs(b.x + b.width / 2 - tx))[0];
      if (!pick) continue;
      used.add(pick);
      out.push(new OfficeTower(this, pick));
    }
    return out;
  }

  /**
   * The camera-fixed backdrop: scrolled by hand, and when the camera zooms out (a grown
   * giant) widened and moved so it still fills the view and sits on the street.
   */
  private placeBackdrop() {
    const z = this.camFx.zoomNow;
    const sx = this.camFx.scrollX;
    // camera-fixed objects are zoomed around the canvas centre (GAME_WIDTH*RES/2): the
    // ox/oy shift turns view coordinates (0..GAME_WIDTH at zoom 1) into theirs
    const ox = GAME_WIDTH * (RES - 1) / 2;
    const oy = GAME_HEIGHT * (RES - 1) / 2;
    const left = Math.floor(ox + GAME_WIDTH / 2 - GAME_WIDTH / (2 * z));
    const w = Math.ceil(GAME_WIDTH / z) + 2;
    const down = GAME_HEIGHT / (2 * z) - GAME_HEIGHT / 2;
    const k = 1 / Math.min(1, z);
    this.sky.setScale(k * 1.2).setPosition(ox + GAME_WIDTH / 2, oy + GAME_HEIGHT / 2);
    // when the camera rises past the street view, the skyline sinks a little (parallax)
    const sy = Math.min(0, this.camFx.scrollY - this.camFx.streetY);
    const t = this.time.now / 1000;
    for (const { sprite, def, h } of this.layers) {
      sprite.tilePositionX = Math.round(sx * def.speed - t * (def.drift ?? 0));
      sprite.setX(left - 1).setSize(w, h);
      sprite.y = Math.round(oy + GROUND_Y - h + def.bottom + down - this.camFx.streetDrop - sy * def.rise);
    }
  }

  /** Commuters drift up out of the subway now and then. */
  private updateEntrances(dt: number) {
    const view = this.cameras.main.worldView;
    const camX = view.x;
    const m = this.monster;
    const foot = m.stompReach();
    const free = !this.runner.active && m.canStomp;
    for (const k of this.interactables) {
      k.showPrompt?.(free && !k.spent && Math.abs(k.x - foot.x) < k.reach + foot.r && (k.canTrigger?.(m) ?? true), this.time.now);
    }
    if (!this.runner.active) for (const b of this.bars) b.update(this.fx);
    for (const t of this.towers) t.update(this.time.now);
    for (const g of this.garages) g.update();
    for (const f of this.flats) f.update();
    this.lab?.update(this.time.now, this.monster.x);
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];
      if (!b.active) this.barrels.splice(i, 1);
      else b.update(dt);
    }
    // the isotope flask got thrown away: another one from the vault
    if (this.vaultAt && !this.isotopesIn && !this.barrels.some((b) => b.isotope)) {
      this.flaskIn += dt;
      if (this.flaskIn >= CenterpieceTuning.flaskAgain) this.tossFlask();
    }
    for (const e of this.entrances) {
      if (e.spent || this.runner.active) continue;
      e.emerge -= dt;
      if (e.emerge > 0) continue;
      e.emerge = 3 + Math.random() * 5;
      if (e.x < camX - 40 || e.x > camX + view.width + 40 || this.crowd.all.length >= CivilianTuning.maxAlive * World.crowd) continue;
      const c = this.crowd.spawn(e.x + Phaser.Math.Between(-8, 8));
      c.dir = Math.random() < 0.5 ? -1 : 1;
    }
  }

  /** Fast-moving Matter chunks crush people and cars (the giant shrugs them off). */
  private chunkHits() {
    for (const { img } of this.destruction.chunks) {
      const body = img.body as MatterJS.BodyType;
      if (body.speed < 1.5) continue;
      for (const c of this.crowd.inRect(img.x - 7, img.y - 7, 14, 14, false)) this.crowd.squish(c);
      for (const v of this.traffic.inRect(img.x - 7, img.y - 7, 14, 14, ['drive'])) this.traffic.stomp(v, img.x - 7, img.x + 7);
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
