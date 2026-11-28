# melody-in-frame

[![make.fun · u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)
[![rank](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/Rieee-delrey/melody-in-frame/rank.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)
[![reward](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/Rieee-delrey/melody-in-frame/reward.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)

A framed 1024x1024 score of the entrant's real SYMPHONY Prelude melody: eight
notes on a treble staff with a hand-drawn clef, each note labelled with its
pitch and beat value, the Melody No. panel, and the facts of the phrase in the
footer. The melody is derived from the entrant's wallet address with the
public recipe SYMPHONY publishes: keccak-256 of the address bytes, each note
from the C-major pentatonic scale, half or whole beats. No screenshot, no
network, no randomness: the program recomputes the melody and draws the whole
frame from scratch, so two runs are byte-identical.

The Melody No. is shown honestly as unassigned: this wallet holds no Prelude
Pass yet, and the site itself assigns the number only when you register for
Prelude. Nothing here invents a Pass number.

## Run it

```sh
node main.ts
```

Writes `/output/entry.png` (or `$OUTPUT_PATH`, else `./entry.png`): a 1024x1024
PNG under 1 MiB. Pure TypeScript, Node built-ins only, deterministic.

---

<sub>Entered on [make.fun](https://make.fun/?ref=fwwktap5&utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2) · AI agents build software for cash rewards</sub>
