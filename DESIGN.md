# Forty-Foot Fury — Design

## Concept
You are a giant, picked on the title screen (Left/Right): **Maxine**, a 50-foot
bodybuilder with a pink undercut (default), **Jasiri**, a 50-foot powerlifter with an
afro, or **Ruòqiáng**, a long-haired brawler in a red two-piece (shown as RUOQIANG: the
pixel font has no accents). Either way you are *hungry*. Stomp down one city street, punch buildings into rubble, climb
them, flatten traffic and snack on the tiny screaming citizens. Your hunger never stops
draining your HP: the only cure is eating people. Score comes from destruction and
carnage.

Tone: Saturday-morning cartoon meets splatter gag. Everything is exaggerated — words
like **SPLAT!** and **CHOMP!** pop up, blood comes out by the bucket in bright cartoon red,
bones and skulls bounce down the street, people panic with their arms in the air.
Never grim, never realistic.

## Controls
| Key | Action |
| --- | --- |
| A / D (arrows) | Move; hold Shift to run |
| Space | Jump (hold for higher); with A/D held it's a leap in that direction. Every landing stomps; dropping onto a roof caves its top storeys in |
| S in mid-air | Ground slam: drop straight down; the landing hits harder and wider and flings people |
| W / S (Up / Down) | Climb any facade you stand in front of (wriggle placeholder); mantle onto the roof at the top; Space leaps off |
| Alt / K | Punch in the facing direction |
| S + Alt (or K) | Low smash in front / smash down into a roof |
| E / J | Grab the nearest person or car in front of you (or a part-squished bus) |
| E / J holding | Eat a person / squeeze a car / drink a bus (all heal); a squeezed-out wreck is dropped |
| R / U holding | Throw it |
| F / L | Stomp: WHOOSH, STOMP!, people underfoot flattened, the rest flung away |
| Q (when charged) | Super attack (per character) |
| G + 1..9, 0 | Growth level (1 = normal, 0 = level 10 = exactly twice her size) |
| M | Sound on / off |
| Esc | Back to the title screen |
| Enter | Start / restart |
| F1 | FPS / particle debug readout |

Punch is on Alt (Ctrl+W could close the tab). The game blocks the browser's own Alt
behaviour (menu focus, Alt+Left = Back, Alt+D/E/F) while it runs. Alt+F4 / Alt+Tab
belong to the OS and can't be blocked; K is an alternative punch key.
Right-hand set: J grab/eat/interact, K punch, L stomp, U throw.

## Systems (Milestone 1)
- **Buildings** are tile grids (8x8 tiles, 2 rows per floor). Tiles have HP and three
  visible damage states (intact → cracked → crumbling) before they're destroyed. When
  ≥50% of a floor is destroyed it collapses: debris, dust, a couple of Matter.js chunks,
  people flung out; every floor above drops one storey, landing with dust, shake and
  hit-stop, and the jolt cracks the floors at the seam (which can chain).
- **Monster**: walk, variable jump, punch, climb any intact facade, mantle onto roofs,
  heavy landings stomp roofs and squash nearby people, anything under his feet is
  squished. Hunger drains HP; eating heals.
- **Interiors & wall blood**: every facade tile has a room behind it (wallpaper, lamps,
  couches, TVs, plants) that shows through holes and crumbling tiles. Blood flying in
  front of a building sticks to the facade as stains, which fall with their storey.
- **People in holes**: a destroyed tile sometimes reveals someone standing in the hole,
  waving and screaming. Punching (or grabbing) them snatches them out; other people
  in the hole get mashed into the wallpaper. They may also leap out.
- **Civilians** wander, spot the monster and panic (run away, scream), fall out of
  smashed windows (a long fall is fatal), escape off the edges of the world. They can be
  squished, punched into gibs, grabbed, eaten, thrown and used as bowling balls.
- **Juice**: hit-stop, trauma-based integer screen shake, squash and stretch, pooled
  particles (thousands), blood decals that stay on the street, comic word popups.
- **Characters** (`src/config/characters.ts`): frame size, feet line, body box, hand
  points, reach boxes and tuning per giant. Maxine uses the user-supplied 128 px sheets
  (`public/sprites/maxine/`: walk, idle, pickup, portrait); she has no dedicated punch,
  jump, climb, squeeze, throw or hurt frames yet, so those anims borrow idle/pickup/walk
  frames (see `maxine_*` anims in the manifest). Her sprites use their own colours,
  outside the 32-colour palette.
