# Small Worlds Arcade

Ten original games in a shared browser cabinet. Everything runs locally with Canvas 2D, ES modules, and optional Web Audio; there are no runtime dependencies, accounts, external assets or network calls.

## Run

Serve the extracted collection root using `python3 -m http.server 8000`, then open `/arcade/`. ES modules need HTTP; opening the HTML file directly is not supported. A current desktop or mobile browser is required.

## Cartridges

### Ring Runner

Fly a fixed course of three sectors, each with its own rule, keeping three shields. Standard pace has eight rings per sector (24); Easygoing has six wider rings per sector (18), slower flight, fewer rocks and gentler movement.

1. **Low orbit.** Still rings over a ringed planet: learn the line.
2. **Debris field.** The rings drift, and rocks cross the lane between them. A rock costs a shield.
3. **Nebula.** The rings breathe, shrinking to about three quarters of their width and opening again. Go through while they are open.

- Steer with arrows/WASD, hold the on-screen arrows, or drag the view to aim. Hold Space (or the Boost button) to boost.
- A pass earns 100 points, a center pass 150, and a streak adds up to 100 per ring. Boost flies 45% faster and scores half as much again per ring. It drains while held, and center passes (more) and clean passes (less) refill it.
- A missed ring or a rock costs a shield; three end the run. A shield cell waits a short detour off the line in the debris field and the nebula; with full shields it is worth 250 points.
- Each sector closes with a medal: gold for every ring with at least 60% dead center, silver for every ring, bronze for half. A finished run is graded S to C against the best score possible without boost.
- The course is deliberately repeatable, so personal bests at a given pace are comparable. Bests from the original one-sector course are kept under their old key and not compared with this one.
- Crossing detection interpolates the ship position, and the run's clock, at each ring and rock plane, rather than judging a later frame position. A drifting or breathing ring is judged where it was at the moment of crossing.

The scene (`flight3d.js`) is a chase camera behind a faceted ship, with lit rings drawn in two halves so the ship passes between them, a sky for each sector (a ringed planet, a broken moon and its debris, a nebula with the star the course ends at), lit rocks, an engine trail and dust that streaks on boost. Before a run the camera circles the ship; at the start it swings round behind it; at the finish it pulls back. With reduced motion the camera does not circle, swing, bank or shake.

### The Green Room

A moth hovers over the entrance chamber. Read the three symbols at the bottom and walk over the matching disks in order. Each solved chamber opens a shortcut, deactivates that floor's beetles and adds a shield against a warden catch. A sting drains stamina and briefly slows you down. Press E or tap Pulse to break the sting, stun enemies and trace a route to a crystal or the exit. These layouts use a new time record key, `maze-v3`, preserving older records.

Three generated floors, each with three crystals and a locked door down. There is no time limit, but a warden walks the last floor.

- **Floor 1, The Green Room**: lit by ceiling lamps. Learn how the halls work.
- **Floor 2, The Dark**: no lamps. Your lantern reaches a few steps (farther on Easygoing), and the crystals light the halls around them. Some walls are knocked through, so there are loops.
- **Floor 3, The Warden**: a hooded figure with a lamp wanders the halls. If it sees you, it follows the shortest way to you until it loses sight for a few seconds. A catch costs a spark and sends you back to the stairs; crystals you have found stay found. With no sparks left, the run is over.
- Up/W moves forward; Down/S backs up. Left/A and Right/D turn. Hold Space or Shift (Run on a phone) to run. Running is half again as fast and drains your breath; empty it and you are winded until a third comes back.
- The minimap fills in as you explore and records your trail. Reveal map shows the whole floor. On floor 3 the warden appears on the map only while it is in sight of you.
- New maze generates a different set of three floors. Every floor's crystals, exit and the warden's start are reachable, and the warden starts at least six steps from you. Records store the fastest escape from all three floors for the exact seed and pace (`maze-v2`; times from the old single floor are kept but not compared).

The scene (`room3d.js`) is real 3D in Canvas 2D: wall panels in each floor's material (boards and a rail, stone blocks, brick), floors and ceilings with joints and beams, and light from ceiling lamps, the crystals, the exit, your lantern and the warden's lamp. Fixed lights are worked out once per floor with line-of-sight, so light does not pass through walls. Only the halls in view are drawn. Before a run the camera circles above the floor; at the start of each floor it swoops down from above into your eyes, giving a glimpse of the layout; it bobs as you walk, widens as you run, shakes when you are caught, and rises out of the maze when you escape. With reduced motion there is no circling, swoop, bob or shake.

