# Lantern Run

A 2D side-scrolling platformer. You carry the last flame across three dusk cliffs: run, jump, double-jump, ride moving stones, pocket coins, light lantern checkpoints, and touch the pennant.

The playable game is a canvas renderer plus a small React HUD. Progress (best coin count per cliff, and mute) is stored in the browser. There are no accounts.

## Play

```bash
npm install
npm run dev
```

The dev server listens on port **8080**. Requires Node 22.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server, host `0.0.0.0`, port 8080 |
| `npm run build` | Production build, then the template database migrate step |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Script tests and a few library unit tests |

The game itself does not use the database. `npm run build` still runs `db:migrate` because this app sits on the shared TanStack Start shell.

## How a run works

1. **Title.** Pick a cliff, then **Light the path**. Best coin counts already saved for each cliff are shown as `Best N`, or `Unlit` if you have never cleared it.
2. **Play.** The hint for that cliff stays up for about 7 seconds.
3. **Die.** Spikes or a fall past the kill line put the flame out. You get a short beat, then you are sent back to the last lantern you lit. Coins you already picked up on this attempt stay collected. From the death card you can respawn, restart the cliff (coins reset, you go back to the start), or return to level select.
4. **Clear.** Touch the pennant. Your coin count for that cliff is saved if it beats your previous clear. **Next cliff** continues the run. Coins from cleared cliffs add into the run total.
5. **Finale.** Clearing Thorn Gallery ends the run and shows how many coins you gathered across the three cliffs.

Death auto-respawns after about 1.35 seconds, or immediately on Enter or Space. You are briefly invincible after a respawn so a spike under the lantern does not kill you again on the same frame.

Restart (R, or the button) reloads the current cliff from its original spawn and clears its coins. It does not wipe saved bests.

## Controls

Keyboard, touch, and a standard gamepad all work at once. Left and right cancel out if you hold both.

### Move and jump

| Action | Keyboard | Touch (narrow screens) | Gamepad |
| --- | --- | --- | --- |
| Run left | A, Left | Left | Stick left, or D-pad left |
| Run right | D, Right | Right | Stick right, or D-pad right |
| Jump | Space, W, Up, Z, K | Jump | Face button South (button 0) |
| Double jump | Jump again in the air | Jump again | Same |
| Drop through a thin ledge | Hold S or Down | Hold Down | D-pad down, or stick pushed down |

Jump height is variable: let go early and the upward speed is cut to about half, so a tap is a short hop and a hold is the full jump. There is a short coyote window (you can still jump just after walking off a ledge) and a short input buffer (a jump pressed slightly early still fires when you land).

You get one extra jump in the air. Landing, or using coyote time from the ground, refills it. The two bars under the cliff name are the jumps you still have: both lit on the ground, one after the first jump, none after the double jump.

### Menus

| Action | Keys |
| --- | --- |
| Start the highlighted cliff | Enter or Space |
| Change cliff on the title | A/D or Left/Right, or 1 / 2 / 3 |
| Pause / resume | Esc or P. Enter also resumes |
| Restart the cliff | R |
| Respawn after death | Enter or Space (also happens on its own) |
| Next cliff after a clear | Enter or Space |
| Leave the finale | Enter or Space |

On screen: mute, restart, and pause sit at the top right during play. Touch buttons are hidden from the `md` breakpoint up, so a keyboard is the desktop control.

Arrow keys, Space, and the letter keys above call `preventDefault`, so the page does not scroll while you play.

## The three cliffs

World units are pixels. At a full run, a held jump covers about **228** pixels across and **121** up. A double jump, taken near the top of the first arc, covers about **356** across and **212** up. Gaps and step heights in the cliffs are built around those numbers.

### First Flame

Learn the weight of a short cliff. Run, make a few single-jump gaps, then a step that asks for the second jump. A thin one-way ledge sits early if you want to drop through it. A stone ferry slides across the last gap. One spike patch guards the approach to the pennant. Eight coins. One lantern, just before the spikes.

Signs: "Run & jump", then "Jump again".

### Twin Leap

The far stone only answers a second jump. Hold the first jump, then jump again near the top of the arc. A lift moves vertically, then a ferry moves sideways over a pit. A spike sits on the final ground. Eight coins. One lantern on the high slab before the ferry.