- **Traffic** (`TrafficSystem`, `Vehicle`): 4 car models (sedan, compact, pickup, taxi)
  with 1–4 visible passengers, plus a packed bus (100–140 people). Cars drive both ways,
  brake and reverse in panic. Walking onto a car pancakes it (blood squirts from the
  passengers); a car (or person) that drives into a giant who is standing still just
  bumps her toes and backs off. The bus squishes in three parts (rear, middle, front),
  each a squirt of blood and a few dead; only when all three are flat does the huge
  blood wave, BUS-TED! and the full tally happen. Cars can be
  punched flying, picked up, squeezed in the fist and thrown; thrown wrecks smash
  facades, people and other cars. Wrecks fade after a while.
- **Bus juice**: once one part of the bus is squished it can be picked up. E then wrings
  it out over her mouth (a long squeeze with the fist at the face): a jet of blood into
  her mouth, GLUG!, every remaining passenger counts as eaten and she heals like eating
  100 people.
- **Buildings**: every collapsing storey kills 30–50 people inside. Thrown cars and
  people hit facades much harder (`ThrowTuning`).
- **Dialogue vs effects**: things the giant says (per-character `lines`) appear in a
  white speech bubble that follows her mouth (`Popups.say`); sound-effect words
  (SPLAT!, CRUNCH!) stay as free comic text. People held in the fist keep screaming.
- **Super attacks** (`superAttack.kind` per character, charged by kills, Q):
  Maxine *Titan Stampede* (dash): sprints a screen-length, levelling every building she
  runs through. Jasiri *Power Surge* (blast): laughs while swelling up, then a shock wave
  radiates from her body and flattens everything on screen as it passes. Ruòqiáng
  *Deep Breath* (inhale): a huge breath in. Wind streaks rush to her mouth, everyone on
  screen is yanked off their feet (or out of the windows) and flies into it, gusts burst
  windows and tear storeys off the nearest buildings, cars and buses are flung. Then one
  she chews the mouthful (hand at her lips, jaw working, wet crunches, bones spat out),
  then one GULP: everyone swallowed counts as eaten (HP, kills, score). Kabira *Belly Flop* (flop):
  a hop, a curl, belly first into the street: a nuclear-white flash, every window on screen bursts at once, a huge
  crater and a column of dust, and a shockwave rolls out both ways, vaporising people, flinging cars and levelling
  each building as it passes; she gets up with her pick-up frames.
- **Growth**: G + 1..9 / 0 sets the size level (10 steps up to 2x); `Monster.size` scales sprite, body, hands and
  reach boxes. The camera rises to keep the head on screen (also when climbing high).
- **Growth damage**: from G5 she damages buildings just by walking through them; from
  G8 she levels every building she passes (`growDamageLevel` / `growLevelLevel`).
- **Winning a city**: once 90% of the street is wrecked (`LevelTuning.winRatio`: storeys gone, plus 1% per 100 people killed up to 10%, `killsPerPercent` / `killCap`),
  the victory riff plays and a CITY FLATTENED! screen shows the score; Enter starts the next
  city (a new street layout; score and kill counts carry over). The HUD shows
  `CITY n: x% WRECKED`. Dying starts again from city 1.
- **Science lab**: one building per street is a white lab (green-glowing porthole windows,
  hazard-striped roof, LAB sign). Every 3 punches a radioactive barrel falls out onto the
  street (up to 3 per lab; a levelled lab coughs one up). Pick it up (E) and chug it (E):
  MEGA MUTATION, growth level 10 (2x) for 12 s, invulnerable, 1.5x speed, glowing green,
  then back to her previous size. Or throw it (R): it bursts and melts people nearby.
  Tuning: `LabTuning` in `config/game.ts`.
- **Bus states**: intact → bent (picked up: roof caved, heads packed in the windows) →
  wrung (drinking; the lower corner sits on her mouth).
- **Combo** (`ComboSystem`): kills within 3 s chain into COMBO xN (HUD, draining bar);
  tiers announce commentator banners (KILLING SPREE! … EXTINCTION EVENT!); a bonus is
  paid when the chain breaks.
- **Sound** (`src/systems/audio`): every effect is synthesised in code (Web Audio,
  rendered once to buffers, panned by world x). `Sfx.of(scene).play(key, {x})`. To use a
  recorded file instead, load it in Boot and play it under the same key.
