# Art & audio TODO

Checklist of everything that is still placeholder or borrowed. Tick items off as real
art lands. How to drop a sheet in: see "Replacing placeholder art" in `CLAUDE.md`
(export a fixed grid, no trim, frames in the order listed here, put the PNG in
`public/sprites/…`, set `url:` on the sheet in `src/assets/manifest.ts`).
Run `npm run dev` and open `http://localhost:5173/?art` to see every sheet as the game
currently draws it.

Frame sizes: **Maxine 128x128**, **Jasiri 59x117** (keep each character's feet line and
body centre the same on every sheet). Facing right.

## Characters

### Maxine (`public/sprites/maxine/`)
Done: walk (8), idle (8), flex (8), pickup (8), portrait.

- [ ] **punch** 3–4 frames (now: flex f7, f0, f1)
- [ ] **low smash** (crouch + punch down) 4–6 (now: pickup f1–f3)
- [ ] **stomp** (knee up, slam down, recover) 5–6 (now: walk f1/f2 + pickup f2)
- [ ] **jump** take-off/rising 1–2 (now: pickup f1)
- [ ] **fall** 1–2 (now: walk f3)
- [ ] **land** 1–2 (now: pickup f2)
- [ ] **hurt** 1–2 (now: pickup f2)
- [ ] **death** 6–8, ends lying down (none yet)
- [ ] **reach** (grab at chest height) 2–3 (now: flex f0)
- [ ] **hold** (arm out, something in the fist) 1–2 (now: flex f0)
- [ ] **walk while holding** 8 (now: plain walk)
- [ ] **eat** (hand to mouth, chew) 6 (now: flex f2–f6)
- [ ] **squeeze** (fist clenching a car) 3–4 (now: flex f6/f7)
- [ ] **drink** (bus held at the mouth, loops) 4–6 (now: flex f2–f5)
- [ ] **throw** 3–4 (none; uses punch)
- [ ] **run** 8 (now: walk sped up)
- [ ] **climb** 4–6 (now: walk f1/f5 + wriggle)
- [ ] **super: Titan Stampede** charge/sprint 6–10 (now: walk)

### Jasiri (`public/sprites/jasiri/`)
Done: walk (8), idle (12), taunt (16), eat (8), pickup (8).

- [ ] **punch** 3–4 (now: idle f2, f0, f1)
- [ ] **low smash** 4–6 (now: pickup f1–f3)
- [ ] **stomp** 5–6 (now: walk f1/f2 + pickup f2)
- [ ] **jump** / **fall** / **land** 1–2 each (now: pickup f1, walk f3, pickup f2)
- [ ] **hurt** 1–2 (now: pickup f2)
- [x] **death**: `death.png`, 16 frames (plays as `jasiri_death`, last frame held)
- [ ] **reach** 2–3 / **hold** 1–2 (now: idle f0)
- [ ] **walk while holding** 8
- [ ] **squeeze** 3–4 (now: taunt f11–f13)
- [ ] **drink** 4–6 (now: taunt f9–f14)
- [ ] **throw** 3–4
- [ ] **run** 8
- [ ] **climb** 4–6
- [ ] **super: Power Surge**, muscle-flex pose swelling up, 6–10 (now: laugh = taunt f2–f5)

### Ruòqiáng (128x128 frames, facing right, feet at y=124, body centre x=62)
Only `public/sprites/ruoqiang/idle.png` (1 frame) exists: every animation shows it.
Add sheets like Maxine's/Jasiri's and point the `ruoqiang_*` anims in `manifest.ts` at them.
- [ ] idle loop, walk, pickup (then set `hasPickup`), punch, eat, squeeze, drink, throw,
  climb, jump/fall/land, hurt, stomp, victory, super "Deep Breath" (inhale pose, cheeks/chest swelling, gulp)
- [ ] close-up face + fist/arm for the mini-games (`face`, `fist` in `characters.ts`)

## People & vehicles
Buildings, vehicles and the subway are now PNG files you can repaint: see `docs/SPRITES.md`.

- [ ] **civilians** `civ0`…`civN`, 8x12, frames: `walk0 walk1 panic0 panic1 held0 held1 fall flat`
- [ ] **cars** `public/sprites/vehicles/cars.png`, 32x16 per frame, for each of `sedan compact pickup taxi`:
  `drive0 drive1 flat crumpled`
- [x] **bus** `public/sprites/vehicles/bus.png`, 72x24: 8 rows, one per squished-parts combination (`m0` … `m7`)
- [ ] **bent bus** `public/sprites/vehicles/bus_bent.png`, 44x22 (picked-up state)
- [x] **wrung bus** `public/sprites/vehicles/bus_wrung.png`, 27x23

## Props & world

- [ ] **subway entrance** `public/sprites/props/subway.png`, 48x32: `intact`, `wrecked`
- [ ] **building tiles** `public/sprites/buildings/tiles.png`, 8x8, styles `brick concrete office` (intact / cracked /
  crumbling, windows, doors, roof, interiors, stains)
- [ ] **debris chunks** `public/sprites/buildings/debris.png`, 16x16: `brick0 brick1 concrete0 concrete1 office0 office1`
- [ ] **sky** 384x216, **skylineFar** / **skylineNear** 192x110, **street** 32x20
- [ ] **UI**: HP bar (`hpFrame hpFill hpFillLow`, 72 wide), speech bubble (`box tail`),
  fonts `font` / `fontInk`

## Effects (`particles`, 8x8 cells)
Tintable frames must be drawn **white**.
- [ ] tintable: `px1 px2 chunk3 chunk4 shard dust3 dust5 dust7 dust9 splatS splatM splatL drop spark`
- [ ] coloured: `gibHead gibArm gibLeg gibTorso bone skull eyeball`
- [ ] tiny people: `tiny0 tiny1 tiny2 tiny3 tiny4`, `flatPerson`
- [ ] vehicle bits: `wheel panel tread`
- [ ] **comic words** sheet (SPLAT!, SQUISH!, CRUNCH!, *STOMP*, WHOOSH, GLUG!, PERFECT!, …):
  today they're bitmap-font text in `Popups.word`
- [ ] stomp **shock ring / dust wave** sprite (now particles)
- [ ] **combo banners** (KILLING SPREE! … EXTINCTION EVENT!) as art (now font text)

## Sound (all synthesised in `src/systems/audio/synth.ts` today)
To replace one with a recording: load the file in Boot and play it under the same key.
- [ ] `swing woosh punch jump land stomp boom power`
- [ ] `chomp glug splat squish scream crunch crumble glass rumble honk`
- [ ] mini-game: `tick perfect good miss fanfare`, menu: `select`
- [ ] **music**: title, rampage loop, mini-game loop (none yet)
