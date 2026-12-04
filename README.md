# VOIDLIGHT EXPEDITION — Make the best space exploration game

[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/acakacak099-creator/best-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/acakacak099-creator/best-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Pilot the SS Kestrel across the Reach: eight worlds to chart, scan and land on.
Fuel burns on every thrust, the window closes in 8:00, and three artifacts wait
in the far dark. Scan planets to reveal their resources, dock (slowly!) to
collect, sell cargo at HAVEN RING, and bring all three artifacts home.

- **Fly:** W thrust, A/D or mouse to steer, E scan, F dock, P pause, R restart.
- **Decide:** every burn costs fuel; the far worlds pay the most and cost the most.
- **Win:** all 3 artifacts aboard and docked at HAVEN RING before the window closes.

Static files under `game/` — no build step, no network. `main.ts` copies
`game/` and `screenshots/` to `/output` and writes `dossier.json` with the
kit's `buildDossier`.
