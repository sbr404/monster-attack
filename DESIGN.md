# Monster Attack — Design

## Concept
You are **Grumblor**, a lumpy, underbitten swamp-lizard the size of an apartment block,
and you are *hungry*. Stomp down one city street, punch buildings into rubble, climb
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
| Arrows / WASD | Move |
| Up / W (in front of a building) | Grab the facade and climb; Up/Down/Left/Right while climbing |
| J | Punch in the facing direction (works while climbing) |
| Down + J (on a roof) | Smash downward into the roof |
| K / Space | Jump (hold for higher); jump off a wall while climbing |
| L | Grab the nearest civilian in front of you |
| L while holding | Eat them (heals HP) |
| J while holding | Throw them (they splat on whatever they hit) |
| Enter | Start / restart |
| F1 | FPS / particle debug readout |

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
- **HUD**: HP bar (flashes when low) and rolling score. Start screen lists controls.

## Milestones
- [x] **M1.1 — Bigger city**: ~15 procedurally laid-out buildings on a 2400 px street,
  ~60–85 civilians (some walk out of front doors), building interiors, blood stains on
  facades, people in punched holes that can be snatched.
- [x] **M1 — Prototype rampage**: procedural placeholder art + asset-loading layer for
  later Aseprite sheets; monster (walk, jump, punch L/R, climb); one street with 3+
  tile-grid buildings with per-tile HP, 3 damage states and floor-by-floor collapse;
  civilians that walk, panic, flee and can be grabbed and eaten; HP + score HUD;
  keyboard controls listed on a start screen; GitHub Pages deploy.
- [ ] **M2 — Traffic & stomping**: cars and buses on the street, stomp/punch/throw
  vehicles (wheel/panel particles already exist), civilians in cars.
- [ ] **M3 — Resistance**: police, then soldiers and tanks firing at the monster; HP
  damage sources beyond hunger; projectile hits, explosions.
- [ ] **M4 — Real art & audio**: Aseprite sprites replace placeholders, SFX for every
  hit/splat/scream, music.
- [ ] **M5 — More city**: multiple streets/levels, building variety (gas station,
  water towers), level goals (destroy X% of the city), end-of-level tally.
- [ ] **M6 — Polish**: gamepad, combo meter, rage special attack, settings, title attract
  mode.
