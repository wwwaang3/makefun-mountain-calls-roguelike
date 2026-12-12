# When the Mountain Calls: The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/wwwaang3/makefun-mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/wwwaang3/makefun-mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original offline browser ASCII roguelike crafted for **When the Mountain Calls** (`u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890`).

## Features
- **9-Region Seeded Mountain Pass**: Ascend from Trailhead (`1/9`) through Pine Scree, Rope Bridge, Ice Shelf, Cairn Hollow, Cloud Ridge, Ash Shrine, and Obsidian Gate to the Summit Vault (`9/9`) — then fight your way back down to Trailhead.
- **One Seed, One Quest & True Clue**: Every seed generates one binding quest (`Recover the Sun-Glass Relic`, `Break the Rime-Bell Curse`, or `Drive Out the Ash-Crown Beast`) plus a verifiable True Clue pointing toward hidden seals and descent hazards.
- **Gear-Driven Tactical Encounters**: Ordinary pass encounters offer 3 distinct tactical options gated or enhanced by carried mountaineering gear (*Steel Crampons*, *Iron Pitons*, *Storm Oil Lantern*, *Bronze Shepherd Bell*, *Wolf-Pelt Cloak*, *Obsidian Wedge*), permanently reshaping map tiles (`=`, `*`, `,`, `.`) and shifting return-pass hazards.
- **Altered Return Pass**: Triggering the Summit Vault reshapes regions `9 -> 1` with collapsed bridge planks, scree slides, spreading whiteout gales, and awakened echoes.
- **100% Self-Contained Static Browser Game**: Zero network requests, zero external assets, crisp ASCII canvas + responsive HUD + procedural Web Audio API sound effects.

## Local Play & Verification
```bash
node serve.ts
# Open http://localhost:8080

MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

## License
MIT (see `LICENSE`).
