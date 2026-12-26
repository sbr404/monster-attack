# Editable sprite sheets: buildings, vehicles, props, apartment

These sheets used to be drawn by code. They are now plain PNGs in `public/sprites/` that
the game loads directly, so you can repaint them in Aseprite (or any pixel editor).
The old code painters in `src/assets/art/` are only a fallback if a file is missing.

Enlarged, labelled maps of every sheet (frame number + name) are in
`docs/sprite-guides/`. Use them to find which cell is which.

## Rules
- **Keep the image size and the grid.** Every cell is a fixed size, with no gaps, no
  trimming and no padding. Frame order is left to right, then top to bottom.
- Transparent background. Any colours are fine.
- Draw inside the cell. Anything outside its rectangle shows up in the neighbouring frame.
- Save over the same file name, reload the page (`npm run dev`), and you're done.
  `?art` in the URL shows every sheet the way the game loads it.
- To change a cell size (e.g. bigger cars), tell Claude: the size lives in
  `src/assets/manifest.ts`, and physics boxes may need adjusting too.

## Buildings: `public/sprites/buildings/`

### `tiles.png`: 8x8 cells, 15 columns
Buildings are assembled from these tiles. A **storey is 2 tiles tall**, and the top row of
a building uses the `roof` tiles. Each facade tile has 3 damage states:
`_0` intact, `_1` cracked, `_2` crumbling. After that the tile is gone and the interior
behind it shows.

| Row | Content |
| --- | --- |
| 0 | **brick**: wall 0-2, window 0-2, windowLit 0-2, door 0-2, roof 0-2 |
| 1 | **concrete**: same order |
| 2 | **office**: same order |
| 3 | interiors: brick intUp 0-2 (upper half of a room), brick intLow 0-3 (lower half: couch, table, plant, TV), concrete intUp 0-2, concrete intLow 0-3, office intUp 0 |
| 4 | office intUp 1-2, office intLow 0-3, `stain0-3`, then **lab** wall 0-2, window 0-1 |
| 5 | lab window 2, windowLit 0-2, door 0-2, roof 0-2, lab intUp 0-2, lab intLow 0 |
| 6 | lab intLow 1-3 (rest empty) |

The later styles were appended after the stains, so the original cells keep their
positions: **lab**, **corp** (Happy Food Corp.), the four houses (**houseBlue, housePeach,
houseMint, housePink**), **shop**, **apartment**, **garage** (open decks: `window` is an empty bay,
`windowLit` a bay with a parked car), then the civic styles (**civicSand, civicGranite, civicTownHall**) and the factory
styles (**factoryBrick, factoryTin, factoryConcrete**). Each one is its facade tiles (0-2 per
type) followed by its interiors. Houses add `shingle`, `eaveL`, `eaveR`, `chimney` (pitched
roof: the eaves are cut at 45°); the shop adds `awning` and `display`. The exact cell of
every frame is labelled in `docs/sprite-guides/tiles.png`.

- Tiles repeat side by side, so walls should tile seamlessly left/right and between the
  two rows of a storey.
- **Stains** (blood splats stuck on facades) must stay **white**: they're tinted red at
  runtime.
- Interior tiles: upper and lower halves are mixed randomly, so any upper should fit on
  any lower.

### `rubble.png`: 16x28 cells, 5 columns, one row per building style
The heap a leveled building leaves (also the Mega comic's flattened building and the end screen's ruins), bottom-aligned
on the street: `left` cap, `mid0` `mid1` `mid2` (picked at random along the heap) and `right` cap. Rows in the order of
`BUILDING_STYLES` (`src/assets/art/tiles.ts`): brick, concrete, office, lab, corp, houseBlue, housePeach, houseMint,
housePink, shop, apartment, garage, civicSand, civicGranite, civicTownHall, factoryBrick, factoryTin, factoryConcrete.
The pieces are drawn 16 px apart, so they must tile left to right. Exported from `art/rubble.ts` (now the fallback). See
`docs/sprite-guides/rubble.png`.

### `debris.png`: 16x16 cells, 2 columns
One row per style (brick, concrete, office, lab, corp, the four houses, shop, apartment, garage, the three civic and three factory styles), two chunk variants each. These are the big
tumbling chunks from collapsing floors.

