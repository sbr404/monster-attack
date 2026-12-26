# Forty-Foot Fury — notes for Claude sessions

The user's primary giants are **Maxine and Jasiri**: their sprites and animations land first; the others follow.

2D pixel-art side-scrolling destruction game: a selectable giant (Maxine, Jasiri or Monika,
50-foot women; Fernanda, Ruòqiáng and Kabira are in the code but `hidden` for now; line-up order `ORDER` in `characters.ts`) rampages through a city street. Comical, destructive, cartoonishly violent. Original IP only:
never reference existing monsters, games or franchises.

## Stack
- **Phaser 4** (4.3+) + **TypeScript** (strict) + **Vite**, npm.
- Layout in game pixels **384x216** (`GAME_WIDTH`/`GAME_HEIGHT`) on a canvas `RES` (2) times bigger (768x432), so the
  grown 0.5x zoom stays pixel-sharp. Screen scenes call `pixelView(this)` (`systems/View.ts`: camera origin 0, zoom RES);
  GameScene's `CameraFx` sets zoom `RES * zoom` and offsets the scroll (read the view from `cam.worldView` or
  `camFx.scrollX/scrollY`, never `cam.scrollX`; camera-fixed objects sit `GAME_WIDTH*(RES-1)/2` right, see `placeBackdrop`).
  Display zoom in half steps (`main.ts` `fitZoom`), `pixelArt: true`, `roundPixels: true`. `CameraFx` owns camera scroll (x follow,
  rises to keep the giant's head in view; grown past `CameraTuning.wideAt` it zooms out to `wideZoom` with the street
  kept at the bottom (it may show `CameraTuning.apron` px of empty street past either end of the level), dropped by `streetDrop` so the whole street shows above the news ticker, and GameScene widens the camera-fixed backdrop to match) and always writes whole pixels; never use `camera.startFollow` or Phaser's `camera.shake`.
- **Arcade physics**: monster, civilians, vehicles (and future enemies).
- **Matter.js**: ONLY the few large debris chunks (`DestructionSystem.spawnChunk`, max 10).
- **Custom particle system** (`src/systems/particles`): pooled struct-of-arrays + one
  Blitter per layer, no physics engine. All bricks, glass, dust, sparks, blood, gibs,
  bones, tiny people and vehicle parts go through it. Never use Phaser's ParticleEmitter.
- Phaser 4 differences that matter here: `setTintFill` is gone → `setTint(c).setTintMode(Phaser.TintModes.FILL)`;
  `Graphics`/`Shapes` render as SDF (soft edges) — prefer textures for pixel art.

## Commands
```bash
npm install
npm run dev        # http://localhost:5173  (?play=N plays level N, ?map / ?end open those screens, ?art shows every sheet, ?styles every text style and UI piece; V on the title screen: the test street)
npm run build      # tsc --noEmit + vite build → dist/
npm run typecheck
npm run preview
```
Deploy: `.github/workflows/deploy.yml` builds and publishes `dist/` to GitHub Pages on
every push to `main`. Vite `base` is `/monster-attack/` for builds (CI passes
`VITE_BASE=/<repo>/`).

