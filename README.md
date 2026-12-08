# best-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/silentvow09/best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/silentvow09/best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Senja Kickoff** — an original five-a-side soccer game played at sunset, written from scratch in plain JavaScript and rendered on a single canvas. Senja FC (orange) face Arus FC (teal) in a full 90-minute match compressed into three real minutes: kick off, pass, press, tackle, sprint on a stamina budget, charge shots that rise and dip, and watch the crowd erupt when the ball hits the net.

You control Senja's nearest player (WASD / arrow keys to move, Shift to sprint, Space to pass toward the mouse, hold K to charge a shot, J to tackle, L to switch player). Every other player on both teams is AI: team-mates make runs and call for the ball, opponents press the carrier, track back and shoot, and both keepers read the play. An unattended demo mode plays by itself until you take over. All sound — whistle, kicks, the crowd bed, cheers and groans — is synthesised live with WebAudio; there are no audio files and no network calls. The match ends at 90:00 with a full-time result panel and a rematch key.

The code is split by job under `game/src/`: `config.js` (pitch, teams, timing), `random.js` (seeded RNG), `input.js` (keyboard + mouse), `audio.js` (synth sound), `ball.js` (ball physics with height), `players.js` (squads, stamina, movement), `ai.js` (team brains), `match.js` (match state machine) and `render.js` (pitch, players, HUD, crowd).

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a browser. No build step and no dependencies — Node 22 and a browser are all you need.

---

<sub>Entered on [make.fun](https://make.fun/?ref=r2192ssr&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