## Vehicles: `public/sprites/vehicles/`

### `cars.png`: 32x16 cells, 4 columns
One row per colour pair, two cars each: **sedan, wagon** / **van, compact** / **pickup, suv** /
**taxi, cab**. Columns: the first car, the second car, then the row's shared wrecks: `flat`
(stepped on) and `crumpled` (punched, squeezed or thrown). Cars face **right**; they're flipped
when driving left. No wheel frames: driving cars bounce 1px (a raised copy of the sheet).
Passengers are painted into the car.

### `bus.png`: 72x24 cells, 1 column (8 rows)
The bus squishes in 3 parts. Each row is one combination of flattened parts: `m0` all
intact, `m1` rear, `m2` middle, `m3` rear+middle, `m4` front, `m5` rear+front,
`m6` middle+front, `m7` all three flat (see `docs/sprite-guides/bus.png`).

### `bus_bent.png` (44x22) and `bus_wrung.png` (2 frames of 27x23: `main`, then `flat`, the wreck stepped flat)
The bus crumpled in her fist on pick-up, then wrung out while she drinks (`bus_wrung` frame 2: that wreck flattened underfoot, feet on the bottom row like frame 1).
For `bus_wrung`, the lower-left corner is the bit that goes in her mouth.

### `hotdog.png` (36x24 cells) and `icecream.png` (44x24 cells): 3 columns each
The hot dog cart and the ice cream truck: `drive0` (the side view; they have one driving frame), `flat` (stepped on),
`crumpled` (punched, squeezed or thrown). The cells are wider than the trucks so the flattened ones fit. Both face
**right** (flipped when driving left); wheels on the bottom row.
See `docs/sprite-guides/hotdog.png` and `icecream.png`.

