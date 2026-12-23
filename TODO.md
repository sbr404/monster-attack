# TODO (art, audio, game)

Checklist of everything that is still placeholder or borrowed. Tick items off as real
art lands. How to drop a sheet in: see "Replacing placeholder art" in `CLAUDE.md`
(export a fixed grid, no trim, frames in the order listed here, put the PNG in
`public/sprites/…`, set `url:` on the sheet in `src/assets/manifest.ts`).
Run `npm run dev` and open `http://localhost:5173/?art` to see every sheet as the game
currently draws it.

Frame sizes: **Maxine 128x128**, **Jasiri 64x117** (keep each character's feet line and
body centre the same on every sheet). Facing right.

## Characters

### Maxine (`public/sprites/maxine/`)
Done: walk (8), idle (8), run (16), flex (8), stance (8, idle fidget), pickup (8), jump (16: take-off / fall / land), kick (16, the low punch), stomp (9), tear (13), death (16),
laugh (13, cutscenes), facepalm (14, a lost mini-game), face, reaction faces (cackle, growl, laugh, shout, snarl), mouth, fist + arm, flag. MVP-approved: jump, land, hurt, super (Titan Stampede),
eat, squeeze, hold / reach, drink (flex frames).

- [ ] **punch** 3–4 frames (now: flex f7, f0, f0, f1)
- [ ] **climb** 4–6 (climbing is switched off for now, `MonsterTuning.climb`)

### Jasiri (`public/sprites/jasiri/`)
Done: walk (8), idle (12), run (16), taunt (16, also laugh / victory), eat (8), pickup (8), stomp (8), kick (16, the low punch), death (16),
facepalm (8), face, reaction faces (laugh, grin, angry: shout / scream / gasp), mouth, fist + arm, flag. MVP-approved: jump / fall / land, hurt, throw,
super (Power Surge), squeeze (eat f1 / f2), drink (eat f2–f6), hold / reach (idle f0).

- [ ] **punch** 3–4 (now: idle f2, f0, f0, f1)
- [ ] **climb** 4–6 (climbing is switched off for now, `MonsterTuning.climb`)

### All giants
- [ ] **cropped frames**: go through every giant's sheets for art cut off at the cell's edge and re-export with room.
  Known (Jasiri, 64x117 cells; top edge, or the left one where noted): `eat.png` all 8; `idle.png` f0–f3 (f2, f3 also left);
  `run.png` f0–f2, f6, f11, f12; `walk.png` f0, f3, f4, f7; `taunt.png` f0, f7, f8, f15; `stomp.png` f0, f1, f7;
  `pickup.png` f0, f7; `jump.png` f0, f8; `death.png` f0, f1; `facepalm.png` f0; `kick.png` f0, f1, f14, f15
- Stomps may be put together from a giant's existing frames (no stomp sheet needed).
- Runs: a giant without a run sheet sprints on her walk, sped up (`MonsterTuning.sprintMul`).
- [x] a chibi for the campaign map (`public/sprites/<id>/chibi.png`, all six giants)

### V2 (later)
- [ ] improved animations for both primary giants (everything MVP-approved above)

## Later: the other giants (primary giants first)

#### Ruòqiáng (128x128 frames, facing right, feet at y=124, body centre x=62)
- [ ] death animation (`death.png`, then a `ruoqiang_death` anim; now the stiff keel-over)
Done: idle, walk, pickup (8; also the crouch), jump (8, placeholder: jump / fall / land). Add the rest like Maxine's/Jasiri's and point the `ruoqiang_*` anims in `manifest.ts` at them.
Done: idle (1), walk (8), eat (8, `mouth.png`; also her squeeze, drink, chew, fidget), face, close-up fist + arm, flag,
reaction faces (gloat: sneer / grin, happy: grin, angry: shout / annoyed / shocked / sad).
- [ ] **pickup** (then set `hasPickup`; now: walk frames)
- [ ] idle loop, punch, low punch, throw, climb, jump/fall/land, hurt, victory,
  super "Deep Breath" (inhale pose, cheeks/chest swelling, gulp)

