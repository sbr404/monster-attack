# QA Checklist

### Moves & Controls

* [ ] **Locomotion:** Walk, Run, Sprint (acceleration, turnarounds, dust/SFX, collision with street props)
* [ ] **Idle:** Idle animation triggers cleanly after input stops; no stuck pose/hitbox
* [ ] **Light/Mid Attacks:** Punch, Low Punch (Kick), Stomp (hitboxes, range, building/vehicle/crowd damage, comic SFX)
* [ ] **Aerial:** Jump Smash (air control, landing shockwave, camera shake, crater/debris spawn)
* [ ] **Grapple Chain:** Grab (valid targets, lock-on/alignment) → Eat/Squeeze (gore/ketchup VFX, meter/score gain) or Throw (trajectory, collateral building damage, cleanup)
* [ ] **Input Edge Cases:** Buffer/cancel behavior, crouch/low-kick vs. stomp overlap, off-screen/edge-of-level clamping

### Minigames

* [ ] **Subways Smash:** Entry, objective/timer, destructibles, win/fail tally, return to main street
* [ ] **Lunch Break:** Entry, crowd/prop interactions, scoring, exit transition
* [ ] **Garage Party:** Entry, vehicle/prop destruction, audio/VFX cues, exit transition
* [ ] **Rooftop Bar:** Entry, elevation/bounds handling, camera framing, exit transition
* [ ] **El Train:** Entry, moving-target hit detection, derail/impact states, exit transition
* [ ] **Apartment Smash *(not implemented yet)*:** Verify gated/disabled/fallback state (no crash, soft-lock, or broken menu entry)

### Setpieces & Scripted Behavior

* [ ] **Chem Plant (Level 3):**
* [ ] Destructible tanks/pipes/offices/subway/lab states (intact → damaged → ruined)
* [ ] Green-goo hazard/spill behavior, VFX, and character/camera reactions
* [ ] Police blockade spawns, aggro/retreat triggers, and cleanup on clear


* [ ] **Stadium (Level 4):**
* [ ] Dug-in army scripted waves, firing arcs, and destruction states
* [ ] 10,000-fan crowd/bleacher reactions, panics, and collapse triggers
* [ ] Finale transition into `outro-final` without leftover projectiles or HUD overlap



### Levels, Cutscenes & Roster Parity

* [ ] **Levels 1–4:** Sleepy Pines, Fort Plaine, Port Orleander, Port Orleander Downtown (lighting, props, pacing, win/loss triggers)
* [ ] **Cutscenes (`cutscenes.ts` & `lines.txt`):** `intro-1`–`intro-4`, `outro`, `outro-final`; `enter`, `fade`, `walk`, `pose`, `laugh`, `say`, `title`, `card`, `pan`/`back` (including `zoom: 0.75` at 384 px), `shake`, `news` (≤60 chars), `sfx`, `victory`, `wait`
* [ ] **Dialogue & Skip:** All `{LINE_x}` keys resolve per giant; random variants work; bubbles fit ~25 chars ALL CAPS; `Enter` skips with zero stuck fades, camera offsets, or orphaned audio
* [ ] **6 Giants:** Maxine, Jasiri, Fernanda, Ruoqiang + secret Kabira, Monika (unlock flow, ~125-char bios, scale/weight feel, animations)

### Audio, UI & Persistence

* [ ] **SFX & Mix:** `stomp`, `boom`, `roar`, `scream`, `crumble`, `honk`, `victory` (no clipping or overlap bugs)
* [ ] **Flow & Saves:** Results screen stats, replay/next-level loop, secret unlock persistence, restart after game over