## Folder conventions
```
src/
  main.ts            game config + scene list
  config/            palette.ts (THE 32 colours), game.ts (sizes, tuning, scores, depths), levels.ts (the campaign), minigames.ts, controls.ts
  assets/            asset-loading layer
    manifest.ts      every spritesheet + animation; frames are referenced BY NAME
    AssetLoader.ts   loads PNGs with `url`, else generates the procedural placeholder
    art/*.ts         procedural placeholder painters (pixel-by-pixel, palette colours only)
    Pen.ts           tiny pixel drawing helper
  scenes/            Boot, Title, Select (character), Map (campaign), Game, UI (HUD), GameOver, Results, End, ArtPreview (dev)
  entities/          Monster (character-driven), Civilian, Vehicle, Building (tile grid, floors)
  systems/           particles/, destruction/, audio/ (procedural Sfx), CameraFx, HitStop, Popups, ComboSystem, CrowdSystem, TrafficSystem, Input, GameEvents
  minigames/         MiniGame (base, host, Interactable, runner), BeatTrack (rhythm judge), SubwayRush, BarBrawl (Sky High Bar), LunchBreak (office tower), ParkingGarage, ApartmentSquish, ElTrain
```
- Gameplay tuning numbers live in `src/config/game.ts`, not in entity code.
- Page: `index.html` centres the canvas inside a frame (`public/ui/frame.png`, 9-slice, see docs/SPRITES.md); `fitZoom` leaves room for it.
- Campaign: `config/levels.ts` (`LevelDef`: street width, seed, building `zones`, lab, subway / bar / tower
  positions, crowd & traffic density, intro/outro cutscene ids, map node and `blurb` (story text on the map panel), future `forces`). GameScene builds the
  level from it and sets `World` (width, crowd, traffic; use `World.width`, never a fixed street length).
  Flow: Splash (`SplashScene`: placeholder arcade boot screen, self-test, colour bars, sign-on; Enter / click skips) → Title → Map → Game (intro cutscene → play → outro) → Results → Map (… → End after the last level);
  losing: GameOver (Enter retry, Esc map). `TEST_LEVEL` (id 0, `test: true`; V on the title screen) lines up every
  mini-game building near the start (one zone each, `labAt`); nothing is saved and Esc / winning go back to the title. Every level starts from zero; `systems/Progress.ts` saves unlocked
  levels and results in localStorage, `systems/LevelStats.ts` counts the results-screen stats (events `leveled`,
  `wrecked`, `minigame`). The map background is `MAP_IMAGE` (`public/ui/map.png`, placeholder art) (384x216 PNG; the bottom 44 px sit
  under the info panel). Title → Select (`SelectScene`: one giant at a time on the street, page dots and A / D below her (switching: she walks off to the right, the next walks in from the left; footfalls thud and jolt the screen, and on arrival she says a `[id.select]` line from lines.txt), her framed face (a random one of `CharacterDef.selectFaces`, else her gloat / happy faces) with her flag pinned to it (`CharacterDef.flag`, 15x10 `public/sprites/<id>/flag.png`, drawn 1:1; her chibi `CharacterDef.chibi`, `public/sprites/<id>/chibi.png`, stands on the map's current node at half size, breathing (`MapTuning.chibiSquash`), `MapTuning`), stat stars and bio; the pick is
  saved as `Progress.character`; dev: C adds the hidden giants to the line-up, unmarked) → Map.
- Sandbox: on the map, a won level offers a SANDBOX toggle (T or click, top right, saved as `Progress.sandbox`); `Game` gets `{ sandbox }`
  (registry `sandbox`, `Monster.sandbox`): HP never drops (hits still knock her about, no hunger), the HUD says SANDBOX in place of the HP bar,
  mini-games (`MiniGame.sandbox`) hide their clocks and can't be lost (they end when won), results aren't saved (stamped, back to the map).
- Cutscenes: `systems/Cutscene.ts` runs a script of steps (wait, title, card, say, walk, anim, victory, pan/back,
  shake, news, sfx, fade, enter (start her `dx` px off, past the street's left end; the physics world widens until the end),
  pose / laugh (`CharacterDef.cutPose` / `cutLaugh`: victory, her laugh anim, else a bounce, plus a `[id.laugh]` line);
  `say` with `line: 'intro1a'` picks from her `[id.intro1a]` section in lines.txt, any section name that isn't a regular kind;
  `setpiece` whips the camera to the level's landmark (the drive-in sign + `DriveInTuning.signFocus`, else its last non-statue centerpiece) until `back`;
  `face` pops up a framed face with a speech bubble (registry `cutFace`, drawn by UIScene): hers lower left (`mood`, `reactionFace`; `file` picks one of her `faces/` by name), or a tiny's
  lower right (`who`: a frame of the `cast` sheet, `art/cast.ts` placeholders, lines `[cast.<line>]`, her own `[id.<line>]` first);
  `pose` / `laugh` take `for` to hold the anim while the next step runs (`anim` too); `troops` lines up army extras (`ArmySystem.parade`, holding fire) and `retreat` sends them running: Maxine's finale). A giant's own version of a scene is `<id>.<giant>` (`intro-1.maxine`), else the shared one with the giant locked and the letterbox on (registry `cinematic` = 'cut': taller bars, the HUD
  stats fade out and the news ticker rides on top of the bottom bar, so `news` steps show; mini-games set `true`). Winning a level shakes and tilts the camera for the outro (`LevelTuning.win*`); Enter skips. Scripts live in
  `content/cutscenes.ts`; title cards are drawn by the HUD (registry `titleCard`).
- Systems talk via the typed `GameEvents` bus (`score`, `quake`, `eject`, `insider`, `kill`, `hp`, `stomp`, `busted`).
  Anything that kills people emits `kill(n, eaten)` so the HUD counters stay right.
- Playable giants live in `src/config/characters.ts` (`CharacterDef`): frame size, feet
  line, body, hand points (plus `handFrames`: the fist per sheet frame, which held things follow), reach boxes, anim prefix, tuning. `Monster` reads everything
  from the def; never hard-code a character's pixel offsets in `Monster.ts`. Her `stats` (power, speed, jump,
  toughness, appetite (all upside: slower hunger, more HP per bite): 1-5 stars) build her `tuning` (`statsTuning`, values per star in `StatTuning`, `config/game.ts`):
  balance the giants there, not in `tuning`. Her `bio` comes from `src/content/bios.txt` (user-editable). `hidden` keeps a giant off the title
  screen (`PLAYABLE` is the list on offer; `getCharacter` falls back to its first). The chosen
  id is in registry `'character'`. Character dialogue goes through `Monster.say(kind)` (anchored at `CharacterDef.speech`, else `hands.mouth`) →
  `Popups.say` (white speech bubble, `fontInk`); sound-effect words use `Popups.word`.
  Never put dialogue in `Popups.word`. Text styles (`TextStyle` in `Popups.ts`, same on-screen size at any zoom):
  sound effects red 2x (`word` / `soundWord`), tiny squeals light grey 1x (`squeal`; kinds scream, held, throw),
  comments yellow in the large tier (`comment`, VT323 `TextStyle.comment.px`: BUS-TED!, N SLURPED!, PERFECT!, LEVELED!), small info 1x in its own colour (`text`:
  +N HP, MISS, 3/8). `word` picks the style from the kind; don't pass colours.
- Each building storey is ONE Blitter: interior bobs first, then facade bobs, then
  blood-stain bobs (creation order = draw order). Stains/interiors move & die with the floor.
- Sticky particles (`stick` in `EmitConfig`) call `ParticleSystem.wallHit` →
  `DestructionSystem.stainAt` to leave stains on facades.
  Particles landing on a raised floor (`floorY` above the street) check `ParticleSystem.roofAt`
  (`DestructionSystem.roofAt`) and keep falling if nothing is there.
- When a roof goes away, `Effects.release(rect)` drops resting gore and fades decals there
  (collapses do this already), so nothing is left floating.
- Leveled buildings leave a rubble pile (`rubble` sheet, `public/sprites/buildings/rubble.png`, a row per style; `art/rubble.ts` is the fallback).
- Ground: the `street` tile runs the whole level; `LevelDef.ground` lays `grass` / `gravel` stretches over it (32x20 tiles, `drawGrass` / `drawGravel` in `art/environment.ts`; level 1: grass by the drive-in's sign, gravel in its lot).
- Science lab: one `lab`-style building per street (`ScienceLab`, picked in `GameScene.buildCity`).
  Every `LabTuning.hitsPerBarrel` punches a `Barrel` falls out; pick it up (E), chug it (E) for
  `Monster.startMega` (growth level 10, invulnerable, faster) or throw it (R) to splash goo. Easter egg: a second barrel while
  Mega is `Monster.startGiga` (`LabTuning.giga*`: 8x her Mega size, slow motion, walk only, the camera stays on her feet;
  every `gigaStep` s of walking `gigaStep()` flattens everything in view: people, cars, props, buildings via `superHit`).
  Lab props live in `art/lab.ts`; goo goes through `fx.goo`.
- Suburb styles (`HOUSE_STYLES` in `art/tiles.ts`, `shop`, `apartment`): houses get one extra attic storey
  (eaves + shingles + chimney, `EXTRA_TILE_TYPES`, built in `Building`), shops an awning and display windows on
  floor 0. Backdrops (`config/backdrops.ts`): each level has its own `LevelDef.backdrop` (`levelBackdrop(id, base, own)`): sky (fixed), drifting clouds, far and near skyline, each scrolling at its own `speed` (parallax, `GameScene.placeBackdrop`); base 'suburb' swaps the skylines for hills and pines (`hillsFar`/`hillsNear`); a layer marked in `own` draws `public/sprites/backdrop/level<N>/<layer>.png`.
  Style names are camelCase (frame names split on `_`). Civic (`CIVIC_STYLES`: the level 4 government quarter) and factory
  (`FACTORY_STYLES`: around level 3's chemical plant) styles are plain user tiles (the code painters treat them like concrete).
- Street clutter: `systems/PropSystem` places breakable props (`LevelDef.clutter`: pines, fences, post boxes, lamps,
  mailboxes, trash cans, hydrants, benches; art `art/clutter.ts`, sheet `clutter`) and parks `LevelDef.hotdogs` hot dog
  carts (a `Vehicle` with model 'hotdog', `isCart`: picked up and thrown like a car; E while holding eats it whole,
  `Monster.eatCart`, `PropTuning.hotdogHeal`), plus `LevelDef.icecream` ice cream trucks (model 'icecream', `Vehicle.treat`)
  with a queue around them: stepping on one emits `treat` (HP), eating it heals more (two bites: the first crumples it into a cone in her fist, `PropTuning.icecreamBite`); ice cream goes through `fx.icecream`. Walking, landing, punches, stomps, supers and thrown cars knock props
  over (`props.hitRange` / `hitRect`). Tuning: `PropTuning` in `config/game.ts`.
- Happy Food Corp.: the Lunch Break towers are `corp`-style buildings (picked in `GameScene.buildCity`,
  neon sign `corpsign` from `art/office.ts`, owned by `OfficeTower`).
- Parking garages: `LevelDef.garages` x targets restyle the nearest wide enough building to `garage` (open decks, parked
  cars, P sign from `art/garage.ts`, owned by `entities/Garage`). F starts `ParkingGarage` (shot on a `GarageTuning.stageCols`
  wide set in front of the real one, like Sky High Bar's): alternate A / D on the beat
  (pads + closing ring), each deck pancakes after `GarageTuning.floorHp`; A+D for the final slam, which levels it and
  flings real cars via `TrafficSystem.fling`. Her face (`MiniGame.backdropFace`, shared with Sky High Bar) sits behind the
  top deck and sinks with it.
- Apartment Squish (only in the test level for now): `LevelDef.apartments` x targets restyle the nearest building to `apartment` (`entities/Flat`, F
  starts `minigames/ApartmentSquish`). A full-screen room set (`public/sprites/apartment/room.png`, sheet `aptRoom`, hole = transparent; fallback
  `drawRoom`; plus the `apartment` sheet `furniture.png` of furniture, wrecks, cactus, reticle) at a high depth over the street, her face (2x portrait) and
  the pointing hand (`pokeHand`, `pokeFinger`; per giant via `CharacterDef.poke`, see TODO in DESIGN.md) in the hole.
  While it runs `DestructionSystem.stainScreen` sends blood stains to the wallpaper, floor and furniture (stains on a piece move with it). Tuning `ApartmentTuning`.
- El Train: `LevelDef.eltrain` x positions place an `entities/ElStation` (pillars, deck and a three-car `train`
  container from the `elStation` sheet, used for the cinematic moments); F starts `minigames/ElTrain`. All its art is
  in `public/sprites/eltrain/` (layout in `docs/SPRITES.md`; painters in `art/eltrain.ts` are the fallback): side-cut
  cars (`elSide`: shell, bench, front railing; `elCrushed` when squeezed between cars), broken fittings (`elBreaks`), cloth scraps on the finger (`elScraps`, white, tinted), riders (`riders.png`, 128x128 people shrunk at load to `elRiders<n>`),
  the finale's inside view (`elPov`, `public/sprites/eltrain/pov.png`, hole = transparent; grip spots `EL_POV_GRIPS`)
  and the fallback mouth (`elMaw`) from `art/eltrain.ts`; her face through the hole is `CharacterDef.mouth` (64x64
  open / chomp strip, `mouth_<id>`; Maxine's, Jasiri's, Fernanda's, Ruòqiáng's and Monika's `public/sprites/<id>/mouth.png`), else the face portrait (lifted so its mouth sits at `ElTrainTuning.povMouthY`); the hand from the side
  is `public/sprites/hands/side.png` (121x67 frames, sets of three: light, dark, Fernanda, Ruòqiáng; `CharacterDef.sideHand`, else by `skin`), mirrored and drawn
  3x (no stretching). While a car is up, `ParticleSystem.floorAt` / `onSplat` land blood on its floor (into the
  pool); gibs and bones just fall out of the picture (no floor; a floor below the street kills them), and
  `stainScreen` sticks blood to its walls (in the finale, blood on her face fades after `ElTrainTuning.faceStainLife` s). Her framed face stands in the HUD's lower left (registry `portrait`, switching on
  streaks) and comments (`[id.train]` lines). Squishes set off comic scream bursts (`Popups.scream`, `burst` sheet `public/sprites/effects/scream.png`, words in
  `src/content/screams.txt`). The finger gets bloodier a third and two thirds into each car (`side.png`: clean / a little /
  very bloody, light then dark); a bloody finger drips (`ElTrainTuning.drip`, from the finger's underside in the art) and collects scraps of clothes;
  pulling it back sets the riders running back and forth; easter egg: E licks the finger clean (Lunch Break's wiggling tongue `tongue0/1` slides along it, `[id.lick]` line); between the first two cars the hand pulls out of the picture, she licks it clean off-screen (slurp, `[id.lick]` line from her corner) and it slides back in clean.
  The whole set is shot `ElTrainTuning.lift` px above the street (the camera cuts up, `CameraFx.snap`), away from street noise.
  Each station gets an office tower just past the track's right end (`ElTrainTuning.tower`, placed in `GameScene.buildCity`,
  drawn at `ElStation.towerDepth` in front of deck and train via `Building.setDepth`): a lost train drives off behind it.
  Tuning `ElTrainTuning`.
- Mini-game buildings (bars, Lunch Break towers, garages, flats) carry `Building.minigame` (their interactable): supers go
  through `DestructionSystem.superHit`, which levels other buildings but only batters these (`SuperTuning.batter` of each
  storey's facade, no storey falls) until the mini-game is spent. A "NEW:" tutorial card (hidden for now: `TutorialTuning.minis` false) goes away once no unplayed
  mini-game of its kind is left near its step (`GameScene.miniLeft`, `TutorialTuning.miniRange`).
- Mini-game sets: fake buildings via `DestructionSystem.addStage` (stainable, collapsible,
  no people/score; ignored by `buildings` queries), removed with `removeStage`.
- Effects are triggered through `Effects` recipes (`fx.debris`, `fx.blood`, `fx.gibs`, …),
  not by emitting raw particles from gameplay code.
- Sounds: `Sfx.of(scene).play(key, { x })`; recipes live in `systems/audio/synth.ts`.
- Music: `Music.of(scene)` (`systems/audio/Music.ts`): songs are data in `src/content/music/` (tracker-style bars, one token a 16th,
  syntax in `notation.ts`; instruments in `systems/audio/instruments.ts`), rendered once per song in an OfflineAudioContext into one
  looping buffer per layer. `play(id)` crossfades (title / results: `theme`; end: `credits`; Mega: `mega`, Giga the same at `MusicTuning.gigaRate` via `setRate`; select / map: `lobby`; levels: `levelMusic(id)`, `LEVEL_MUSIC`; a mini-game its `MiniGame.music` / `musicLevel`: `minigame` (level 0 without drums for the rhythm games), `snack` for Stadium Snack), `setLevel` fades the rampage
  layers in by wrecked % / wanted level (`MusicTuning.layerAt`), `setDuck` under cutscenes / mini-games, `dip` under collapses and supers,
  `jingle` one-shots (boot, clear, gameover, win, lose). M cycles all on → music off → all off. Real audio files replace a song when listed in `MUSIC_FILES` (`public/music/<id>.ogg`, layers `<id>-1.ogg`…; generated fallback). Tuning `MusicTuning`; dev: `window.music`.
  Effects/Popups already play their own sounds, so gameplay code rarely needs to.
- Mini-games: subclass `MiniGame` (phases in `update`, set `done`), expose it from an
  `Interactable` entity; `MiniGameRunner` handles locking, camera zoom and letterbox. Instructions, countdowns and beat
  pads go on the HUD (`showHint` / `showClock` / `showPads` / `showJudge` (PERFECT!/GOOD! between the pads) on `MiniGame`, drawn by UIScene above the cinema bars, which sit above the news ticker), never in the world, so the
  camera's tilt and lens don't blur them. `CameraFx.wobble(rad)` rocks the camera once (impacts).
  Mini-games use F or SPACE (`controls.mini`) as their action button (Lunch Break also steers with the arrows); the parking garage alternates A / D (left / right), which is fine when intuitive. Tuning: `SubwayTuning`,
  `SkyBarTuning`, `LunchTuning`, `GarageTuning`, `ApartmentTuning`, `ElTrainTuning` in `config/minigames.ts` (all mini-game knobs live there). Close-up face portraits: `CharacterDef.face`
  (e.g. `public/sprites/maxine/face.png`, loaded as `face_<id>`) and `CharacterDef.fist`
  (`fist.png` + `arm.png`, drawn 2x big and shrunk at load via `shrink`; Maxine, Jasiri, Fernanda and Ruòqiáng have their own,
  Kabira borrows Jasiri's; without one, the procedural `fist_<skin>` sheet). Mini-games show `miniFace(scene, def)` (`MiniGame.ts`): `CharacterDef.miniFace` (one of her faces and its mouth, for a `face` cropped too tight; unused now) else `face`. `CharacterDef.faceMouth` marks the mouth on the
  portrait (Lunch Break's tongue; after each bite her El Train mouth strip chews over the face there, its mouth on `faceMouth`). Scripted mini-game moments on the street use
  `Monster.scriptPose(anim, s)` / `point(kind)` / `faceToward(x)` / `minigameSlam` (Subway Rush's winning leap and slam, `SubwayTuning.slam*`).
- Super attacks (Q, `CharacterDef.superAttack.kind`): stomp, dash (Maxine's stampede), blast, inhale, flop (Kabira's
  BELLY FLOP!: frames played by hand from `superAttack.seq` (`super.png`, then `pickup.png` to get up), `Monster.updateFlop` /
  `unleashFlop`: a higher hop (`FlopTuning.lift`, origin shift) frozen at the top (`peakHold`, frame `superAttack.peak`) with a white flash, `fx.gleam` and a close-up at a Dutch angle (`CameraFx.focus`, `FlopTuning.cam*`, off as she drops), then `fx.nukeFlash`, `DestructionSystem.shatter` bursts every window on screen, `fx.groundWave` both ways levels
  each building as it arrives; `FlopTuning`), spin (Monika's
  ALPINE TWISTER!: `spin.png`, `Monster.updateSpin`, drifting forward for the dash's time; buildings she touches are
  blown apart and flung via `DestructionSystem.blowAway`; white flakes orbit her via `fx.swirl`; tuning `spin*` next to `dash*`).
- Throwing (R) with S held throws `ThrowTuning.downAngle` (45°) down into the street, same speed; it flies past buildings (`spiked`) and only hits the street, people and cars.
- Sprint: holding SHIFT and a direction for `SprintTuning.after` s ramps her to `topMul` times the run speed (`Monster.boost`;
  any stop, turn, jump or action drops it). Sprinting (or walking at growth `StreetTuning.printGrowth`+) pounds the street:
  each tread shakes the camera, and a sprint also tramples props and dents the buildings she brushes.
- Footsteps: every giant thumps on the walk frames where a foot plants (`CharacterDef.steps`, measured where the feet are widest apart; `Monster.step`): louder and deeper as she grows, louder sprinting, a small jolt and a puff of dust from `StepTuning.shakeAt`; `StepTuning`.
- Stomp (F): the foot lands at `CharacterDef.stompFoot` (px in front of `centerX`, measured off her stomp art's impact frame); everyone within `stompSquish` of it is squashed, only the ring out to `stompFling` is flung.
- Heavy giants (`CharacterDef.heavy`, Kabira): her walk pounds the street on the walk frames where a foot plants (`Monster.checkFootfall` /
  `footfall`): a thump, a print (every `crackEvery` a crack), squished under the foot, knocked over around it (`CrowdSystem.knock`),
  cars hop (`TrafficSystem.hop`), props fall, ground-floor windows burst and facades chip (`DestructionSystem.rattle`, never a collapse); `HeavyTuning`.
- Street damage: `systems/StreetDamage` (`mark` / `crater`, sheet `streetDamage`, capped at `StreetTuning.max`): craters from
  stomps and landings, footprints from treads, cracks where buildings fall and cars are wrecked; a 48 px slot worn past `StreetTuning.patchAt` gets a tiling `patch` under the marks.
- Tutorial (level 1): `LevelDef.tutorial` steps (`at` x, `done` acts) run by `systems/Tutorial`; Monster emits `act`
  (`ActKind`) for every move. Keys and text per step live in `src/content/tutorial.txt` (user-editable); the HUD draws
  the popup (registry `tutorial`, keycaps from the `keys` sheet). `LevelDef.layout` places buildings, props, crowds and
  ice cream trucks by hand (level 1) instead of the random zones; `quietUntil` keeps people out of its empty start and
  `trafficFrom` / `trafficDir` hold the traffic back until the shops (`World` carries them). A step with `all` needs every
  one of its `done` acts, `stay` never times out (the goal). All four levels are hand-placed; a layout building
  with `shopFront` gets a store on its ground floor (`Tile.look` = 'shop'), `layout.centerpieces` place a level's
  centerpiece (a breakable prop from the `centerpiece` sheet, `art/centerpiece.ts`, e.g. Fort Plaine's statue; `CENTERPIECE_SPEC` gives
  each its sheet and damage stages). Centerpieces ignore walking into them (soft hits); they must be attacked. The statue:
  E rips it off its plinth (`PropSystem.statueIn` / `rip`, the plinth crumbles), knocking it down drops it beside the plinth;
  either way it's a `Vehicle` of model 'statue' (`isStatue`, frame `statueLoose`), held / squeezed / thrown like a car (walking
  doesn't flatten it), smashing into a heap; news `[statue]`. Level 3's chemical plant (`chemplant` sheet, `art/chemplant.ts`; a pulsing toxic green glow behind it, the police lights' `sirenGlow` tinted, `CenterpieceTuning.glow`) takes `CenterpieceTuning.hitsPerStage`
  hits per stage (walking into it doesn't count), then bursts: event `flood` → `systems/GooFlood` (a glowing band along the street;
  `CenterpieceTuning.floodPeople` run out of the buildings and ruins around it; people caught in it go `stuck` and dissolve, the giant soaks up HP, it drains and leaves goo stains). Level 4's stadium (`stadium` sheet, `art/stadium.ts`) bursts the same way into
  event `stampede` → `systems/Stampede`: `StadiumTuning.fans` tinies pour out of the gate, each counted `countAs` times (kills and HUD `FANS LEFT`, registry `fansLeft`);
  a `LevelDef.finale` level is won when the last one is out, not by % wrecked. The
  tutorial system also does the "NEW:" mini-game popups (act `mini` when one starts; a `<id>How` card in tutorial.txt then
  explains the mini-game for `TutorialTuning.explainTime` s and goes away). The lab comes in from level 3.
- Comic pages (prototype): `systems/Comics` (`comicPage(def, textures, occasion, scream)` → registry `comic`), drawn by `systems/ComicView`
  on the HUD: a full-height column over the right of the screen (`ComicTuning.width`, left edge leaning) slides in, split by a steep slanted
  white gutter into two panels (slots 0 top, 1 bottom), each masked to its shape (`filters.internal.addMask`) under a fixed ink frame. A page is
  a list of beats (`ComicBeat`): put content in a slot (it slides in, the old slides out; `from` the other slot: it comes across the gutter;
  `with`: same moment as the beat before; `swap`: changed in place, a cut with a jolt; `wait`: extra seconds before it), say a line (bubble in the panel's corner) and / or slam a word across the gutter.
  Content: her face (2x close-up), her mouth strip (`mouth_<id>`), a `cast` bust (2x, `[cast.comic*]` lines), a screaming El Train rider over
  the scream burst, her hand (`grabHandSrc` at 1x, centred on its panel: a tiny on her open palm (`palm`) or on the fist; squished: the fist (open hand and fist turned `handTurn`, the storyboard) while the street's particle gore (its own `ParticleSystem`s + `Effects`, drawn `ComicTuning.gore.scale` x over the column, splats on the top panel run down onto the divider, falling blood lands on it or drops out of the frame) bursts out (eyeballs, bones and skulls on a layer above, `gore.bitsScale` x) with a long gush from the thumb gap; or empty and open). Her grin / blissful faces: `CharacterDef.comicFaces` (file names in `faces/`). Panel backgrounds:
  canvas-drawn action-line bursts with halftone dots (`art/comic.ts` `comicPanel`, snapped to palette colours; colours by content). `ComicTuning`.
  Occasions (`COMIC_OCCASIONS`): squish ("squish comic", the user's storyboard: tiny on her palm, her grin, the fist closes in a splatter, her face goes blissful), eat (the user's storyboard: tiny on her palm, her grin (`[id.comicEat]`), Lunch Break's jaws snap shut on it in the same splatter (`ComicTuning.bite`), her bloody mouth strip chewing with a dribble (`ComicTuning.chew`)), crush (the user's storyboard: her grin on top, a tiny alone below, her bare foot (`public/sprites/comic/foot.png`, sheet `comicFoot`, a frame per skin set: `toneOf`) slams down on it in the splatter (`ComicTuning.foot`), her blissful face), allOut (the user's storyboard: the chief calls all units below, her laughing face on top, a tilted street shot below (`raid`: a facade in the building style around her, a cruiser then a SWAT van screech in from the right with flashing lights, officers jump out, SWAT in front of the van; `ComicTuning.raid`), her grin on top; her two lines `[id.comicAllOut1]` / `[id.comicAllOut2]`), lineBroken (the same pattern: the general calls the retreat, a night street shot (`rout`: the bunker in ruins, soldiers running off, a tank rolling away, another turned on her blows up and burns on; `ComicTuning.rout`), lines `[id.comicLine1]` / `[id.comicLine2]`), mega (her laugh below; her green-glowing foot (`comicFoot` tinted) grows on the street in jolting pulses, a crater growing under it, goo splashing (`grow`); her grin; after a pause to read, a building on the street, a crowd running from it, that the huge foot stomps and obliterates (on impact the whole crowd bursts in a wave out from the foot): its tiles fly off, debris and dust, a rubble heap left (`megaStomp`); `ComicTuning.mega`, lines `[id.comicMega1]` / `[id.comicMega2]`), leveled, tank,
  setPiece. Gameplay cues (`systems/ComicCues`, `ComicTuning.cues`, event `comicCue`): ALL OUT (wanted 4) and Mega always; a broken line the first time, then at `lineOdds`; squish (only when the squish quirk plays, which every giant has), eat (a held tiny eaten) and crush (a stomp that kills) the first time in a level, then 1 in `odds`; one page at a time, `gap` s apart, none in cutscenes, mini-games, Giga or once the level is won; the game runs on at the left, the camera pushed aside (`CameraFx.aside`, registry `comicOn`) so she stays centred in what's left; no big red band while a page is up (one already showing is dropped). Leveled, tank and setPiece are not cued. Also at the markers at the test level's start (`LevelDef.comic`, `entities/ComicSpot`: ALL OUT COMIC, LINE BROKEN COMIC, SQUISH COMIC, EAT COMIC, CRUSH COMIC and MEGA COMIC play those pages, COMIC cycles
  through them all; every other label sits a row up; a stomp picks the nearest). `?play=0` opens the test level.
- Reaction shots: `systems/Reactions` pops her framed face up in the HUD's lower left (registry `reaction`, drawn by
  UIScene) on big moments: mini-game won / lost (always), building leveled, bus busted, combo tiers (`combo` event),
  eating streaks (her El Train mouth strip `mouth_<id>` chewing, open / chomp, `ReactionTuning.chewMs`, if she has one), big hits (`hurt` event) and low HP. Moods `gloat` / `happy` / `angry` (`CharacterDef.reactions`, one or more
  64x64 PNGs per mood in `public/sprites/<id>/faces/` (Monika's are 80x80 and get an 80 px frame; other sizes are cropped to the middle 64), textures `react_<id>_<mood>_<n>`): `reactionFace` picks one of her faces at random
  (angry moments her angry one; never angry when she's pleased), else `face`. A standing framed face: registry `portrait`. Tuning
  `ReactionTuning`; none in cutscenes, only results during mini-games.
- Stadium Snack (level 4's finale): `minigames/StadiumSnack.ts`. In level 4 `GameScene.updateSnack` starts it once
  `StadiumTuning.snackAt` of the fans are out (`Stampede.paused` meanwhile), after the `snack-in` cutscene (camera closes in, a `[id.snack]` line, the `growl` sfx, fade); won, it ends as usual (BUUURP, jingle) plus her happy framed face with a `[id.snackWon]` line;
  lost, her annoyed face with a `[id.snackLost]` line (`showFace` in `Cutscene.ts`; `StomachTuning.finaleLine`, then `finaleCut`); then `Stampede.clear()` and the level is won either way: lost, it's a fumble (`GameScene.fumble`): the `fumble` cutscene (FUMBLE! band (`banner` step), her facepalm (`facepalm` step, lose jingle)), then the outro with its TOUCHDOWN! card swapped for FUMBLE!. Also at a SNACK marker
  (`entities/SnackSpot`, `LevelDef.snack`, the test level only, replayable, with its own ending). Split screen. Left (`minigames/SnackStands`): the
  stands (`stands` sheet, `art/stomach.ts` `drawStands`: `back` behind her 2x face, `front` rim and seats in front of it; floodlight glows and dark smoke plumes behind her face, `StomachTuning.lights` / `smoke`) with
  `StomachTuning.fans` fans (`particles` tiny frames in one Blitter) in drifting dense patches and loose; her hand (`public/sprites/hands/grab.png`, `GRAB_HAND` in `art/stomach.ts`: open / fist per skin set (`toneOf`: light, dark, Fernanda, Ruòqiáng), shrunk 2x at load to
  `grabHand`; fallback `fist_<skin>`; shadow from `fist_<skin>`) steered with WASD, E grabs everyone under it (they flee from it), carries them to her mouth, bite (chewing
  `mouth_<id>` strip, blood onto the stands: `stain`) and `swallowDelay` s later they drop down the gullet. Right: her stomach
  (`stomach` sheet, `public/sprites/stomach/stomach.png`, 2x); Space (or F) raises the acid, which drains faster the more morsels (live, digested, bones)
  are inside; each press fills the REFLUX meter (HUD, registry `miniMeter`: a vertical bar at the right edge), which ebbs,
  and full locks the acid for `refluxLock` s, then empties; a live one dry above the acid for `escapeAfter` s climbs out (UNDIGESTED). Win: digest `goal`; lose:
  `escapeMax` escaped or the clock. A tilting, rippling acid surface (sloshes with her sway; volume → level through an area table of the wall polygon
  `STOMACH` in `art/stomach.ts`), tinies as circles in a small verlet solver (no physics engine; they overlap a little, `overlap`) tumble in through the
  gullet in clumps with blood jets (particles land on the acid: `floorAt` / `onSplat` hooked while it runs) and the odd gib;
  the live flail in the acid and dissolve, the dead sink, pile and pop into skulls, bones and bits (`particles` frames) that
  sink, pile at the bottom and fade. Tuning `StomachTuning`.
- Beat pads: `MiniPads.lit` -1 / 1 lights A / D, 2 both (the garage's slam).
- Shout-out banners (combo tiers, mini-game calls, screen titles) are generated by `assets/art/shout.ts` (`makeShout`, made at canvas resolution: draw at `1 / RES`; three sizes `ShoutSize` small 18 / mid 22 / big 26: a riveted steel frame round a dark glass panel; letters with a bright rim all round, an orange face, a 3D body straight down and an ink outline round it all):
  Anton font (`public/fonts`, SIL OFL) snapped to pixels, recoloured from the palette.
- Signature quirks: `CharacterDef.quirks` (`QuirkKind`: squish, zap, juggle, flick, spike, handful, pop (Fernanda, Jasiri: action 'pop', `bighead` sheet; after the pop she holds the `headless` civilian frame while it gushes, then eats it), tear (Maxine, Ruòqiáng: action 'tear', Maxine's `maxine_tear` anim from `tear.png` (else the squeeze anim); the tiny held at `CharacterDef.tear.grip`, stretched, then torn into the two fists at `QuirkTuning.tearAt`), bubble (Fernanda, Monika: action 'bubble', the `fernanda_bubble` sheet from `bubble.png` blown at `CharacterDef.bubble.mouth`, then it bursts into gore), tug (Monika: action 'tug', `Monster.updateTug`: bitten, then a tug-of-war on her `CharacterDef.tug` frames, the tiny stretched between her teeth and fist until it rips; the bottom half gushes in her fist, then goes in too)) and `QuirkTuning` in
  `config/game.ts`. When she eats a held civilian (or, for `handful`, grabs one), there's a `QuirkTuning.chance` roll
  (with a cooldown) to do her own thing instead; the payloads are small functions in `Monster.runQuirk` / `chompHandful`
  that reuse the eat/squeeze anims and `Effects`. They always feed her (`Monster.feed`). Her quirk line is `[id.quirk.<kind>]` (e.g. `[maxine.quirk.tear]`), else `[id.quirk]`,
  in `lines.txt` (`quirkLines`). A `<anim>_<quirk>` anim, if defined (Jasiri's `squish`), replaces the squeeze anim for that quirk. Dev: `quirkDebug.force` (exported from `Monster.ts`) always does that quirk.
- Police (`systems/PoliceSystem`, levels with a `police` `ForceSpec`): waves. The wanted level (0-4, registry `wanted`;
  HUD stars from the `wanted` sheet, 4 = ALL OUT: three red stars pulsing) only goes up, with the city wrecked % (the level goal,
  kills included; `PoliceTuning.wantedAt`: 10 / 33 / 66 / 75%). Each new level calls it out on the HUD and sends one wave
  (`waveTotal` cruisers, 0 = endless, at most `waveAtOnce` in play); beaten (officers dead or panicked), the street is quiet
  until the next level. Black-and-white cruisers (`Vehicle` model 'police', sheet `police`, `art/police.ts`; flashing
  emergency lights throw a smooth red / blue glow, texture `sirenGlow` from `makeSirenGlow`) drive in, pull up and their
  officers get out. Officers are civilians (`COP_VARIANT` sheet, mode 'cop', `armed`), so squish / grab / eat / throw all
  work on them; on duty they keep their `post` distance and shoot (`fx.gunshot`, `Monster.sting`: HP without a stagger,
  never while she's `locked`). Kills near her while they're close add to their `fear`; at `panicKills` they drop it and act
  like any panicking tiny. Nothing arrives and nobody shoots in cutscenes and mini-games. Tuning `PoliceTuning`.
  SWAT (same system, levels with a `swat` / `riot` force, `SwatTuning`): each wanted level also sends riot vans (`Vehicle` model
  'riot', `isRiot`, sheet `riot`, drawn in front of her legs at `Depth.vans`): they pull up, `crew` SWAT get out (`SWAT_VARIANT` sheet `civ6`, `armored`: walking over them
  only pushes them aside), the roof turret fires while anyone's aboard. Officers flank her on both sides (`side`) and fire bursts.
  The van is armoured: walking, landing, punches and squeezes only CLANG; F stomps (and slams) dent it, `traffic.vanStomps`
  of them (by her power) flatten it; E while holding it (action 'shake') drops the crew still aboard into her mouth; thrown, it
  hits harder (`throwDamageMul`).
  Army (pass 1, `systems/ArmySystem` + `systems/Projectiles`, `ArmyTuning`): `LevelDef.armyLines` place fixed defense lines
  (a bunker (`props/bunker.png`, 144x32: whole / damaged at half its hits) that blocks her until broken (`PropSystem.wall`; stomps and low punches, Mega / Giga smash through), riflemen and rocket
  troops (`ARMY_VARIANT`, civ7), tanks (`Vehicle` model 'tank', `isTank`, `armored`; barrel `gun0` / `gun1` (level / 20° up) picks the closer elevation for a ballistic lob; `tank.png` is painted facing left, `SheetAsset.facesLeft` mirrors it at load)).
  A line engages when she's within `lineRange` and breaks (LINE BROKEN!, event `lineBroken`) when no tank or armed soldier is
  left. Shells and rockets (`Projectiles.fire`) explode on her, the street, or a building past her (`fx.explosion`). Tanks:
  `tankStomps` by power, slow to carry and a short heavy throw, E shakes the crew out; going up (flattened or thrown) they explode in `fx.fireball` (`tankDown`; APCs too). A line stands in the open: `buildCity` drops buildings within `ArmyTuning.clearing` of its span (`lineSpan`). `noBunker` / `guard` lines (level 4: round the stadium, past the blocker) aren't withdrawn when the goal is met and fight once she's through.
  Fortifications are staged props (`fortHits` per stage; stomps reach them within the shock radius).
  Waves (pass 2, levels with an `army` / `tank` force, `ArmyWaveTuning`), by the wanted level: from 3, APCs (`Vehicle` model 'apc',
  `isApc`, sheet `apc`, armoured like the riot van: `vanStomps`, E shakes out the crew) pull up, unload a squad (rifles, a rocket)
  that flanks her like SWAT, and fire the auto-cannon while the gunner's aboard; at ALL OUT tanks roll in from the screen's
  edges, park in range and shell her. Wrecked APCs explode like tanks. Once the first APC or tank rolls in (registry `armyIn`), the police send no more cruisers or riot vans (those in play stay).
- Street's end (`systems/LevelEnd`, `LevelEndTuning`): `LevelDef.blocker` (`cars` / `police` / `army` / `drivein`, sheet `blocker`,
  `art/blocker.ts`, unmanned) walls off the street's right end; `World.end` (its x until it breaks, then `width`) is where
  people, traffic and forces stay. Walking into it early: she stops, says a `[id.blocked]` line and turns back. Goal met
  (% wrecked): CITY WRECKED!, the camera pans there, she drops in from the sky in front of it, police and army stand down (defense lines still standing fade away: `ArmySystem.withdraw`),
  the next touch bursts it (`fx.breach`: staggered blasts, a smoke cloud, the wreck smoking on; `LevelEndTuning.blasts` / `smoke` / `smokeLinger`); walking up to `LevelDef.setPiece` (a placeholder spot, test level) wins.
  Level 1 ends at the drive-in (`LevelDef.drivein`, `systems/DriveIn`, sheet `drivein` from `art/drivein.ts`, `DriveInTuning`): the big "PINES DRIVE-IN" sign is the gate
  (it topples when she bursts through), then the back of the screen, which she walks through (a short beat, `[id.drivein]` line); behind it the lot, parked cars (no taxis)
  walled in by the `drivein` blocker at its far end (it never breaks; `World.spawnEnd` keeps street traffic and people out of the lot). Then the lot panics: cars drive back and forth,
  bump (`crashHits`) and crash head-on (`TrafficSystem.wreck`), people pile out and run around in the lot; HUD `CARS LEFT` (registry `carsLeft`); all wrecked wins.
  `finale` levels have their centerpiece behind the blocker instead: level 2's hospital (`hospital` sheet, `art/hospital.ts`;
  staged, the radiology vault glows at stage 2; down: event `hospital` (patients flee, an isotope flask, a lab `Barrel` with
  `isotope`, tumbles out); chugging it: event `isotopes` (no Mega), won `CenterpieceTuning.isotopeWin` s later), level 3's chemical plant (won `CenterpieceTuning.floodWin` s
  after it bursts) and level 4's stadium (won when Stadium Snack, started a third of the way into the stampede, is over).
- Dev HUD (`systems/DevHud`, the period key cycles page 1 / page 2 / off, saved in localStorage; registry `devPage` / `devHud`,
  drawn green on dark panels by UIScene): page 1 the giant (position, size, HP, action, anim, flags), her attack values and
  stats, the building behind her (outlined in the world: tiles, HP, occupants, mini-game) and the police (heat, cruisers,
  officers, fear, shots); page 2 the level (% wrecked, storeys, kills, combo), the street (people by state, cars, next
  mini-game, set-piece stage), performance and the cheat keys. Read-only; add a line there when a new system wants watching.
- Dev cheats (numpad, or hold comma + the number row, `GameScene`): 1 god mode, 2 kill everyone and blow up the buildings on screen, 3 win the mini-game (`MiniGame.cheatWin`), 4 fill the super, 5 mega mutation (lab barrel), 6 cycle the forced quirk (`quirkDebug.force`), 7 the level's goal (with a blocker; again: win the level), 8 wanted level +1 (`PoliceSystem.cheatStep`; past 4 back to 0 and `frozen` until pressed again).
- Character dialogue lives in `src/content/lines.txt` (`[id.kind]` sections, user-editable); the results screen's "<GIANT> <VERB> <CITY>" picks a verb from `src/content/verbs.txt`.
- Ticker text lives in `src/content/news.txt` (user-editable); push events with
  `News.breaking(registry, section)`.
- Text comes in three tiers (see `?styles`): small (1x, 2x) the Micro 5 bitmap fonts below; large (3x and up: comment popups,
  the giant's name (4 px, her colour: select screen, game over), the game over score (3), buttons, the splash title) VT323 via `largeLabel(scene, text, px, colour)` (`art/shout.ts`,
  `LARGE_FONT`; `px` canvas pixels per font pixel, sizes on its 11.1 grid, made at canvas resolution and drawn at `1 / RES` (in the
  world `1 / RES / zoom`), so every font pixel is whole canvas pixels; bold, 1 game px ink outline); display (shout plates, the red band) Anton.
  Don't add other fonts or scale the bitmap fonts past 2x.
- Bitmap fonts (`art/font.ts`: Micro 5's letters, Google Fonts / SIL OFL, read off its 5 px grid into `MICRO`; variable-width,
  `fontAdvance`; `drawText` for signs painted into sprites keeps the fixed 3x5 glyphs): `font` (white, ink outline), `fontInk` (ink, no outline: speech
  bubbles), `fontPlain` (white, no outline: tint it; small labels such as the campaign map).
  Menu buttons: `systems/UiButton` (`ui/buttons.png`, sheet `buttons`, 168x44 cells: primary red / default steel x normal, selected, pressed; drawn at `BUTTON_SCALE` 0.5, still 1:1 on the RES 2 canvas),
  labels in the large tier (`largeLabel`, 2 px); the title screen uses them (up / down or hover selects, Enter / click presses).
  Back / Proceed: `systems/NavHints` (`navHints(scene, { back, next, lift })`, `public/ui/nav.png`: the Back arrow and the Proceed icon at half size)
  puts the Back icon + [ESC] (`font`) in the lower left and the Proceed icon + [ENTER] in the lower right of every menu screen (select, map, results,
  game over (lifted above the ticker), end); clicking one does what its key does.
  Sound button: `soundToggle(scene)` (`systems/SoundToggle`, `public/ui/sound.png`: speaker on / muted, 36x36 each at a quarter size) in the top left corner of the menu screens (title, select, map, results, game over, end); click or M mutes / unmutes everything (`key: false` over a level, whose HUD owns M).
  Panels: `panel(scene, x, y, w, h, kind)` (`systems/Panel`, `public/ui/panels.png` at half size: 8 frame tiles + fill per style;
  `high` with hazard stripes for the flashy ones (select info, results, game over, end), `default` plain (map info, controls);
  keep content `PANEL_INSET` in from the edge). The line under a shout plate (results, end, cutscene title cards) goes on a small dark backplate: `subtitle(scene, x, y, text, colour)` (`systems/Panel`).
  Screen transitions: `wipe(scene, fn)` (`scenes/WipeScene`, launched by Boot, always on top): ink bands with red ends slide in
  from the left (staggered, a slanted edge), `fn` switches scenes underneath, the bands slide off to the right. Use it for
  every menu screen switch (and Esc out of a level).
  The big red band (`UIScene.bigBanner`: the `public/ui/banner.png` ribbon, its middle stretched to the text) is Anton without the ink outline (30 / 24 / 18 px, a step down until it fits), via `makeLabel(…, SHOUT_FONT, false, false)`.
- Stomps (F) damage the lowest storeys next to the foot (`StompTuning`); suburb houses come down after
  `StompTuning.houseStomps` stomps and their tiles have `BuildingTuning.houseHp` of the normal HP.
- Every colour comes from `Palette`. Don't introduce hex literals elsewhere.

### Replacing placeholder art with Aseprite sprites
1. Export a fixed-grid sheet (no trim) with frames in the order of that sheet's `frames`
   array in `src/assets/manifest.ts`.
2. Put it in `public/sprites/` and set `url: 'sprites/<name>.png'` on the sheet entry.
3. Nothing else changes: code uses `Assets.frame(sheet, name)` and anim keys.
A sheet wider than her frame (Fernanda's `punch.png`) keeps her body centred: the extra width is split evenly on both sides.
Anim frames may borrow from another sheet with `'sheet:frame'` (used by Maxine, whose
missing actions reuse flex/pickup/walk frames; `flex.png` is the arm-flex sheet, `idle.png`
the real idle, `stance.png` an idle fidget, `laugh.png` her cutscene laugh, `facepalm.png` a lost mini-game; Maxine's, Jasiri's and Fernanda's `kick.png` is their low punch (`<anim>_smash`, timing `CharacterDef.lowHit`); Maxine's and Jasiri's `jump.png` are 16-frame jump sequences, cut into jump / fall / land in the
manifest, the land anim playing out after a landing; Maxine, Jasiri and Kabira have their own `stomp.png`; `CharacterDef.stompHit` times the foot coming down). A `<anim>_crouch` anim, if defined, is her crouch (S held on the ground, standing still; Maxine's and Jasiri's: pick-up frame 2). A `<anim>_stomp_quick` anim, if defined, is the mini-game stomp (`Monster.minigameStomp`: the foot comes down on the key; Jasiri's). A `<anim>_fidget` anim, if defined, plays now and then while idle; a `<anim>_facepalm` anim, if defined, plays when a mini-game is lost (`MiniGame.defeat()`). User-supplied character sprites
(`public/sprites/maxine/`, `jasiri/`, `ruoqiang/`, `kabira/`, `fernanda/`, `monika/`) keep their own colours (a `<anim>_death` anim, if
defined, replaces the stiff keel-over on death); measure each
sheet's feet line and body centre and set `feetY` / `centerX` in `characters.ts`; the palette rule covers our art.
Particle sheet frames in the "tintable" group must be drawn white (they're tinted at runtime).
Building tiles, debris, cars, bus (all states), hot dog cart, ice cream truck, the rooftop bar's furniture (`props/skybar.png`), the street clutter (`props/clutter.png`), the centerpieces (`props/centerpiece.png`, `props/chemplant.png`, `props/stadium.png`), Lunch Break's office set with the tongue and teeth (`props/office.png`) and the subway entrance, the civilians / officers (`people/civs.png`, a row per look: civ0-4, cop, SWAT; `SheetAsset.startFrame` cuts each row), the particles and Fernanda's pop head (`effects/`) are user-editable PNGs
(`public/sprites/buildings|vehicles|props|people|effects/`, layout in `docs/SPRITES.md`); their code painters
are only a fallback. When adding frames to one of those sheets, append them and extend the
PNG too (regenerate `docs/sprite-guides/`).

## Design pillars (keep every change consistent with these)
1. **Destruction must feel juicy**: hit-stop (2–4 frames, `HitStop.trigger`), screen shake
   (`CameraFx.shake`, trauma 0..1), squash-and-stretch (`Monster.squash`), lots of particles.
2. **Comical, not grim**: cartoon splats, an excessive amount of cartoony blood, bones,
   squished tiny people, panicking civilians, exaggerated reactions, comic-book word popups.
   Interactions with the tinies: squash underfoot, pick up, eat, throw, squish; stomp
   vehicles; punch buildings.
3. **Readable at low resolution**: strong silhouettes (ink outlines), limited 32-colour
   palette (`src/config/palette.ts`), integer pixels everywhere.

## Scope
Open work lives on the Trello board "Forty Feet Fury DEV" (https://trello.com/b/QP5u4Now/forty-feet-fury-dev; `TODO.md` only points there):
the Backlog's order is the priority; move a card to In progress when starting it and to Playtest once deployed (the user moves cards to Done).
Milestone 1 (+ M1.1 bigger city, M1.2 giants & traffic, M1.3 supers/growth/climbing, M1.4 stomp/combo/sound/mini-games) is implemented (see DESIGN.md). M2 (campaign) is in progress: levels, map, results, end screen and cutscene structure, suburb buildings and street clutter are in; next are the level 1 tutorial and tuning levels 2-4. Opposing forces are under way: police are in; SWAT and the army are next. Don't build beyond the current milestone
unless asked.

## Testing
No unit-test suite yet. Verify with `npm run build`, then play `npm run dev`. In dev
builds `window.game` is exposed, which makes Playwright playtests easy
(`game.scene.getScene('Game').monster`, `.destruction`, `.crowd`, `.traffic`). F1 toggles an FPS /
particle-count readout.
