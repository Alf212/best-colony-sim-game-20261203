# Hollowbrook

[![make.fun · best-colony-sim-game-20261203-0200](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/Alf212/best-colony-sim-game-20261203/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200/leaderboard)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/Alf212/best-colony-sim-game-20261203/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)

A valley colony sim for the browser: a top-down settlement on a seeded valley,
built from static files with no network requests and no libraries. Raise timber
camps, grain farms, quarries, windmills, cottages, workshops and storehouses;
feed named colonists who walk to their work, chop, mine, sow and build; and
grow Hollowbrook to 12 souls with a full larder before Day 31.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). Click or press Enter to found the colony.

- **B** — open the build menu, then click a grass tile to raise a building.
- **Click a colonist, then a building** — give them a job there.
- **Click a building or a colonist** — inspect it in the side panel.
- **Space** — pause. **1 / 2 / 3** — time at 1x / 2x / 4x.
- **Right-click / Esc** — cancel a placement, close the menu.
- **R** — found a new colony after the story ends.

## The valley

- Days last 30 seconds at 1x, with dawn, day, dusk and night: colonists work
  by day and walk home to sleep at night, lamps lit around the buildings.
- Four seasons of seven days: farms yield best in Summer and worst in Winter,
  so the larder must be full before the cold comes.
- Production chains: woodcutters fell the grove (stumps regrow in two days),
  miners break boulders, farmers reap at dusk, windmills turn wind into power,
  and the smith turns wood, stone and power into tools that make every worker
  half again as fast.
- Needs that pull against each other: every colonist eats at dawn, a missed
  meal leaves them hungry, and a hungry colonist walks away. Wanderers join
  every third dawn while there is room and food to share.
- Win by reaching 12 colonists with 120 food stored; lose the valley if the
  last fire goes out, or endure to Day 30 with what was built.

## Structure

- `game/src/config.js` — every tunable number, colour and building definition.
- `game/src/rng.js` — the seeded random stream (mulberry32); the game never
  uses `Math.random` or the wall clock for simulation, so a fixed seed replays
  identically.
- `game/src/world.js` — the valley: terrain, resources, days and seasons, dawn
  meals, harvests, and the win and lose conditions.
- `game/src/colonists.js` — named colonists: their jobs, hunger, energy, and
  the walks, chops, mines and builds they do.
- `game/src/buildings.js` — what the settlement has raised and what each
  building does.
- `game/src/render.js` — canvas drawing: tiles, buildings, colonists, the HUD,
  the side panel and the build menu.
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — the screenshot scenes: the real rules played forward
  a fixed number of steps by a scripted mayor.
- `game/src/main.js` — the fixed-step loop and the screens.