### `police.png` (32x16 cells, 4 columns)
The police cruiser, black and white: `drive0`, `drive1` (the light bar's red and blue swapped: it flashes between them),
`flat`, `crumpled`. Faces **right**, wheels on y=15, like the cars. See `docs/sprite-guides/police.png`. Officers are a civilian row of their own (`people/civs.png` row 6, `civ5`: the civilian
frames plus `aim0` / `aim1`: pistol out, firing), and the HUD's wanted stars are `public/sprites/ui/wanted.png` (9x9 cells: `star`, `starOff`, `starRed` (ALL OUT); `docs/sprite-guides/wanted.png`).

### `riot.png` (40x24 cells, 12 columns)
The SWAT riot van, black and armoured with a roof turret: `drive0`, `drive1` (light bar red / blue), `fire0`, `fire1`
(the same with the turret's muzzle flash at the barrel tip, frame x 31, y 6), `flat`, `crumpled`, facing **right**; then the same six facing **left** (cells 6-11, drawn as seen: the game
uses them when the van drives left, so the lettering reads right). Wheels on y=23. See `docs/sprite-guides/riot.png`. SWAT officers are the
civilian row `civ6` (the last row of `people/civs.png`: all black, helmet and visor; `aim0` / `aim1` hold an assault rifle).

### Army: `vehicles/tank.png`, `vehicles/apc.png`, `effects/ammo.png`
One row each (exported from the code painters in `src/assets/art/army.ts`, now only a fallback): `tank` (48x24, user art painted facing LEFT, mirrored at load (`facesLeft`): `drive0`, `flat`,
`crumpled`, then the barrel `gun0` (level) and `gun1` (20° up), each with its back end (the pivot) at the cell's right edge,
x 47, y 8-9; the game puts that end on the turret's front at x 12-13, y 8-9 of the hull), `apc` (48x24, user art painted facing LEFT, mirrored at load: `drive0`, `fire0` (the auto-cannon's flash),
`flat`, `crumpled`; the cannon's tip at x 2, y 4 as painted, `APC_GUN` (45,4) once mirrored) and `ammo` (8x8: `shell`, `rocket0`, `rocket1`, pointing right). Soldiers are civilian variant 7 (`civ7`): `people/soldiers.png`,
8x12 cells in one row (user art; `art/civilian.ts` is the fallback): the usual civilian frames in `civs.png`'s order plus
`rocket0` / `rocket1` (kneeling with a launcher, then the back blast); facing right, feet on the bottom edge.
See `docs/sprite-guides/tank.png`, `apc.png`, `ammo.png`, `soldiers.png`.

The defense line's bunker is `props/bunker.png` (user art): 2 frames of 144x32, `bunker_0` whole, `bunker_1` damaged
(shown from half its hits, `ArmyTuning.fortHits.bunker` per stage); soldiers stand in front of it. When it breaks it
crumbles into debris and fades (no broken frame). Guide `docs/sprite-guides/bunker.png`.

### Street damage: `effects/streetdamage.png`
48x20 frames `crack0 crack1 print crater craterBig patch` (`patch`: a full-cell worn stretch whose left and right edges
tile, laid on a 48 px grid where the street has taken a beating, under the other marks; the rest exported from `drawStreetDamage` in `art/environment.ts`, now a fallback), drawn on
the street with the origin at the top centre. Guide `docs/sprite-guides/streetdamage.png`.

## People: `public/sprites/people/`

### `civs.png`: 8x12 cells, 13 columns, 7 rows
Everyone in one sheet, a row per look (top to bottom): `civ0`-`civ4` civilians, `civ5` police officer, `civ6` SWAT. Frames (columns): `walk0 walk1` (walking),
`panic0 panic1` (running, arms up), `held0 held1` (wriggling in a fist), `fall` (tumbling through the air), `flat`
(squished), `cower0 cower1` (crouched, hands over head), `aim0 aim1` (officers: gun out, `aim1` fires; civilians
never use them), `headless` (Fernanda's pop: the limp body left in her fist, neck stump on top; she eats it after the
fountain). `flat` is unused (squished people become the `flatPerson` particle). Face **right**, feet on y=10. Add more looks by adding a colour set to `CIVILIAN_VARIANTS`
(`art/civilian.ts`) and a row at the bottom (the cop and SWAT rows move down: their row is `COP_VARIANT` / `SWAT_VARIANT`). See `docs/sprite-guides/civ.png`.

## Comic pages: `public/sprites/comic/`

### `comic/foot.png`: four 128x128 frames (the crush and Mega comics' foot)
Her bare foot seen from the front, toes down, drawn 1:1; it slams down from above the panel onto a tiny. The sole sits
95% of the way down the image (`ComicTuning.foot.sole`). One per skin set (`toneOf` in `characters.ts`): light (Maxine, Monika),
dark (Jasiri, Kabira), Fernanda, Ruòqiáng. Mega tints it green.

## Effects: `public/sprites/effects/`

### `effects/scream.png`: one 56x59 frame (El Train scream bubble)
The red spiky bubble behind the comic screams (`burst` sheet), its tail pointing down at the screamer. Drawn 1.5x;
the word sits on the body at (27, 20) (`BURST_BODY` in `src/assets/art/burst.ts`), big, running over the edges a little (up to `BURST_FIT` px); longer ones break into two lines.
More looks: append 56x59 frames and add `burst1`, … to `BURST_FRAMES` (one is picked at random).

### `particles.png`: 8x8 cells, 16 columns (2 rows)
Every particle; a particle's position is its cell's centre (about 4,4). Frames 0-13 are **tinted at runtime, so draw
them white**: `px1 px2 chunk3 chunk4 shard dust3 dust5 dust7 dust9 splatS splatM splatL drop spark`. The rest keep
their colours: `gibHead gibArm gibLeg gibTorso bone skull eyeball`, the tiny people `tiny0`-`tiny4` (people seen from
afar: flung out of windows, in crowds), `flatPerson`, and vehicle bits `wheel panel tread`.
See `docs/sprite-guides/particles.png`.

### `bighead.png`: 15x15 cells, 3 columns
Fernanda's pop quirk, the squeezed tiny's swollen head: `head0` then `head1` on every squeeze (it swells), `head2` unused.
Drawn centred on the tiny's head. See `docs/sprite-guides/bighead.png`.

## Cutscene cast: `public/sprites/cast/cast.png` (not made yet)

64x64 cells in a row, one head-and-shoulders bust per tiny who talks in cutscenes (framed in the lower right, a
speech bubble above): `retiree` (level 1's porch retiree), `ticket` (the drive-in's ticket girl), `doctor` (level 2's hospital doctor), `chief` (level 3's police chief), `general` (level 4's general), `announcer` (level 4's stadium announcer). Face right-of-centre
towards the left (she's on the left), transparent background (the frame paints stripes behind). When the PNG exists, set
`url: 'sprites/cast/cast.png'` on the `cast` sheet in `manifest.ts`; new faces are appended to `CAST_FRAMES` (`art/cast.ts`).

## Props: `public/sprites/props/`

### `clutter.png`: 16x40 cells, 2 columns (8 rows)
Street clutter, one row per kind: pine, fence, postbox, lamp, mailbox, trash, hydrant, bench; column 0 standing, column 1
knocked over / broken. The street line is the bottom row (y 39); keep each prop's base on it. `art/clutter.ts`
(user art; the painters are a fallback). See `docs/sprite-guides/clutter.png`.

### `subway.png`: 48x32 cells, 2 columns
`intact` (stairs, railing, lamps, sign) and `wrecked` (after the Rush Hour mini-game).

### `skybar.png`: 32x24 cells, 18 in a row
Sky High Bar's rooftop furniture, each whole then broken: `counter counterBroken table tableBroken sign signBroken`,
then `door lights` (no broken versions), `chair chairBroken lounger loungerBroken plant plantBroken bucket bucketBroken
post postBroken`. Each piece stands on the bottom edge of its cell. See `docs/sprite-guides/skybar.png`.

### `blocker.png`: 96x48 cells, 4 columns
The roadblock at each street's end (`systems/LevelEnd`), standing on the bottom edge, nobody manning it: `cars` (a pile
of wrecks), `police` (sawhorses and two empty cruisers, level 2), `army` (jersey barriers, tank traps,
sandbags, wire; levels 3-4), `drivein` (the wall at the far end of level 1's drive-in lot; it never breaks). It bursts apart when she breaks through (no broken frame needed yet). See
`docs/sprite-guides/blocker.png`.

### Ground: `ground/street.png`, `ground/grass.png`, `ground/gravel.png`: 32x20 tiles
The ground band under the street line, tiled along the level (and repeated downward behind the news ticker; only the
top ~10 px usually show). `street` runs the whole level (rows 0-3 sidewalk, 4 curb, 5-19 road); `grass` and `gravel`
are laid over it where `LevelDef.ground` says (level 1: grass by the drive-in's sign, gravel in its lot). Exported
from `drawStreet` / `drawGrass` / `drawGravel` in `art/environment.ts` (now the fallback). Tile seamlessly left/right.

### `props/drivein.png`: 96x128 cells, 3 columns
Level 1's drive-in (`systems/DriveIn`), standing on the bottom edge: `sign` (the big roadside "PINES DRIVE-IN" sign with
its marquee, the first blocker; it topples over), `screen` (the BACK of the big screen: planks, braces, stilts),
`screenTorn` (the same with a giant-sized hole down to the street, transparent). Exported from
`art/drivein.ts` (now the fallback).

### `centerpiece.png`: 48x64 cells, 3 columns (one row per centerpiece)
Each level's centerpiece, whole then toppled: `statue_0 statue_1 statueLoose` (Bobby Slugger on the town square; `statueLoose`
is the statue alone, off its plinth, feet on y 56: picked up, squeezed (cut off at the waist, y 36) and thrown; `statue_1` is
also its heap once smashed). It stands
on the bottom edge of its cell, centred; its hit box is about 38x59 (`CENTERPIECE_SIZE` in `src/assets/art/centerpiece.ts`).
New centerpieces get a new row (tell Claude the name). See `docs/sprite-guides/centerpiece.png`.

### `chemplant.png`: 147x124 cells, 4 columns
Level 3's chemical plant, one cell per damage stage: `chemplant_0` whole, `chemplant_1` dented and leaking,
`chemplant_2` cracked (the smokestack snapped off), `chemplant_3` burst open (the goo is out; this ruin stays). It stands
on the bottom edge, centred; hit box about 138x104. See `docs/sprite-guides/chemplant.png`.

### `stadium.png`: 224x120 cells, 4 columns
Level 4's finale, one cell per damage stage: `stadium_0` whole, `stadium_1` cracked (a floodlight out), `stadium_2` the
left floodlight mast and part of the roof gone, `stadium_3` the gate burst open (the fans pour out of it, at the centre;
this ruin stays). Bottom edge, centred; hit box about 200x100. See `docs/sprite-guides/stadium.png`.

### `hospital.png`: 160x120 cells, 4 columns
Level 2's finale: `hospital_0` whole, `hospital_1` cracked, `hospital_2` the radiology wing caved in (glowing flasks),
`hospital_3` ruin. Bottom edge, centred; hit box about 146x100. See `docs/sprite-guides/hospital.png`.

### `lab.png`: 32x16 cells, one row
The science lab's props: `sign`, the goo barrel `barrel0 barrel1 barrelDent` (whole, sloshing, dented) and level 2's
isotope flask `isotope0 isotope1 isotopeDent`. Bottom edge, centred. See `docs/sprite-guides/lab.png`.

### `office.png`: 24x16 cells, one row (Lunch Break)
`room0-3`, `desk0-2`, `fat0 fat1 fatDuck` (see the comment at the top of `src/assets/art/office.ts`), `tongue0 tongue1`
(the aiming reticle, two frames), `tongueBody` (the tongue shooting out: the same in every column, so it can be stretched),
`tongueTip`, `jawTop jawBot` (the teeth chomping down over a room: upper and lower row), `cursor` (corner brackets round
the target room). See `docs/sprite-guides/office.png`.

## Apartment Squish: `public/sprites/apartment/`

### `room.png`: one 400x232 frame
The whole room set: wallpaper, skirting board, floor and rug. It is the 384x216 view plus an 8px margin on every side
(for the screen shake). The hole torn in the back wall is the **transparent** part: repaint it any shape you like.
The night sky, her face and her hand show through it, and blood only stains the opaque part. The floor line, where
the furniture stands, is 158px from the top of the image (150 in the view).

### `furniture.png`: 56x48 cells, 8 columns
Each piece of furniture whole and wrecked (`sofa sofaWreck armchair armchairWreck wardrobe wardrobeWreck fridge
fridgeWreck bed bedWreck tv tvWreck basket basketWreck plant plantWreck`), then `cactus` and the aim marker
(`reticle reticleHot reticleOuch`). Each piece stands on the bottom edge of its cell, centred. The game pokes them
with a box the size of the original drawing (`FURNITURE` in `src/assets/art/apartment.ts`), so keep a piece about
the same size, or tell Claude the new size. See `docs/sprite-guides/apartment.png`.

## El Train: `public/sprites/eltrain/`

### `public/sprites/hands/side.png`: 121x67 frames, 12 in a row
Her pointing hand from the side (drawn mirrored, 3x), four sets of clean / a little bloody / very bloody: light skin,
dark skin, Fernanda, Ruòqiáng (`CharacterDef.sideHand`, else light or dark by `skin`). The finger turns bloodier a third and two thirds of the way into each car (`ElTrainTuning.bloodAt`).

### `side.png` (free-form, boxes in `EL_SIDE_RECTS`): `main bench rail`
The car cut open from the side (stages 1 and 2), in three layers. Boxes: main 0,0 184x60 (the shell: back wall with
windows, floor (top at y 48), bogies; the far (left) end closed, the right end open above y 20, where the finger comes
in); bench 12,87 40x21; rail 0,128 59x40 (ceiling rail, handles and a pole at its right end, x 55-58). Placed in car px
(`EL_BENCHES`, `EL_RAILS`): the bench 3x at x 15, 74, 133 (y 27), behind the riders; the rail 3x at x 6, 65, 124 (y 8),
in front of everyone; riders' heads stay below its top edge. A snapped pole crops its rail piece at x 55; a split seat hides its bench. The fittings that break
sit at `EL_BREAKS` (`src/assets/art/eltrain.ts`): five windows (32x19 at y 9) from x 6, 41, 76, 111, 146; the first two
rails' poles; the three benches.

### `crushed.png`: two 184x60 frames, `crushed0 crushed1`
The side car squeezed between cars: it swaps to `crushed0` on the first squeeze and `crushed1` on the last ones
(placed like `side.png`'s main frame; the old procedural fold is commented out in `ElTrain.nextCar`).

### `scraps.png`: 8x8 cells, `scrap0` … `scrap5`, `skull eye bone`
Bits that stick to the finger, tilted up to ±30°. The six scraps of clothes are drawn **white with grey shading**: each is
tinted (multiplied) to a rider's shirt / trousers / coat colour (`SCRAP_COLORS` in `ElTrain.ts`). The gore bits keep their
own colours (`ElTrainTuning.goreScraps` of the bits). Keep each inside its cell; add frames by appending cells and names to
`EL_CLOTH_FRAMES` / `EL_GORE_FRAMES`.

### `breaks.png` (free-form, boxes in `EL_BREAK_RECTS`): `window pole seat`
Each fitting broken, drawn over the car where the finger passed: the box's top-left goes on the fitting's `x, y`
in `EL_BREAKS`. Boxes: window 0,0 32x19; pole 32,0 11x35; seat 44,12 41x23. If you move or resize a piece,
update its box and its spots.

### `station.png` (free-form, boxes in `EL_STATION_RECTS`): `car wreck pillar deck deckBroken pillarBroken`
The train on the street. Boxes: car 0,0 50x24; wreck (a car crushed into a ball) 52,1 31x21; deck 0,31 52x7 (tiled
along the track); deckBroken 0,47 57x17; pillar 84,0 25x100 (feet on the street, cropped at the deck); pillarBroken
110,45 25x55; deckEnd 0,71 55x17 (the track's right end with a signal post, its deck 8px down; mirrored for the left
end). On a win the pillars snap and the deck pieces fall into a heap.

### `riders.png`: 128x128 cells, 8 people
Who rides the train: one pose each, feet on the bottom edge. Shrunk at load (averaged, crisp alpha) to a quarter for
the side cars and to full / half / a third for the finale's near, middle and far riders. Add people by widening the
strip and raising `EL_RIDER_COUNT`.

### `maw.png`: 64x40 cells: `open gulp`
The fallback mouth, drawn over the face portrait in the finale for giants without a mouth close-up.

### `pov.png`: one 424x256 frame
The finale, inside the last car looking down its length: ceiling, floor, side walls, poles and the torn far end.
It is the 384x216 view plus a 20px margin on every side (for the shake). The hole at the far end is the
**transparent** part (about x 138-286, y 56-210 in the image): the night sky and her face show through it, and blood
only stains the opaque part. Riders hang on at `EL_POV_GRIPS` (`src/assets/art/eltrain.ts`, view px).

### Mouth close-ups: `public/sprites/<giant>/mouth.png`
Two square frames side by side (64x64; other sizes with `size`, e.g. Fernanda's 80x80): `open`, `chomp`. Drawn 2x
through the hole; set `mouth: { url, x, y, size? }` in `characters.ts` (x / y = the mouth in a frame, where the riders drop in).

### Quirk sheets
- `public/sprites/maxine/kick.png` (16 frames 128x128) and `public/sprites/jasiri/kick.png` (16 frames 64x117): the low
  punch (S + punch) as a kick (`<id>_smash`): f0-3 stance (skipped), f4-7 wind-up, f8-9 the kick, f10-13 back down,
  f14-15 stance. Same feet line as `idle.png`; timing in `CharacterDef.lowHit`, reach in `lowSmash`.
  `public/sprites/fernanda/kick.png` (14 frames 70x124, temporary): a spin kick, f0-1 stance (skipped), f4-5 knee up,
  f6-9 the spin, f10-13 back down.
- `public/sprites/fernanda/punch.png`: 8 frames 96x124 (`fernanda_punchseq`; the punch plays f3-7, f5 the jab). Wider
  than her 70-wide frame: the extra 26 px are split evenly (her body centre at x=46), `Monster.updateDisplayOrigin`
  keeps her in place. Any sheet may be wider this way (no `handFrames` for those).
- `public/sprites/maxine/stomp.png`: 9 frames 128x128 (`maxine_stomp`: weight shift f0-4, knee up f5-6, the foot comes down on f7
  at `CharacterDef.stompHit.at`, recover f8; `maxine_stomp_quick` f7-f8 for mini-games). Same feet line as `idle.png`.
- `public/sprites/maxine/tear.png`: 13 frames 128x128 (`maxine_tear`; f4-7 the grip, f8 the tear). Same feet line as `idle.png`.
- `public/sprites/fernanda/pickup.png` (8, lowest f4-5; also the crouch, f3), `jump.png` (8: f2-4 jump, f5 fall, f6-7 land),
  `death.png` (16, to her knees), `fidget.png` (8, hair flick, played there and back): 70x124, same feet line as `idle.png`.
- `public/sprites/maxine/punch.png` (8, 128x128) and `public/sprites/jasiri/punch.png` (8, 64x117): the punch plays the
  wind-up into the jab (Maxine f3-7, f4-5 out; Jasiri f4-7, f6 out). `public/sprites/ruoqiang/pickup.png` (8, 128x128,
  lowest f5; also the crouch, f3). Same feet line as their `idle.png`.
- `public/sprites/fernanda/eat.png`: 8 frames 70x124 (`fernanda_eatseq`): f0 idle, f1-2 the hand comes up, f3-5 at
  her mouth, f6-7 back out. Her eat, the bubble's bite and (f0 / f7) the pop's squeeze; hand per frame in `handFrames`.
- `public/sprites/fernanda/bubble.png`: 9 frames 48x48 (`fernanda_bubble`): f0-3 the bubble growing, f4-7 the full bubble
  wobbling, f8 the burst. Drawn at her size; the frame's (2, 40) sits on her lips (`CharacterDef.bubble.mouth`), so it
  grows up and forward; mirrored when she faces left.

## Reaction faces (64x64, transparent background)
Pop up framed in the HUD's lower left (`CharacterDef.reactions`): `public/sprites/maxine/faces/` (`cackle` = gloat,
`laugh` = happy, `shout` = angry) and `public/sprites/jasiri/faces/` (`laugh` = gloat, `grin` = happy; no angry one
yet, her `face.png` stands in).

## Title screen (`public/ui/title/`, 384x216 each)
Three layers drawn bottom to top: `bg.png` (the street at dusk), `dimmer.png` (a translucent tint over it), `logo.png`
(the logo, and the credit along the bottom; transparent elsewhere). The giant stands on the background's street at
x 52 (`HERO_X` / `HERO_FEET` in `TitleScene.ts`); the buttons sit under the logo. The logo's top `LOGO_H` rows bob,
the credit stays. Smoke plumes and embers (`systems/StreetSmoke`: `PLUMES` / `FIRES`, background pixels; `fx.smokePuff` / `fx.ember`) rise between
the background and the dimmer; the flattened car's in front of the giant. The select screen uses the same background,
dimmer and smoke, the flattened car's in front of the giants (under the panel).

## Menu buttons (`public/ui/buttons.png`, 336x132)
Six 168x44 cells, each a 160x36 plate centred with room for the selection glow. Columns: primary (red), default (steel);
rows: normal, selected (gold glow), pressed. Frames run across the rows (0 primary, 1 default, 2 primary selected, …).
The label (VT323, the large text tier, white with an ink outline) is drawn by `UiButton`.

## Big banner ribbon (`public/ui/banner.png`, 318x71)
The red ribbon behind the big band text (HUNT HER DOWN!, ALL OUT!, …). Its middle stretches to fit long text (up to the
screen width); the outer 60 px at each end (tails, corner dots) stay as drawn. The text's middle sits at
y 31 (`BannerArt` in `UIScene.ts`).

## Game frame (`public/ui/frame.png`)
48x48, a 9-slice: 16x16 corners, the 16 px edges between them repeat (CSS `border-image ... 16 round` in `index.html`),
the middle 16x16 is not drawn. One frame pixel = one game pixel; `main.ts` (`FRAME`) scales it with the display zoom.

## Stadium Snack (`public/sprites/stomach/`)

### `stomach.png`: one 96x96 frame, drawn 2x
Side view of her stomach (the prototype's whole set). The physics reads its wall from `STOMACH` in
`src/assets/art/stomach.ts`, taken from `docs/sprite-guides/stomach-boundaries.svg` (black: inner wall, red: where the
tinies drop in, green: the lowest acid level). If the drawing changes shape, redraw the SVG over it and tell Claude.

### `hands/grab.png`: Stadium Snack's (and the comics') grab hand, 126x102 cells, 8 columns, drawn 2x (shrunk to 63x51 at load)
Open / fist per skin set (`toneOf`): `open_light`, `fist_light` (Maxine, Monika), `open_dark`, `fist_dark` (Jasiri, Kabira),
`open_fernanda`, `fist_fernanda`, `open_ruoqiang`, `fist_ruoqiang`. It grabs at the palm, 50% across and 60% down the cell (`GRAB_HAND.grip`).

### `stomach/stands.png`: two 192x216 frames, drawn 1:1
The stadium's far stands for the left half: `back` (night sky, floodlight masts; drawn behind her face) and `front` (the
broken far rim at y 92-108 and the seat tiers below it, transparent above the rim; drawn in front of her face, `StomachTuning.standsLift` px higher than `back`). The game adds
yellow glows on the lamp heads at (10, 16) and (178, 16) and dark smoke rising from behind the rim, behind her face
(`StomachTuning.lights` / `smoke`). Fans walk over the area x 8-184, y 110-194 (`STANDS` in `src/assets/art/stomach.ts`). See `docs/sprite-guides/stands.png`.

### Back / Proceed icons
`public/ui/nav.png` (83x35): the Back arrow at x 0-35, the Proceed icon at x 51-82, drawn at a quarter size in the menu
screens' lower corners (`systems/NavHints`).

### Panels
`public/ui/panels.png` (232x80), cut from the two framed containers; row 0 `high` (hazard stripes), row 1 `default`, each
40 px: `tl` 88x20 at 0,0 · `t` 16x20 at 88,0 · `tr` 88x20 at 104,0 · `bl` / `b` / `br` the same at y 20 · `l` 20x16 at 192,0 ·
`r` 20x16 at 212,0 · fill `c` 16x16 at 192,20. Edges and fill repeat; drawn at half size by `systems/Panel`.


## Level backdrops (parallax)

Each level's backdrop has four layers, back to front, in `public/sprites/backdrop/level<N>/` (N = 1-4, 0 = test level):

| file | size | notes |
|---|---|---|
| `sky.png` | 384x216 | fixed to the screen (shown a little bigger when the camera zooms out) |
| `clouds.png` | any width x any height | transparent between clouds; tiles sideways, drifts slowly; its bottom sits 70 px above the street |
| `far.png` | any width x ~110 | far skyline / hills; transparent above; tiles sideways; bottom edge 4 px below the street line (hidden) |
| `near.png` | any width x ~110 | near skyline / pines; same, bottom 14 px below the street line |

The left and right edges must tile seamlessly. Then mark the layer in the level's `levelBackdrop(N, base, { far: true, ... })`
in `src/config/levels.ts` (speeds, drift and heights are numbers in `src/config/backdrops.ts`). Unmarked layers draw the
base set's placeholder (city skyline or suburb hills).

## Sound button

`public/ui/sound.png`, 72x36: speaker on (x 0) and muted (x 36), 36x36 each; drawn at a quarter size (smooth filtering) in the menus' top left corner (`systems/SoundToggle`).

## Music files (optional)

Any song in `src/content/music/` can be replaced by a real recording: put `public/music/<id>.ogg` in (ids: theme, lobby,
credits, mega, rampage1-4, minigame, snack, boot, clear, gameover, win, lose) and list it in `MUSIC_FILES`
(`src/content/music/index.ts`) with its number of layer files. Rampage tracks build in layers: `<id>.ogg` is the calm
base, `<id>-1.ogg` and `<id>-2.ogg` join in as the action builds (same length, starting together). Loops must loop
seamlessly; jingles play once. A file that fails to load falls back to the generated song.
