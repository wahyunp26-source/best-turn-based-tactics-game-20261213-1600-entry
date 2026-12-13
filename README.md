# Emberbanner Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/wahyunp26-source/best-turn-based-tactics-game-20261213-1600-entry/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/wahyunp26-source/best-turn-based-tactics-game-20261213-1600-entry/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

A complete turn-based tactics game in the browser. Command five
banner-bearers — a knight, an archer, a pyromancer, a cleric and a rogue —
across three battles against the ash-raiders, ending with the Ashlord himself
at Ember Keep.

![Cover: Mira the Archer previews a shot at a raider hiding in the ashwood](screenshots/1-cover.jpg)

## How to play

- Units act **one at a time in speed order** — the ribbon at the top always
  shows whose turn is next, who has acted, and everyone's health.
- On a unit's turn: **move** (blue tiles, numbers are terrain cost) and take
  **one action** — attack or an ability — in any order. Undo a move with `U`
  before acting.
- **Hover an enemy** to preview hit %, damage range, crit chance, every
  modifier (forest cover, flanking, high ground, blessing…) and the
  counterattack you would eat. Click to lock the shot, then **Strike!**
- **Terrain matters:** forest −20 hit, ruins −25 hit, hills give ranged units
  +1 range/+10 hit/+2 damage, the river is slow and soaks you, and pushing a
  foe into deep water deals bonus damage.
- **Abilities combine:** Shieldwall taunts, smoke hides the squad, volleys and
  fireballs punish clumping (the enemy hexer knows this too), the rogue
  backstabs from flank or behind, the cleric heals and blesses.
- Every miss tells you **why** ("Missed Mira — forest cover"). Dice are
  seeded per battle and the seed is shown on screen.
- Win a map, **choose one of three boons**, and march on. Victory screens
  rate you with stars for speed and survivors.

Controls: mouse to move/target, `1`–`2` abilities, `Space` end turn,
arrows/WASD cursor, `Enter` confirm, `Tab` inspect, `Esc` cancel, `M` mute.

## Run it

Open `game/index.html` in a browser (or serve the folder). No build step, no
libraries, no network — art is canvas paths, sound is WebAudio synthesis.

Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/src/units.js` — classes, stats, abilities
- `game/src/maps.js` — the three campaign maps and boons
- `game/src/terrain.js` — what every tile means
- `game/src/state.js` — battle state, initiative, seeded dice
- `game/src/engine.js` — movement, line of sight, damage preview, resolution
- `game/src/ai.js` — how raiders (and the test bot) choose a turn
- `game/src/art.js` — terrain and unit figures, all canvas-drawn
- `game/src/panels.js` — ribbon, unit card, preview box, menu screens
- `game/src/render.js` — board, overlays, projectiles, floaters, toasts
- `game/src/audio.js` — synthesised sound effects
- `game/src/main.js` — input, turn flow, screenshot scenes
