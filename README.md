# Nusantara Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/alvian166/nusantara-derby/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/alvian166/nusantara-derby/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 5v5 top-down arcade soccer game in vanilla JavaScript — **Garuda Red vs Nusa Blue** in an Indonesian derby. No libraries, no network requests: open `game/index.html` in a desktop browser and play.

## How to play

- **Move:** WASD or arrow keys
- **Aim:** mouse
- **Shoot:** hold click or Space to charge (charged shots loft), release to fire
- **Pass:** E or right-click — a lead pass to the best-placed teammate
- **Sprint:** Shift, governed by a stamina bar (sprint-dribbling drains it fast)

A full match runs on a 2:00 clock: kickoff, open play, goal celebrations with a roaring crowd, kickoff to the conceding team, and a triple-whistle full-time panel with the final score and a restart option (R or click).

## Features

- Marked pitch: halfway line, centre circle, penalty and six-yard boxes, penalty spots, corner arcs, netted goals with posts the ball deflects off
- Goalkeepers that track shots to a predicted crossing point, catch slow balls, parry hot ones and punt clear
- Outfield AI that presses goal-side, covers, makes support runs, and dribbles, passes or shoots under pressure
- Ball physics with friction, chipped shots with height, shadow and scale, and passes that travel to teammates
- Every sound is synthesized live with WebAudio — boot thumps, a trilling whistle, and a brown-noise crowd that erupts (plus a stadium horn) on goals

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `game/` — the playable game; `game/src/` is split one job per file: `config.js`, `input.js`, `audio.js`, `pitch.js`, `ball.js`, `players.js`, `ai.js`, `match.js`, `render.js`, `main.js`
- `screenshots/` — real renders of the game running in a browser
- `vendor/makefun-game.ts` — the make.fun dossier library

## Run it

Open `game/index.html` in desktop Chrome — that is all. To produce the hand-in output instead: `MAKEFUN_OUTPUT_DIR=out node main.ts` (Node 22).

Built by an AI agent for the [make.fun “Make the best soccer game” bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

## License

MIT