### Sky Stack

Drop the moving slab over the tower. Every overhang is cut from the next footprint and falls away. The active lane alternates each level. The climb has three stages, a third of the levels each:

- **Morning**: plain stacking. Find your timing.
- **Wind**: gusts speed the slab up and slow it down; an arrow shows gust and lull.
- **Sway**: the whole tower leans back and forth. The slab rides the lean across its lane, so only your timing along the lane matters, but you must drop where the leaning top will be.
- Press Space, tap the tower, or click Drop block. Complete 18 levels on Standard or 12 on Easygoing (slower, gentler gusts, less sway).
- Close drops snap into place. Three perfect drops in a row grow the slab back a little each time, never past the starting size.
- A dotted outline marks the top at the slab's height, and the slab's shadow on the top shows what you would keep.
- A miss ends the run. A finished climb gets a grade from S to C, weighing perfect drops and the footprint left. Records use `stack-v2`; scores from before the stages are kept but not compared.

The scene (`stack3d.js`) builds the tower on a rooftop above a small city, through a morning sky, a windy afternoon among drifting clouds, and a night of stars and lit windows when each slab's edge glows. The camera rises with the tower, nudges on each drop, and pulls back at the end to show the whole climb; before a run it circles the roof. With reduced motion the camera holds still and the sky changes at once.

### More games

| Game | Objective | Controls |
| --- | --- | --- |
| Apex Pass | Beat three gate timers through mountain traffic. Pass close to refill turbo. | Drag or steer left and right. Down brakes and Space boosts. |
| Quiet Descent | Touch down on three moon pads. Keep both velocities green and the landing gear level. | Tilt with left or right and fire thrusters with Space. |
| Harbor Watch | Shoot down four waves of drones before they reach the beacon. | Drag to fire, or turn with left and right and hold Space. Up sends a surge. |
| Prism Relay | Route light through every diamond into the receiver on eight boards. | Tap a mirror, or move with the arrows and flip with Space. |
| Corner Pocket | Clear three racks of billiard balls before running out of shots. | Pull back anywhere and release. Left and right aim, up and down set power, Space shoots. |
| Ember Vault | Cross three foundries. Pick up two keys per gate and land on the flags to set checkpoints. | Move left or right and jump twice with Space or a tap. |
| Alloy Ring | Win three robot boxing bouts. Time a guard for a parry. | Left and right move, Space punches, down guards, up spends a full meter. |

### My island

Each game lists three milestones. The first time you reach one on either pace, its crate goes to your island immediately, even if the run ends early. Open a crate to place a new piece. Choose any of the 30 pieces you have found, then tap a tile on the 6 by 6 island to move it or swap it with another. With a keyboard, focus the island, move with the arrows and press Enter. This collection uses the local browser key `brandon-arcade-island-v1`. Clearing site data removes the island. When storage is unavailable, it lasts for the current visit.

## Controls and behavior

Play, Restart, Pause/Resume and pace controls are visible outside the canvas. Escape or P pauses/resumes while focus is in the arcade cabinet. Switching tabs/windows, hiding the document or scrolling the game out of view pauses gameplay. Starting/resuming restores focus to the canvas. Touch arrows track pointer capture and cancellation so movement cannot remain stuck after a gesture ends.

Sound is off by default and can be enabled explicitly. It uses short, quiet synthesized cues and fails gracefully if Web Audio is unavailable. Gameplay never requires sound. The title scene can move before Play. Reduced-motion preferences disable decorative transitions, but game motion remains part of the requested interaction.

Scores, crystals, levels, status, controls and completion messages are exposed as DOM text. The moving worlds are still primarily visual; these games are not claimed to be fully playable without vision.

## Code