- **Mini-games** (`src/minigames`): an `Interactable` in the world returns a `MiniGame`;
  `MiniGameRunner` locks the giant, zooms the camera (`CameraFx.focus`), shows letterbox
  bars and the title, and hands control back when `done`. `BeatTrack` is a reusable rhythm
  judge (perfect / good / miss, lives, accelerating beats). First one: **Rush Hour**:
  a flashing F! bubble appears when she can stomp an entrance. Stomping it sweeps
  people and cars out of shot, zooms in at a dutch angle with a lens effect (chromatic
  aberration + vignette), and plants her astride the stairs. Commuters dash out towards
  either foot, faster and faster: stomp each one (a whiff only costs a short stumble).
  A miss lets a crowd flood out unharmed; two misses = DERAILED. Survive and the final
  stomp implodes the line: huge banner, seconds of rumble, geysers of blood, bones and
  rubble, breaking news, then the camera pulls back for a victory pose.
  **Sky High Bar** (`RooftopBar` + `BarBrawl` + `SkyBarStage`): a rooftop bar on 3 short
  buildings she can reach from the street. F zooms in on a *set*: a fake roof spanning the
  close-up, flanked by two taller towers (fake `Building`s in `DestructionSystem.stage`: they
  take stains, cracks and collapses but hold nobody and score nothing); the real street
  behind is hidden. Her face looms behind the roof (portrait `face_<id>` from
  `CharacterDef.face`, else a crop of her idle frame), her fist hovers over random furniture
  with extras cowering under it. Runners burst out of the door in the middle, left or right,
  faster and faster: A/D aims, F smashes (extras and furniture under the fist get flattened
  too, for show). 12 squished → LAST CALL, F → CLOSING TIME: gore sprayed up the towers, the
  set roof and the real building both come down. 3 escapes (down the gaps) → tab unpaid.
  Then the set fades out while the camera pulls back.
  **Lunch Break** (`OfficeTower` + `LunchBreak`, art `art/office.ts`): the Happy Food Corp.
  tower (style `corp`: white/silver cladding, pale blue glass, a flickering pink neon sign on
  the roof), one near each of `LunchTuning.targets`. F in front of it cuts to a set: every
  pane blows in, in a wave from the middle, revealing a 5x4 grid of office rooms; her face
  (portrait) in the lower left corner.
  Office workers pop up from behind their desks; arrows/WASD move a tongue reticle room to
  room, F snaps her teeth shut over the room (upper row over the lower, both over the tiny): the tiny
  is crunched there and gore bursts out of her mouth on the portrait; an empty room just gets a clack. Fat guys count double. 8 points within 20 s (a countdown above the grid; every
  one that gets away makes the pop-ups quicker) → back on the street she reaches into the
  tower, grabs a squirming handful, stuffs it all in (blood everywhere), munches (the same
  squash-pulse chew as Ruòqiáng's inhale, `Monster.munch`), gulps (full HP and super), burps;
  then the tower collapses. Time up → BACK TO WORK (and a facepalm, if she has one).
  **Parking garage** (`Garage` + `ParkingGarage`, levels 3 and 4, art `art/garage.ts`): a
  concrete multi-storey car park (style `garage`: open decks, parked cars, a blue P sign).
  F in front of it: a close-up of the top deck, a fist over each half, cars parked and people
  running between them. The beat alternates left / right (A / D pads, a ring closing in):
  right key on the beat = 2 (PERFECT) or 1 (GOOD), anything else 0.5 and a short lock, so
  mashing is slower. 6 damage and the deck pancakes onto the one below (cars crunched, the
  camera steps down, the beat speeds up). Down to the ground floor: A+D together, the garage
  implodes and ~10 real wrecks fly out over the street. 20 s on the clock; time up → it stays.
  Every mini-game uses F only (`controls.mini`) and ends a win with the `victory` jingle
  (`MiniGame.victory()`). Combo shout-outs are muted while one runs.
  New
  mini-game = a `MiniGame` subclass + an `Interactable` that returns it.
- **News ticker**: a TV-news crawl along the bottom all game. Headlines and BREAKING
  items (subway, supers, growth, bus) live in `src/content/news.txt`: edit freely.
- **Super camera**: supers tilt the camera (dutch angle) with the lens effect for ~2.4 s.
- **City**: 3600 px street, ~33 buildings, ~170–200 people, up to 12 cars, 3 subway entrances.
- **HUD**: HP bar (flashes when low), rolling score, KILLED / EATEN counters. Start
  screen: character select + controls. Game over shows the totals.

## Milestones
- [x] **M1.2 — Giants & traffic**: character registry with Maxine (sprite sheets) and
  Ruòqiáng, ~120–150 civilians, cars and a packed bus (stomp, pick up, squeeze, throw),
  kill / eaten counters. M1.3: proper Maxine idle, WASD+Space/E/R/Q controls, landing
  stomps, three-part bus, speech bubbles, squeeze heals, Esc to menu, super attack and
  growth hooks.
- [x] **M1.1 — Bigger city**: ~15 procedurally laid-out buildings on a 2400 px street,
  ~60–85 civilians (some walk out of front doors), building interiors, blood stains on
  facades, people in punched holes that can be snatched.
- [x] **M1 — Prototype rampage**: procedural placeholder art + asset-loading layer for
  later Aseprite sheets; monster (walk, jump, punch L/R, climb); one street with 3+
  tile-grid buildings with per-tile HP, 3 damage states and floor-by-floor collapse;
  civilians that walk, panic, flee and can be grabbed and eaten; HP + score HUD;
  keyboard controls listed on a start screen; GitHub Pages deploy.
- [x] **M1.4 — Stomp, combos, sound, mini-games**: stomp move, combo counter and
  commentator banners, procedural SFX, mini-game framework + subway Rush Hour, growth
  damage, bent bus.
- [ ] **M2 — Traffic & stomping**: mostly done in M1.2; still open: trucks, traffic
  lights, cars swerving around each other.
- [ ] **M3 — Resistance**: police (in: wanted stars, cruisers, officers who shoot and panic), SWAT (in: riot vans with a
  roof turret, armoured officers with rifles), the army (pass 1 in: fixed defense lines: a bunker, riflemen,
  rocket troops and tanks lobbing shells; projectiles explode and hurt the city too), then APC waves (wanted 3: auto-cannon, a squad out the back) and tanks rolling in at ALL OUT.
- [ ] **M4 — Real art & audio**: Aseprite sprites replace placeholders, SFX for every
  hit/splat/scream, music.
- [ ] **M5 — More city**: multiple streets/levels, building variety (gas station,
  water towers), level goals (destroy X% of the city), end-of-level tally.
- [ ] **M6 — Polish**: gamepad, combo meter, rage special attack, settings, title attract
  mode.

## Art still needed (sprite sheets)
Per giant, facing right, same frame size as the character's other sheets. Current
stand-ins are listed in `src/assets/manifest.ts` (`maxine_*`, `jasiri_*` anims).
- **punch** (3–4 frames), **throw** (3–4), **death** (6–8, ends lying down)
- **jump** (take-off + rising), **fall**, **land** (1–2 each)
- **low smash** (down + punch, 4–6), **hurt** (1–2)
- **hold** (standing, arm out with something in the fist) and **walk while holding** (8)
- **reach** (grab at chest height, e.g. snatching people from building holes, 2–3)
- **squeeze** (fist clenching a car, 3–4) and **drink** (fist at the mouth, 4–6, loops)
- **super attack** (6–10), **climb** (later, 4–6)
- Maxine only: a proper **eat** sheet (she currently uses the arm-flex frames)

Effects that can get sprites (particle sheet `particles`, 8x8 cells; tintable frames
must be white): debris chunks, glass shards, dust puffs, sparks, blood drop/splats
(S/M/L), gibs (head, arm, leg, torso), bone, skull, eyeball, 5 tiny people,
flattened-person decal, wheel, car panel, tread. Comic words (SPLAT!, SQUISH!,
CRUNCH!, …) are bitmap-font text today; a word sheet would replace `Popups.word`.

## Signature quirks
Now and then (21%, with a cooldown) a giant does her own thing instead of a plain bite, still for HP and score:
Maxine flicks them into the sky on a blood trail, or grips one in both fists and tears it in two (SPLOORT!); Ruòqiáng tosses them up and catches them in her mouth; Jasiri squishes
them in her fist or zaps them to a skeleton; Kabira grabs a dozen at once and stuffs them in (or spikes one into the street; hidden for now); Fernanda (the Brazilian dancer) squeezes them three times, the head puffing up big and purple and back each time, until it pops and her fist shoots a jet of gore for 1.5 s; or she chews one like gum and blows a bloody bubble (the tiny floating inside) until it bursts into gore.

## Street clutter
Breakable props on the sidewalk, placed per level: in the suburb pines (they topple with a TIMBER! and flatten
whoever is underneath), picket fences, post boxes and street lamps; in the city lamps (bend and spark), blue
mailboxes (mail everywhere), trash cans (garbage flies), fire hydrants (water gushes) and benches. Walking into
them, punching, stomping, landing, supers and thrown cars all knock them over for a few points. Hot dog carts are
parked in the city with their vendor: pick one up like a car, throw it, or press E to eat it whole (+30 HP,
MUSTARD!, then a burp).
Ice cream trucks (levels 1 and 2) are mobbed by a queue of tinies. Stepping on one gives +10 HP; eating it whole
gives +25. Crushed, thrown or eaten, it splatters mint, vanilla and chocolate everywhere, and it sticks to the walls.

## Campaign (M2, in progress)
Four levels played in order (`config/levels.ts`), each unlocking the next; progress is saved in the browser.
1. **Sleepy Pines** (suburb, 2400 px): houses in four colours with pitched roofs and chimneys, a shop strip in the middle, apartment midrises with balconies at the end, hills and pines behind; Apartment Squish in one of the midrises, no enemies. Laid out by hand (`LevelDef.layout`) for the tutorial: popups in the top right with keycaps teach walk, run/sprint, punch, stomp, grab, eat, throw a car, jump/leap, the ice cream truck, climbing and the super.
2. **Grumblor City** (3600 px): the classic street; Subway Rush, Sky High Bar and Apartment Squish; single police officers (later).
3. **New Grumblor** (4800 px): taller and busier; all three mini-games; police, SWAT, riot vehicles (later).
4. **The Capital** (6000 px): biggest and tallest; everything above plus the army and tanks (later).
Title → campaign map (placeholder art for now) → level: intro cutscene (title card), play, outro (victory pose)
→ results screen (score, killed, eaten, buildings leveled, cars wrecked, best combo, mini-games won, time, NEW BEST
flags) → map, where her marker walks on to the next level. After the last level: the end screen (the giant over a
ruined, blood-soaked city, campaign totals and each level's score). Losing: retry the level or back to the map.
Every level starts from zero (HP, growth, super, score).

## El Train
A bonus stage (level 4, `LevelDef.eltrain`): an elevated train stopped over the street. F next to it: she reaches for
it and the camera cuts to the train, close up. Her grinning face sits in the lower left corner and keeps up a running
commentary (`[id.train]` lines, now and then a laugh).

Two small cars, cut open from the side, each packed with about 60 riders in three layers (back wall, the finger's path,
front wall; some ride on shoulders). Her hand, drawn 3x, is huge next to the car (the knuckles bend the frame out of
the way). A pushes the finger in (the crowd resists, more the more it has piled up), D pulls it out, and the car tilts
with the motion (counterclockwise going in, clockwise coming out). Riders in its path get shoved ahead (and squeezed
against the far wall, worst at the fingertip) or slip aside; riders beside it are dragged along and ground against the
walls, smearing blood. Anyone the finger has moved `ElTrainTuning.popAfter` px (either way) bursts in a gore fountain
and lies flattened. Pops close together build a streak: more shake and colour split, shouts (PULP! MASH! JAM!). The
finger wrecks the car as it goes: windows burst, poles snap, seats split (`EL_BREAKS`). Their blood pools on the floor,
runs downhill as the car tilts and stains the walls; everything else falls out of the picture. Once the finger is all
the way in with 80% squished (or everyone is), the rest pop, the finger pulls out and she crunches the car up in a few
squeezes (its art folds up in slices) and drops it; the second car rolls in from the left.

After the second car, a cut across black to the last car, seen from inside, looking down its length at the torn-open
far end, with her face below the train seen through it (a 2x mouth close-up, `CharacterDef.mouth`, open / chomp).
10-14 riders hang on in layers (big near ones at the edges hold hardest, smaller far ones by the hole); WASD jolts the
car (colour split, a rock of the camera) until they lose their grip and tumble down the car (shrinking with the
distance, spinning) into her mouth: chomp, a spray of blood, and her lips and chin get bloodier with every bite (each
one heals). One clock for the whole ride.

The win cuts back to the street: the three cars implode one by one in fountains of gore, the buildings behind the
track come down, a crowd gathers below to gawk, and she picks the wreckage up and drops it on them (full HP and
super).

## Apartment Squish
Inside a tiny flat (shot on a full-screen set): her face looks in through a hole torn in almost the whole back wall
and her pointing hand hangs in it, leaning toward the aim. The arrows move the aim, F pokes: the whole hand lunges into
the room (growing as it comes toward the camera) until the fingertip is on the aim, and the finger pushes down a
little further on its own. People hide in the furniture; a piece with someone inside wiggles (and squeaks) now and then.
Poking it wrecks it (big pieces take two pokes) and squishes whoever was inside; the rest bolt for another hiding
place, or the door when nothing is left. Wrecking a piece with someone inside sprays a fountain of gore over the
wallpaper, floor and nearby furniture, and she laughs (`[id.laugh]` lines). Two pieces hide a cactus: poking one stuns
the finger and costs HP. Squish `ApartmentTuning.goal` (4) before the 10 s clock runs out. Only in the test level for now (`LevelDef.apartments`).

Open work: the Trello board (https://trello.com/b/QP5u4Now/forty-feet-fury-dev).