Signs: "Two jumps", then "Ride across".

### Thorn Gallery

Drop through stacked thin ledges (hold Down), then cross three moving stones over a long pit: a short sideways ferry, a longer sideways ferry, and a vertical lift onto the last ground. Nine coins. Two lanterns, one on the first solid slab and one before the last lift.

Signs: "Down drops", then "Last span".

## Rules, precisely

- **Coins** are collected when your center comes within 32 pixels of the coin. They bob. Collected coins stay collected if you die and respawn. Restarting the cliff, or picking it again from the title, puts them back.
- **Checkpoints** are lanterns. Walking into one lights it and moves your respawn point there. Later lanterns do not extinguish earlier ones, but respawn uses the latest one you lit. Lighting one does not cost a coin.
- **Hazards** are spike strips. The hit box is slightly inset from your body, so a graze of the corner is more forgiving than the drawn sprite. Falling below the cliff's kill line is also death.
- **Moving stones** are one-way platforms. You can land on them and drop through them. While you stand on one, the game carries you by the stone's movement since the previous step.
- **Thin ledges** (`oneway` solids) can be landed on from above and dropped through. Solid ground cannot be dropped through.
- **The pennant** ends the cliff when your center overlaps it. You do not have to collect every coin.
- **Best score** is the highest coin count you had at the moment you touched the pennant, stored per cliff. Dying with a lot of coins does not write a best until you finish.

### Save data

`localStorage` key `lantern-run-v1`:

```json
{ "v": 1, "best": { "first-flame": 8, "twin-leap": 5 }, "mute": false }
```

`best` values are coin counts, keyed by level id. Missing keys mean that cliff is still unlit. Clearing site data for the origin deletes the save. Mute is remembered with it.

## Feel and simulation

The body is 26 by 44 pixels. Simulation steps at a fixed 1/60 second, at most five steps per frame, so a stalled tab does not tunnel you through the world.

| Constant | Value | Meaning |
| --- | --- | --- |
| Max run speed | 285 px/s | Caps horizontal speed |
| Ground accel / air accel | 2600 / 1700 | Air control is weaker |
| Ground friction / air drag | 2200 / 240 | You stop quickly on stone, coast in the air |
| Jump / double-jump velocity | -610 / -530 | Up is negative |
| Gravity rise / apex / fall | 1480 / 980 / 2920 | Hang time near the top, fast falls |
| Terminal velocity | 840 | Fall speed cap |
| Coyote time | 0.12 s | Jump still allowed after leaving the ground |
| Jump buffer | 0.13 s | Early presses still count |
| Jump cut | 0.48 | Releasing jump multiplies upward speed by this, once |
| Drop-through | 0.18 s | One-ways are ignored while this timer runs |

Collision is axis-separated: move X and push out of solid walls, then move Y. One-way and moving platforms only catch you if your feet were above them and you are falling. Head bumps against solid ceilings zero your upward speed.

The camera eases toward a point ahead of your facing direction and a little below your head, then locks to whole pixels. A hard landing or a death adds screen shake. `prefers-reduced-motion: reduce` turns shake off.

Sound is a few WebAudio oscillators (no audio files): jump, double jump, coin, lantern, hurt, win. The context starts on the first pointer or key that enters play. Mute persists in the save.

If a sprite fails to load, the runner is drawn as a simple hood and scarf so the cliff is still playable. Platforms, sky, pits, and signs are drawn in code either way.

## Screen flow

`title → play → (pause) → dead | clear | finale`

- **title.** Level cards and Light the path. The canvas behind the card shows the selected cliff.
- **play.** HUD: cliff name, coins `n / total`, jump pips, mute, restart, pause.
- **pause.** "The flame waits." Resume, restart, or back to levels.
- **dead.** "The flame went out." Respawn, restart, or levels.
- **clear.** "The pennant takes it." Next cliff, run it again, or levels.
- **finale.** "The cliffs keep the light." Total coins on this run. Choose a cliff, or start over from First Flame.

## Project map

The game code is small. The rest of `src/lib`, `server/`, and `scripts/` is the TanStack Start app shell (routing, preview bridge, PWA injector). Do not strip that shell if you want `npm run dev` to keep working.

