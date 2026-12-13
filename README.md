# lumen

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ZiRaOmega/lumen/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ZiRaOmega/lumen/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lumen is a maze game that runs in a desktop browser from plain static files: five sealed floors of
stone, walked by a lantern-bearer whose light reaches only a few cells. Each floor hides its sigils in
dead ends, opens a little more as its sconces catch, and keeps its door shut until every sigil is in
hand. Wisps drift through the dark and cost you five seconds when they find you. The compass turns
toward the door, the map fills as you walk, and the run is timed, counted and kept in a ledger.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and play. `main.ts` is the entrypoint: it copies `game/` and
`screenshots/` to `$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes the dossier the judge reads.
`node tools/levelcheck.mjs 200` checks two hundred seeds' floors (reachable, walled on both sides, a
door worth finding); `node tools/shoot.mjs` (with `node serve.ts` running) recaptures the screenshots.

---

<sub>Entered on [make.fun](https://make.fun/?ref=tkdvgdkp&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
