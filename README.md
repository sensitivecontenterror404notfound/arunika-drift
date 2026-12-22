# arunika-drift

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/sensitivecontenterror404notfound/arunika-drift/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/sensitivecontenterror404notfound/arunika-drift/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

ARUNIKA DRIFT — 3D dawn kart racing on a tropical temple island. Drift the dawn temple, skim the lotus pools, ring the bronze gongs. Six karts, three laps, drift-tier boosts, slipstream, hydro-skim pool shortcut, gong mini-turbos, lotus shield / chili boost / coconut drop items, and a sunrise that warms and shortens shadows every lap. Chase camera, dynamic shadows, synthesized WebAudio.

Controls: WASD/arrows drive, SHIFT drift (release for boost), E use item, R restart.

## Run it

```sh
node serve.ts   # or any static server over game/
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=x9jqt966&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)</sub>

## The game

A grand-tour circuit through five living regions — neon **Kota Fajar**, **Kampung Lotus**
with its turning windmill, **Gunung Arunika** climbs, descents and a rock tunnel,
**Pantai Nongsa** palms and fishing boats, and the **Kuil Matahari** temple — under a
living dawn sky with drifting clouds and circling birds. Three bonus routes (city alley,
mountain ridge tunnel, secret beach boardwalk), six signature race-car models you can
choose in the garage, 12 liveries, 13 Beach-Buggy-style abilities (homing rocket, freeze,
lightning, ghost, wings, magnet, bomb, oil, sun star, repair, lotus shield, chili boost,
coco drop), collision damage with pit repair, split-screen two-player, best-lap timing,
live position tower, rain on the final lap, spectators, touch controls and pause.

Controls: WASD/arrows drive, SHIFT drift (release for boost), E item, P pause, R restart.
Garage: keys 1-6 change colour, livery, spoiler, tyres, engine, model; ENTER starts.
Split-screen: add `?multiplayer` (P1 WASD, P2 arrows).

## Module map

- `game/src/trackGeometry.js` — circuit spline, elevation, regions, shortcuts, pads, coins
- `game/src/kartPhysics.js` — heavy arcade kart model, damage, surfaces, hydro-skim
- `game/src/driftAndHydroSkim.js` — drift tiers, gong mini-turbos
- `game/src/itemSystem.js` — 13 abilities, homing rockets, hazards, roulette
- `game/src/aiRacers.js` — five rival drivers, racing line, rubber-banding
- `game/src/threeRenderer.js` — 3D world: regions, tunnel, city, crowds, kart models
- `game/src/garageCustomisation.js` — garage, liveries, model/colour/tyre/engine choices
- `game/src/hudAndMinimap.js` — thumbnail HUD, position tower, lap times, garage panel
- `game/src/audioSynth.js` — synthesized engine and effects, no audio assets
- `game/src/main3d.js` — game loop, split-screen, staged screenshots, dynamic FOV