```text
src/routes/index.tsx          Route "/" renders the game
src/components/LanternRun.tsx Title, HUD, pause/death/clear/finale, touch buttons
src/game/engine.ts            Loop, input, camera, drawing, save, phases
src/game/physics.ts           Body, collision, jump tuning
src/game/levels.ts            The three cliffs and moving-platform math
src/game/audio.ts             Oscillator sound effects
src/styles.css                Palette and type
public/sprites/               Runner, coin, flag, spike, lantern frames
```

Sprites are individual PNG frames, feet-aligned, facing right. The engine flips them when you face left.

| Frames | Files |
| --- | --- |
| Idle, 4 | `public/sprites/idle-1.png` … `idle-4.png` |
| Run, 4 | `run-1.png` … `run-4.png` |
| Jump, 4 | `jump-1.png` … `jump-4.png` (chosen from vertical speed) |
| Coin, 4 | `coin-1.png` … `coin-4.png` |
| Flag, spike, lantern | `flag.png`, `spike.png`, `lantern.png` |

`public/og.jpg` and `public/x-banner.jpg` are the share card, described by `src/lib/og/site.json`.

## Adding a cliff

Append an object to `LEVELS` in [src/game/levels.ts](src/game/levels.ts). The title screen maps that array, and keys 1–3 on the title are hard-coded to the first three indexes, so a fourth cliff is selectable by the cards and by Left/Right, not by a number key, until you extend that.

```ts
{
  id: "ash-bridge",          // save key; never rename after players have bests
  name: "Ash Bridge",        // HUD and cards
  blurb: "One sentence.",    // title card
  hint: "Shown for 7s.",     // play hint
  w: 3600,                   // world width
  h: 1000,                   // world height
  killY: 960,                // die if feet pass this
  spawn: { x: 72, y: 716 },  // top-left of the body
  solids: [ /* ground(), slab(), one() */ ],
  movers: [ /* see below */ ],
  coins: [ { id: "unique", x, y } ],
  hazards: [ { x, y, w, h } ],
  checkpoints: [ { id: "unique", x, y } ], // y is the ground the lantern stands on
  goal: { x, y },
  signs: [ { x, y, text } ],
}
```

Helpers in that file:

- `ground(x, y, w)` is a deep solid, 240 pixels tall, from `y` downward.
- `slab(x, y, w)` is a 48-pixel-tall solid.
- `one(x, y, w)` is an 18-pixel one-way ledge.

A mover:

```ts
{
  id: "ferry",     // required; this is what the body rides
  w: 160, h: 22,   // drawn as a one-way stone
  axis: "x",       // or "y"
  rangeA: 2400,    // start of travel along that axis
  rangeB: 2760,    // end of travel
  fixed: 712,      // the other axis
  period: 3.2,     // seconds per full sine cycle
  phase: 0.3,      // radians offset
}
```

Position along the moving axis is `rangeA + (rangeB - rangeA) * (sin(t / period * 2π + phase) + 1) / 2`, so it eases at each end and never stops dead. Keep `id` unique inside the cliff.

Keep required jumps inside what the tuning can do: about 228 pixels across and 121 up for one held jump, about 356 across and 212 up for a double jump taken near the apex. `feelReport()` in [src/game/physics.ts](src/game/physics.ts) recomputes those distances if you change `TUNE`.

Coin ids and checkpoint ids must be unique within the cliff. Level `id` must stay stable if you care about existing `localStorage` bests.

## Stack

- React 19 and TanStack Start / Router, Vite, Tailwind CSS v4
- Canvas 2D for the world. The DOM only draws chrome over the canvas
- TypeScript, path alias `@/` → `src/`
- WebAudio for sound. No audio assets
- Palette: night blue `#121826`, amber `#f0b429`, teal `#2ec4b6`, coral `#e25b45`, cream `#f4efe4`. Display type is Fraunces (Palatino if the webfont is absent). UI type is Outfit

## Accessibility

- Buttons expose names (mute, restart, pause, and the touch holds).
- Focus rings use the teal accent.
- Reduced motion disables screen shake and the CSS scroll smoothing.
- The canvas has an accessible name, `Lantern Run`. The HUD text is real DOM, not drawn into the bitmap, so the coin count and the death card are selectable.
