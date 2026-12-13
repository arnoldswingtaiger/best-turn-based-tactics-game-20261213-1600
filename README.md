# Thornwall Tactics — hold the bridges

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/arnoldswingtaiger/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/arnoldswingtaiger/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game that plays offline in a desktop browser from static files. Built for the [make.fun "Make the best turn-based tactics game" bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

## The game

Seven raiders are crossing the river to burn the thornwall villages; four heroes hold the two bridges. The battle is fought on a 12×8 grid split by a river, and it ends when one side is wiped out.

- **Turn order** — every unit acts one at a time in initiative (speed) order, shown as portrait chips across the top: the active unit is highlighted in gold, units that have acted dim, the fallen grey out.
- **Move, then strike** — on a hero's turn, blue tiles show the movement range (Dijkstra over terrain costs, with a dotted path preview and per-tile cost), then red tiles show who can be attacked. Attacking without moving is allowed too.
- **Four heroes, four specials** (3-round cooldown): Bram the Knight *cleaves* every adjacent foe, Sylvi the Archer fires a *piercing shot* down a line, Odette the Mage lobs a *fireball* with a 3×3 blast preview, and Pell the Cleric *mends* an ally for 15 HP.
- **Terrain matters** — forest costs 2 to enter and gives +3 cover, hills cost 2 and add +2 damage, the river is impassable except at the two plank bridges, and ruin walls block movement entirely.
- **An enemy force with a plan** — orc brutes, goblin skirmishers, dark archers and Mother Hex the hexer hunt the weakest hero they can reach, prefer killing blows, and take cover on the way in. Surviving defenders counterattack.
- Damage numbers, critical hits, HP bars, a battle log, a unit inspector panel, round banners, and victory/defeat screens with full battle statistics (rounds, kills, damage dealt/taken, healing).

## Controls

- **Mouse:** click a blue tile to move, a red tile to attack; hover to preview paths and blasts; buttons for Attack / ★ Special / Wait / Help
- **Keyboard:** WASD/arrows move the cursor, Enter/Space confirm, Tab inspect the next hero, E wait/end turn, Esc cancel targeting, H help, M mute, R restart

All art is drawn on canvas and all sound is synthesised with WebAudio — no assets, no network requests.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step: `game/index.html` plus its ES modules under `game/src/`. Screenshot poses are deterministic, e.g. `?shot=battle&seed=7` (see `shots.json`).

## Layout

- `game/` — the playable game (`index.html`, `src/` split by job: `config` data, `rng`, `logic` movement/combat/AI, `audio`, `render`, `main` turn flow)
- `screenshots/` — four real renders of the game (title and squad, mid-battle movement range on the bridges, fireball targeting, victory tally)
- `main.ts` — the Node 22 entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — tiny static server for local play
- `vendor/makefun-game.ts` — the make.fun dossier library from the kit, unchanged

## License

MIT — see [LICENSE](LICENSE).
