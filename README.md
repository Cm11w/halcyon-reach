# HALCYON REACH — Chart 8 Worlds, Land the Rover, Bring the Crew Home

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Cm11w/halcyon-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Cm11w/halcyon-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete space exploration game for the desktop browser, built from static files with no network requests, no libraries and no image or audio assets — every planet, surface, sound and name is drawn and synthesized by the game's own code.

**The expedition:** fly the survey ship *SSV Halcyon* across the Vesper system. Eight worlds orbit one star — Pellucid, Emberfall, Verdance, Sable, Cinder, Glacier, Halo and Outermost. Scan each world from orbit, land the rover *Patience* on its seeded surface, gather two samples, and write the discovery into the ship's log. Chart all eight worlds and dock at Home Dock before Sol 10 ends.

## How it plays

- **Fly** — WASD/arrows thrust with inertia, Shift boosts, Space brakes. Hold the mouse to burn toward the cursor; click a world to set a course line. Gold arrows at the screen edge point to uncharted worlds.
- **Scan** — hold E in range until the scan ring fills (+40 data). Scanned worlds glow dashed cyan.
- **Land** — press E again at a scanned world. Drive the rover over craters and dust devils, hold E on glowing sample nodes (brine crystal, singing fern, night opal…), then return to the lander. Two samples chart the world.
- **Survive** — fuel and hull are decisions. Asteroid belts bite, the star's wind pushes, and gravity slingshots past planets are free speed. Dock at Depot Kite, Depot Anvil or Home Dock to refuel and patch.
- **Refit** — after charting worlds 2, 4 and 6, choose 1 of 3 upgrades: auxiliary tank, long-eye scanner, Kevlar plating, rover overdrive, slingshot sails, comet scoop.
- **Discover** — three anomaly sites (a listening array, a wreck, a slow comet) reward a detour with bonus data and a log entry.
- **Win / lose** — win by charting all 8 worlds and docking home (graded S/A/B/C); lose if the hull fails, the tanks strand you, or Sol 10 runs out. The end screen shows the full expedition record.
- **Read** — the discovery log narrates every find; M opens the star chart, J the full log, P pauses, R restarts, V mutes the WebAudio synth pad and effects.

## Source layout

- `game/index.html` — the page; loads one ES module, nothing external.
- `game/src/config.js` — every tuned number and named place: worlds, anomalies, depots, refits, controls.
- `game/src/world.js` — the simulation: flight, gravity slingshots, scans, rover surfaces, resources, log, refits, win/lose.
- `game/src/render.js` — all canvas art and screens: star map, planet surfaces, HUD, log, chart, refit bay, end record.
- `game/src/input.js` — keyboard + mouse (thrust vector, course clicks, refit picks).
- `game/src/audio.js` — WebAudio synth: ambient pad plus scan/sample/chart/alarm effects, no audio files.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|orbit|rover|end`) flown by a steering pilot through the real rules.
- `game/src/random.js` — seeded RNG so a seed always builds the same system.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes the dossier with the vendored library.
- `vendor/makefun-game.ts` — the kit library, copied unchanged.

## Run it

Serve `game/` with any static server (for example `node serve.ts`, then open http://localhost:8080), or open `game/index.html` in desktop Chrome. Node 22.18+ runs `main.ts` to build the dossier: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed. An original game: its own idea, art, sounds and names.