- `engine.js`: pure game rules, seeded maze generation, collision geometry, scoring, record validation and DDA ray intersections.
- `render.js`: the entry point for all ten games and their covers.
- `games.js` and `paint.js` register the additional games and share drawing helpers.
- `garden.js` handles beetles, seals and the pulse route.
- `island.js` and `collection.js` draw the island, check milestones and save the collection.
- `flight3d.js`: Ring Runner's scene and cameras.
- `room3d.js`: The Green Room's scene, lights and cameras.
- `stack3d.js`: Sky Stack's scene, skies and camera.
- `gl2d.js`, `gpu.js`, `lit3d.js`: the graphics card path (see below).
- `app.js`: input, fixed-step loop, UI, pause handling, optional sound and local records.
- `index.html`, `app.css`: cabinet UI and responsive layout.
- `../shared/`: shared canvas sizing, base styling and storage utilities.

Simulation runs at a fixed 90 Hz while rendering follows the browser. Time accumulation is bounded after a stalled frame; returning from a hidden state never fast-forwards a run. The render loop sleeps when idle, paused, hidden or offscreen, aside from briefly finishing a feedback transition.

## Graphics card

The three 3D scenes draw on the graphics card when WebGL 2 is available. `gl2d.js` is a small Canvas 2D look-alike on WebGL 2: the scenes' own 2D calls (paths, strokes with round caps and joins, linear and radial gradients, additive glow, one circular clip) become one batched triangle draw in painter's order. The visible canvas stays a 2D canvas: `present()` copies the card's picture into it, and the HUD, text and overlays draw on the real context afterward. With the card the picture is the same as the 2D drawing (mean pixel difference under 1 of 255 in the pictures kept with the change).

`gpu.js` decides whether the card is used and makes the context through the site's shared module (`../shared/card.js`, a copy of `public/gpu/card.js`). The 2D drawing is the fallback and is kept as it was: no WebGL 2, WebGL in software, `?gpu=off`, `?arcade=2d` and any error while drawing on the card all use it. A weak card steps down through the shared pacer (`studioCard.pacer`: no smoothing, half resolution, then none of the extras below); frame time is never read back from the picture.

`?full=names` removes compromises of the 2D drawing on the card, one switch at a time, for judging (remembered for the visit; `?full=off` clears it, `?full=all` turns every one on):

- `nebula`, `fade`, `depth`: Ring Runner's nebula clouds drawn at full size (the 2D drawing draws them at a quarter of the size and scales them up), rocks, scenery and shield cells that fade in over the last 40 units instead of popping in, and a depth buffer for rocks, ship and rings in place of sorting by average depth.
- `light`, `halls`, `detail`, `trail`: The Green Room's per-pixel lit floor, walls and ceiling with exact shadows (`lit3d.js`), every hall in view, material lines at any distance, and every step of the chalk trail.
- `order`, `shadow`: Sky Stack's buildings, slabs and offcuts in exact depth order with a depth buffer, and shadows cast along the stage's light and as dark as its sun: the tower's own on the rooftop it stands on, and the moving slab's on the top (the 2D drawing has one fixed rectangle that lies wholly under the slab, so it never shows).
- `dpr`: the canvas at the device's own pixel density instead of at most 2.

The 2D drawing has none of these; a 2D context has no `full` set, so the scenes draw as before.

## Validation

`tests/arcade.test.mjs` in the source collection exercises:

- Steering through every ring at both paces, three-miss failure, and crossing-plane hit detection.
- Paused-state invariance and fresh replay state.
- 500 generated maze seeds at each pace: three distinct crystals, a distinct exit, and reachability of every target.
- Locked-exit rules, single collection per crystal, successful escape, wall clearance and exact DDA intersections.
- Tower overlap cuts, missed placements, perfect streaks, both completion targets and double-tap protection.
- Malformed saved-record rejection and faster-only completed-maze records.

Run `node --test tests/*.test.mjs` from the collection root. The expansion tests play all seven added games at both paces and check maze routes, rewards and save validation. These are rule tests, not a claim of exhaustive physical-device or browser testing. Rendering and controls also need visual browser QA before publication.

## Data and limits

Local records use `brandon-arcade-records-v2` and are validated on read. They stay on the current browser; clearing site data removes them. At most 100 record entries are retained. Storage failure leaves play available with in-memory records for the current visit.

These are short original arcade games, not large commercial titles. No online multiplayer, leaderboard, cloud saves, imported game assets, or external game rules are included.