#### Fernanda (`public/sprites/fernanda/`, 70x124, feet at y=122, body centre x=33)
Done: idle (1), walk (15), eat (8; also her squeeze and the bubble's bite), punch (8, 96 wide), bubble (9), face,
close-up fist + arm, flag, reaction faces (gloat, cackle, laugh, shout), mouth close-up, pickup (8; also the crouch;
her hand only reaches her thighs, the grab starts there), jump (8: jump / fall / land), death (16), fidget (8, a hair flick).
Placeholder: kick (14, spin kick as the low punch; temporary).
- [ ] hurt, reach/hold, drink, throw, climb (borrow walk / idle frames now), super "Samba Stampede" (now: walk)

#### Kabira (hidden for now, `CharacterDef.hidden`)
Done: idle (12), walk (12; also the sprint), stomp (8), jump (8: jump / fall / land), punch (8), eat (8; also squeeze and drink), death (8),
pickup (8; also the crouch), super (16: BELLY FLOP!, `FlopTuning`), flag, face, reaction faces (laugh, grin, smile).
Placeholders: low hit (a knee strike from the stomp's knee-up frames), hurt (death f1), climb (walk frames).
- [ ] the rest (a real kick, hold, hurt, victory); fist; hand points (`hands`, `handFrames`) for the new art
- [ ] playtest the belly flop (timing in `superAttack.seq`, wave speed, flash)
- [x] so heavy her walk breaks the street (`CharacterDef.heavy`, `HeavyTuning`: prints and cracks, squish and knock-down, cars hop, props fall, windows rattle out)
- [ ] heavy footfalls: playtest and tune `HeavyTuning`

#### Monika (hidden, from Austria; 96x152, feet at y=147, body centre x=44; the tallest at 144 px)
Done: idle (8), walk (12), pickup (12), eat (11; also her squeeze and drink), jump (8, placeholder: jump / fall / land), kick (8, placeholder: the low punch), punch (8, placeholder; also her throw), stomp (kick frames), hold (idle frames; hand points per frame), face (smile), reaction faces (grin + face = gloat / happy; pained.png unused; shout + scream = angry), mouth strip, flag. Placeholder stats, bio and lines (`monika` sections).
- [ ] final death animation (`death.png`: 16 frames 128x152, preliminary art in)
- [ ] the final jump, kick and punch; the rest (hurt, victory, climb; they show the idle now); fist (borrows Maxine's)
- [x] quirks: tug (bites a tiny and pulls until it rips, eat.png f7 / f8, `CharacterDef.tug`, `QuirkTuning.tug*`) and bubble (Fernanda's)

#### More secret giants
- [ ] Project FUTA
- [ ] Animal head

## Mini-games
- [ ] **Apartment Squish**: a pointing hand + fingertip per giant (`CharacterDef.poke`; everyone uses the shared
  `public/sprites/hands/point.png` / `finger.png` for now)
- [ ] Apartment Squish: repaint `public/sprites/apartment/room.png` (hole = transparent) and `furniture.png` (see `docs/SPRITES.md`)
- [ ] Apartment Squish: rework, then put it back in levels 1 and 2 (`LevelDef.apartments`; only in the test level for now)
- [ ] campaign map background (`MAP_IMAGE` = `public/ui/map.png`, placeholder in; final art, then move the nodes)
- [x] campaign map: each giant's chibi stands on the current level node (`CharacterDef.chibi`, drawn at half size, `MapTuning`)

- [x] **El Train** art: repaint the placeholders in `public/sprites/eltrain/` (side car, broken fittings, station + street cars, inside view, fallback mouth)
- [x] El Train: mouth close-up (`CharacterDef.mouth`) for Ruòqiáng
- [x] Chewing portraits: the El Train mouth strips (`mouth_<id>`) chew in the eating-streak reaction (open / chomp); giants without one (Kabira, Monika) get their happy face
- [x] the chewing close-up in Lunch Break's bite too (`LunchTuning.chews` / `chewMs`)
- [x] art: hot dog cart and ice cream truck, Sky High Bar furniture, Lunch Break office set (tongue, teeth)
- [x] El Train: per-giant side hands (`hands/side.png`: light, dark, Fernanda, Ruòqiáng)

## People & vehicles
Buildings, vehicles and the subway are now PNG files you can repaint: see `docs/SPRITES.md`.

- [x] **civilians** `public/sprites/people/civs.png` (one sheet: 5 civilians, cop, SWAT; 8x12, frames: `walk0 walk1 panic0 panic1 held0 held1 fall flat cower0 cower1 aim0 aim1 headless`)
- [x] **cars** `public/sprites/vehicles/cars.png`, 32x16 per frame: 4 colour rows of two cars + shared wrecks
  (`sedan wagon flat crumpled` / `van compact …` / `pickup suv …` / `taxi cab …`)
- [ ] cars: optional wheel / bounce frames (driving cars just bob 1px now, a raised copy of the sheet)
- [x] **bus** `public/sprites/vehicles/bus.png`, 72x24: 8 rows, one per squished-parts combination (`m0` … `m7`)
- [x] **bent bus** `public/sprites/vehicles/bus_bent.png`, 44x22 (picked-up state)
- [x] **wrung bus** `public/sprites/vehicles/bus_wrung.png`, 27x23

## Props & world

- [x] **subway entrance** `public/sprites/props/subway.png`, 48x32: `intact`, `wrecked`
- [x] **street clutter** `public/sprites/props/clutter.png`, 16x40, 2 columns: pine, fence, postbox, lamp, mailbox, trash, hydrant, bench (standing / knocked over)
- [ ] **building tiles** `public/sprites/buildings/tiles.png`, 8x8, styles `brick concrete office` (intact / cracked /
  crumbling, windows, doors, roof, interiors, stains)
- [ ] **debris chunks** `public/sprites/buildings/debris.png`, 16x16: `brick0 brick1 concrete0 concrete1 office0 office1`
- [x] **street damage** `public/sprites/effects/streetdamage.png` 48x20: `crack0 crack1 print crater craterBig patch` (user art; drawn on the street, origin top centre)
- [x] **keycaps** `keys` 32x14: `cap capDown wide wideDown tick` (the HUD writes the letter on top)
- [ ] **sky** 384x216, **skylineFar** / **skylineNear** 192x110, **street** 32x20
- [ ] **splash screen art**: the boot screen (`scenes/SplashScene`) is code-drawn text and colour bars; proper assets later
- [x] **parallax backgrounds** (street): sky, clouds, far and near skyline per level (`config/backdrops.ts`)
- [ ] **backdrop art per level**: `public/sprites/backdrop/level<N>/{sky,clouds,far,near}.png` (docs/SPRITES.md); placeholders now
- [ ] **menu parallax**: split `ui/title/bg.png` into layers (sky, far city, near city, street) that drift on the title and select screens
- [ ] building style: civic
- [ ] building style: industrial
- [ ] **UI**: HP bar (`hpFrame hpFill hpFillLow`, 72 wide), speech bubble (`box tail`),
  fonts `font` / `fontInk`

## Effects (`public/sprites/effects/particles.png`, 8x8 cells)
- [x] Fernanda's pop head `public/sprites/effects/bighead.png` (15x15: `head0 head1 head2`)
Tintable frames must be drawn **white**.
- [x] tintable: `px1 px2 chunk3 chunk4 shard dust3 dust5 dust7 dust9 splatS splatM splatL drop spark`
- [x] coloured: `gibHead gibArm gibLeg gibTorso bone skull eyeball`
- [x] tiny people: `tiny0 tiny1 tiny2 tiny3 tiny4`, `flatPerson`
- [x] vehicle bits: `wheel panel tread`
- [ ] **comic words** sheet (SPLAT!, SQUISH!, CRUNCH!, *STOMP*, WHOOSH, GLUG!, PERFECT!, …):
  today they're bitmap-font text in `Popups.word`
- [ ] stomp **shock ring / dust wave** sprite (now particles)
- [ ] **combo banners** (KILLING SPREE! … EXTINCTION EVENT!) as art (now font text)

 (all synthesised in `src/systems/audio/synth.ts` today)
To replace one with a recording: load the file in Boot and play it under the same key.
- [ ] `swing woosh punch jump land stomp boom power`
- [ ] `chomp glug splat squish scream crunch crumble glass rumble honk`
- [ ] mini-game: `tick perfect good miss fanfare`, menu: `select`
- [ ] **music**: title, rampage loop, mini-game loop (none yet)

## Game (not art)
- [x] **Name**: Forty-Foot Fury (title screen, page title, docs; the repo / site stay `monster-attack`)
- [ ] **Campaign intro and outro**: a short story at the start of the campaign and after the last level (maybe a few
  still shots / panels with captions, before the map and before the end screen)
- [ ] **Stadium Snack: fine-tune** now that it is level 4's finale (pace, goal / escape counts, the clock, reflux,
  how many fans it starts after, how it feels coming out of the stampede)
- [ ] **Stadium Snack grab hand skin tones** for Ruòqiáng and Fernanda (`hands/grab.png`, `GRAB_HAND`: now only light / dark)
- [ ] **Exchange the placeholder props** introduced lately (exported from the code painters, paint over them): the hospital (`props/hospital.png`), the lab sheet with the isotope flask (`props/lab.png`), Stadium Snack's stands (`stomach/stands.png`)
- [x] **Monika's super attack**: ALPINE TWISTER! (`spin.png`; a twister drifting forward, buildings blown apart and flung)
- [ ] **Future level idea: the port with a luxury cruise ship** docked at the end (not planned yet; ideas to collect)
- [ ] **Future level idea: the festival parade** (not planned yet)
  - The street is a parade: marching bands, majorettes, decorated floats, confetti, and giant balloon animals /
    characters (original designs) floating above on ropes held by handlers. Huge cheering crowds line both sidewalks,
    with food stands (cotton candy, pretzels).
  - The giant shows up: the cheering turns to panic, handlers let go and the balloons drift off into the sky.
  - Stepping on the band makes funny sounds (tuba honk, trumpet squeak, cymbal crash, a drum BOOM on every stomp).
  - More ideas: grab a balloon by its rope and float up for a big jump (it pops with a whoosh and zips around);
    pop balloon characters by punching or squeezing them (they deflate, flying wildly); pick up a float and throw it;
    the candy thrown from floats heals her a little; confetti cannons and fireworks go off when floats are wrecked;
    tinies in mascot costumes; a TV crane / news blimp covering the parade (ticker lines); a balloon caught in her hair.
  - Possible finale or mini-game: "Parade Popper", pop the giant balloon characters before they float away.
  - Mini-game idea, "Band Says" (decided scene): she picks up a float and holds it at eye level; a large band stands
    on it, shivering and frozen in fear. The sections "blurt" out their sounds in a seemingly random order (a short
    melody, e.g. brass, brass, drums, tuba); she repeats it by squishing members of the right section with her finger,
    in order, with A / D / J / K (one key per section). Each squish plays its note; each round adds a note; a wrong
    section or a timeout is a sour note (the band laughs, she facepalms). After about 3 rounds the remaining band
    members panic and try to flee, but she folds the float up, squishing everyone: one final loud chord (all sections
    squished at once), then she drops the wreck.
- [ ] **hand-view**: a framed comic close-up panel (lower right; reaction faces own the lower left) that slides in
  while she holds something (tiny, car, barrel): her close-up fist (`CharacterDef.fist`) with it at 2–3x, the tiny
  struggling; squeezes, quirks and eats play out in it (squish + blood + a word, or the fist lifts out for the bite), then
  it slides out. Art: a few grip poses per giant (open / closed / squeeze), else squash-and-stretch on the fist
- [x] mini-game buildings take reduced damage from super attacks (battered, storeys stay: `DestructionSystem.superHit`)
- [x] "giga camera": zoomed out, the view drops so the whole street shows above the news ticker (`CameraFx.streetDrop`)
- [x] Mega walks over riot vans and SWAT (flattens them); tanks the same once the army is in
- [x] Giga Giant easter egg: a second barrel while Mega (8x, slow motion, every step flattens the screen); maybe her own art later
- [x] a "NEW:" mini-game card goes away when its building is wrecked before she plays it
- [x] level 1 tutorial: hand-placed street (`LevelDef.layout`), popups with keycaps (`LevelDef.tutorial`, `content/tutorial.txt`)
- [x] level 1 re-laid out around 8 popups (walk, stomp, grab, sprint, cars, jump + slam, punch + eat, goal); empty start (`quietUntil`), traffic from the shops (`trafficFrom`, driving left)
- [ ] tutorial: playtest the trigger positions and texts
- [x] mini-game explainer cards (`<id>How` in tutorial.txt) after the NEW: popups
- [x] jump animations for Maxine and Jasiri; Jasiri's stomp
- [x] sprint build-up (hold SHIFT 2.5 s) and street damage (craters, cracks, footprints)
- [x] level 2 Fort Plaine hand-placed (homes, apartments, the square with the founder's statue, 2 garages, 2 sky bars, store-front mid-rises; no lab / subway)
- [x] level 3 Port Orleander (outskirts) hand-placed: mid-rises + sky bar, office towers + Lunch Break, garage, the square over
  the subway, the chemical plant, garage 2, the lab, towers + Lunch Break 2
- [x] chemical plant centerpiece: 3 damage stages, then the goo flood (people stuck, dissolving; the giant soaks up HP) (`GooFlood`, `CenterpieceTuning`)
- [x] level 4 The Capital hand-placed: downtown + subway plaza, El Train 1, government quarter, bar, towers + Lunch Break,
  lab, El Train 2, garage, the stadium finale (`finale`: won when the stampede is over, not by %)
- [x] civic building styles (`civicSand`, `civicGranite`, `civicTownHall`) for the level 4 government quarter; factory styles
  (`factoryBrick`, `factoryTin`, `factoryConcrete`) around level 3's chemical plant (placeholder tiles, user-editable)
- [x] level progression: a blocker at each street's end (cars / police / army, `systems/LevelEnd`), her line and turn
  back before the goal; goal met: camera pan, drop-in, burst through, walk to the set piece (level 4: the stadium)
- [x] level 3's set piece: the chemical plant behind the blockade (factory district moved to the street's end; won 3 s into the flood)
- [x] level 2's set piece: the hospital behind the police barricade; wrecked, it coughs up an isotope flask; chug it to win
- [ ] level 1's set piece (placeholder: `LevelDef.setPiece` is just a spot that ends the level)
- [x] blocker art (`props/blocker.png`)
- [ ] blocker: maybe damage stages
- [ ] stadium stampede: tune `StadiumTuning` (1,000 fans, each counted as 10)
- [ ] **Stadium Snack** mini-game (the level 4 finale): she stomps the stadium, the fans flood out, she stomps a few, then
  kneels / crouches and it starts. Split screen: left, her face (mouth strip) over the crowd, the player's fist stuffing
  handfuls of tinies into her mouth like popcorn; right, a side view of her stomach (middle of the road: not anatomical,
  not too cartoony) filling with green acid, tinies dropping in from above, the acid sloshing (El Train's pool physics)
  and dissolving them (the goo flood's dissolve), bones / skulls bobbing up. Mashing keeps the acid up as dissolving uses
  it; too much food over too little acid jams the stuffing (burp, gore). Timer; win = a huge burp, loss = indigestion
  facepalm. Score: fans dissolved (ties into FANS LEFT). Buttons not decided yet (stuff / mash). Art: stomach set,
  acid surface / bubbles, stuffing fist (or the close-up fist + civ sprites)
  - [x] Flow: in level 4 it starts a third of the way into the stampede and ends the level when it's done (won or lost:
    the level's victory plays, no mini-game ending of its own).
  - [x] **Step 2, the stadium half: prototype in** (`minigames/SnackStands.ts`: stands, crowd patches, WASD hand, E grab,
    bite, delayed swallow; escapes and win / lose). Next: playtest and tune; real art (stands, a hovering / grabbing hand from
    above per giant, crowd sprites); hook it into the level 4 stampede and FANS LEFT.
  - [x] **Step 1, the stomach alone: prototype in** (`minigames/StadiumSnack.ts`, the SNACK marker in the test level, `StomachTuning`); playtest and tune. Not done yet: splash droplets, sleeping bodies, contraction frames. The plan was:
    - `minigames/StadiumSnack.ts`, started in the test level with F at a temporary marker; the stomach set full-screen
      for now (the right half later). Art: `public/sprites/stomach/stomach.png` (96x96, drawn 2x on a dark backdrop).
      Boundaries: `docs/sprite-guides/stomach-boundaries.svg` (viewBox = the PNG's pixels): black path = inner wall
      (flatten the béziers to a ~60-point polygon; close it off at the gullet and the tail so nothing slips out), red
      line (51,24)→(57,28) = entry point and direction of the tinies, green line y 75.5 (x 40-64) = lowest acid level.
    - Controls: mash **A** = feed a gulp of 30 tinies (a few at a time down the entry line); mash **F** = raise the acid.
      The acid drains faster the more undigested tinies are in the stomach.
    - Acid: volume → level through a precomputed area-by-height table of the wall polygon; the surface is a spring
      height field (like El Train's blood pool), sloshing, splash droplets via the particle system, dipped where tinies land.
    - Tinies: the street civilians at 1x (`people/civs.png`, 8x12, all looks incl. cop / SWAT): `fall` / `held0/1` while
      dropping in, `panic0/1` floating, tinted greener while dissolving, `flat` (or `fall` on its side) once dead. Each is a
      small circle: custom verlet solver (no Matter), walls + each other via a grid, a few passes, speed capped; buoyant
      below the acid surface (bob with the waves); dead ones are heavier, sink and pile on the bottom; settled bodies
      sleep until the stomach moves or something lands on them. Expect some overlap in the pile (fine, cartoony).
    - Dead ones then pop very cartoonishly into skulls and bones (El Train scraps `elScraps`: skull / bone), which bob up
      and fade out, freeing room.
    - Stomach motion: a semi-rhythmic sway / bob from her movement; the picture moves by whole pixels only, the physics
      gets it as inertial forces (that's what sloshes acid and bodies). Later: drawn contraction frames (2-3) swapped in.
    - Tuning `StomachTuning` in `config/minigames.ts` (gulp 30, acid per mash, drain per undigested tiny, dissolve /
      bone times, sway); update CLAUDE.md, SPRITES.md.
  - Later steps: the stuffing half (face + fist), timer, jam / burp, win / loss, the level 4 hookup, FANS LEFT.
- [x] centerpiece art (`props/centerpiece.png`, `props/chemplant.png`, `props/stadium.png`; done)
- [ ] animated backgrounds
- [x] finale prop: the football stadium at the end of level 4, destroyed in stages like the chemical plant; 10,000 fans pour out
- [ ] sandbox mode: no failing or dying, in the levels or the mini-games
- [x] character select screen between Title and Map: line-up, framed face, stat stars, bio (`SelectScene`)
- [x] country flags on the select-screen portraits (US, Kenya, Brazil, China, Canada)
- [x] walk speed +20% for every giant (`StatTuning.walkSpeed`)
- [x] climbing switched off for now (`MonsterTuning.climb`)
- [x] per-quirk lines (`[id.quirk.<kind>]` in `lines.txt`)
- [x] stats (power, speed, jump, toughness, appetite) build each giant's tuning (`StatTuning`); bios in `content/bios.txt`
- [x] bios written (`content/bios.txt`; the bitmap fonts now have the en and em dash)
- [ ] balance the giants' stars
- [x] El Train finger squisher (level 4 + test level): two side-cut cars (A / D push the finger in and out, the car tilts with it), finale
  shaking the last car over her mouth (WASD), the win squeezes the train
- [ ] El Train: playtest and tune (`ElTrainTuning`)
- [x] opposing forces, step 1: police (`systems/PoliceSystem`): wanted stars, black-and-white cruisers, officers who shoot
  and lose their nerve after too many kills near them (`PoliceTuning`)
- [x] dev HUD (period key): giant, attacks, building, police; level, street, performance, cheats
- [x] police in waves: wanted 1-4 at 10 / 33 / 66 / 75% destroyed, 2 / 8 / 12 / endless cruisers, quiet between waves
- [x] police art repainted (`vehicles/police.png` cruiser, `ui/wanted.png` stars, officer row `civ5`)
- [ ] police: playtest and tune `PoliceTuning`
- [x] SWAT (levels 3-4 and the test street): riot vans on top of the police waves (1 / 2 / endless from wanted 2), roof
  turret, armoured (stomps to flatten by power: 1 at 5 stars, 2 at 3-4, 3 at 1-2; eating shakes the driver and gunner out
  into her mouth, then it throws harder than a car); black SWAT officers with helmets and rifles, not squished by walking,
  flank her on both sides, fire bursts, braver (`SwatTuning`)
- [x] SWAT art repainted (`vehicles/riot.png` van, SWAT officer row `civ6`)
- [ ] SWAT: playtest and tune `SwatTuning`
- [x] SWAT van: left-facing frames (6 more cells appended to `riot.png`, same order), so "SWAT" isn't mirrored when it drives left
- [x] army pass 1: defense lines (`LevelDef.armyLines`: test street one, level 4 three) of gabion walls (block her until
  broken: low punch or stomp), sandbags, riflemen and rocket troops (`civ7`) and tanks lobbing shells (`systems/ArmySystem`,
  `systems/Projectiles`; misses blow up the street, buildings and tinies). Tanks: stomps by power, heavy to carry and throw,
  E shakes the crew out; a tank going up explodes. Clearing a line: LINE BROKEN! (`ArmyTuning`)
- [x] army pass 2: APC waves with auto-cannons that unload soldiers (wanted 3), tanks rolling in at ALL OUT
- [ ] army: tune level 4 in play (lines, waves, damage); (tank and APC sprites done)
- [ ] army waves: playtest (APCs from wanted 3: squad, cannon, stomps / shake; tanks at ALL OUT); levels 1-4, El Train, Monika and her super are tested
- [ ] army: playtest and tune `ArmyTuning`; (art done: tank, APC, bunker, ammo, soldiers)
- [x] defense lines use the user's bunker (`props/bunker.png`, whole / damaged)
- [ ] progression: a level's big set piece (chemical plant, stadium, …) at the far right end is locked until the
  city-destroyed threshold is cleared. Before that, reaching the far right: she says "I'M NOT DONE YET!" (or similar, a
  `lines.txt` section) and is pushed back. Once the threshold is cleared, the camera whips to the right end, the set
  piece opens up, she's teleported there and the final fight starts

- [ ] change the game's title, and create marketing materials
- [ ] finalize all texts (`src/content/*.txt`: lines, news, tutorial, bios, screams; cutscenes, level blurbs, HUD calls)
- [ ] cutscenes: check them all in play (every level's intro / outro, every giant; skipping with Enter)
- [ ] cutscenes: write and stage the intro / outro scripts for every level (`content/cutscenes.ts`); level 1's intro is in
  (walk-in, pose, lines `[id.intro1a-d]` for Maxine, Jasiri, Fernanda, Ruòqiáng; Monika and Kabira say nothing yet)
- [ ] once we hit MVP: go over the code and refactor
- [ ] new quirks / gags (from the brainstorm; assign to giants):
  - [x] bubble gum (Fernanda, `bubble.png`): she chews a tiny, blows a bubble, it bursts into gore
  - [ ] bubble gum: she licks the gibs off her face afterwards (needs a lick anim)
  - [x] tear (Maxine, `tear.png`): one tiny gripped in both hands, stretched, torn in two (SPLOORT!)
  - [ ] wishbone: two tinies held at once, pulled apart; the big half wins, she makes a wish (speech bubble)
  - [ ] juice box: a straw (flagpole) into a tiny, sucked flat with a crumple (needs custom animations)
  - [ ] spit-take: she bites, pulls a face and spits it out like a shotgun blast through a row of tinies (bad-taste uniforms like cops: "TASTES LIKE DONUTS")
  - [ ] grape stomp: rapid stomps on a crowd build up a pool
  - [ ] butt drop: she plops down on a crowd (big squash, a seat-shaped crater), a flat tiny stuck to her behind; she peels it off and flicks it away
- [x] the big red band's text is now VT323, one pixel bolder on a ribbon (`public/ui/banner.png`)
- [x] small text in Micro 5 (variable-width bitmap fonts)
- [ ] check font styles: streamline the shouts and banners (shout plate, red band, title card, judge, comments; maybe
  mini-game calls and fails as comments)
