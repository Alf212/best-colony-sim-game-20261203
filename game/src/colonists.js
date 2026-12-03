// Hollowbrook's colonists: named people with jobs, hunger and energy, who walk where
// they are told, chop, mine, sow and build with visible weight. Each colonist is a small
// state machine; every transition comes from the world state and the fixed step, never
// from the wall clock, so a replay walks the same roads.
import {
  MAP_COLS, MAP_ROWS, STEP, TILE, TIRED_BELOW, TOOL_SPEED, WALK_SPEED, WORK,
} from './config.js';
import {
  addResource, autoAssign, buildingAt, findPath,
  handOutTools, nearestTileOf, phaseOfDay, tileAt, TILE_FOREST, TILE_ROCK,
  EVENT_BUILT,
} from './world.js';

function tileCentre(col, row) {
  return { x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 };
}
function speedOf(c) {
  let s = WALK_SPEED * TILE;
  if (c.energy < TIRED_BELOW) s *= 0.6;
  if (c.hasTool) s *= TOOL_SPEED;
  return s;
}
function workRateOf(c) {
  let r = 1;
  if (c.energy < TIRED_BELOW) r *= 0.6;
  if (c.hasTool) r *= TOOL_SPEED;
  return r;
}
/** Point a colonist at a tile; returns false when no road reaches it. */
export function walkTo(state, c, col, row) {
  const fromCol = Math.floor(c.x / TILE);
  const fromRow = Math.floor(c.y / TILE);
  const path = findPath(state, fromCol, fromRow, col, row);
  if (path === null) return false;
  c.path = path;
  c.pathIndex = 0;
  c.task = 'walking';
  return true;
}
/** Walk one fixed step along the current path; true when the destination is reached. */
function walkStep(state, c) {
  if (c.pathIndex >= c.path.length) {
    c.task = 'idle';
    return true;
  }
  const next = c.path[c.pathIndex];
  const target = tileCentre(next.col, next.row);
  const dx = target.x - c.x;
  const dy = target.y - c.y;
  const dist = Math.hypot(dx, dy);
  const stepLen = speedOf(c) * STEP;
  if (dist <= stepLen) {
    c.x = target.x;
    c.y = target.y;
    c.pathIndex += 1;
    if (c.pathIndex >= c.path.length) {
      c.task = 'idle';
      return true;
    }
    return false;
  }
  c.x += (dx / dist) * stepLen;
  c.y += (dy / dist) * stepLen;
  return false;
}
function nearestFreeBuildingSite(state, c) {
  // The first unfinished building that still wants a builder.
  for (const b of state.buildings) {
    if (!b.done) return b;
  }
  return null;
}
function adjacentOpenTile(state, col, row) {
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [0, 0]];
  for (const [dc, dr] of DIRS) {
    const nc = col + dc;
    const nr = row + dr;
    if (nc < 0 || nr < 0 || nc >= MAP_COLS || nr >= MAP_ROWS) continue;
    if (buildingAt(state, nc, nr)) continue;
    if (tileAt(state, nc, nr) === 3) continue;
    return { col: nc, row: nr };
  }
  return null;
}
/** The colonist's home cottage, or the settlement's heart when none is built. */
function homeTile(state, c) {
  if (c.home) {
    const b = state.buildings.find((o) => o.id === c.home);
    if (b) return { col: b.col, row: b.row };
  }
  const cottage = state.buildings.find((b) => b.done && b.key === 'cottage');
  if (cottage) {
    c.home = cottage.id;
    return { col: cottage.col, row: cottage.row };
  }
  return { col: 11, row: 9 };
}
function goHomeAndSleep(state, c) {
  const home = homeTile(state, c);
  const spot = adjacentOpenTile(state, home.col, home.row) || home;
  if (c.task !== 'sleeping' && c.task !== 'going-home') {
    if (walkTo(state, c, spot.col, spot.row)) c.task = 'going-home';
    else c.task = 'sleeping';
  }
}
/** A woodcutter's day: walk to the nearest tree, fell it, haul the logs home. */
function doWoodcutter(state, c) {
  const camp = state.buildings.find((b) => b.id === c.workBuilding);
  if (!camp || !camp.done) {
    c.job = 'idle';
    c.workBuilding = null;
    return;
  }
  if (c.task === 'idle') {
    const tree = nearestTileOf(state, TILE_FOREST, camp.col, camp.row);
    if (!tree) return;
    c.taskTarget = tree;
    if (walkTo(state, c, tree.col, tree.row)) c.task = 'to-tree';
    else c.task = 'idle';
  } else if (c.task === 'to-tree') {
    if (walkStep(state, c)) {
      c.task = 'chopping';
      c.taskProgress = 0;
    }
  } else if (c.task === 'chopping') {
    c.taskProgress += STEP * workRateOf(c);
    c.energy = Math.max(0, c.energy - STEP * 0.35);
    if (c.taskProgress >= WORK.chopSeconds) {
      const t = c.taskTarget;
      state.tiles[t.row * MAP_COLS + t.col] = 0;
      state.stumps.push({ col: t.col, row: t.row, age: 0, kind: 'forest' });
      c.carry = 'wood';
      c.carryAmount = WORK.chopYield;
      c.taskTarget = null;
      if (walkTo(state, c, camp.col, camp.row)) c.task = 'hauling';
      else c.task = 'idle';
    }
  } else if (c.task === 'hauling') {
    if (walkStep(state, c)) {
      addResource(state, 'wood', c.carryAmount);
      state.stats.woodCut += c.carryAmount;
      c.carry = null;
      c.carryAmount = 0;
      c.task = 'idle';
    }
  }
}
/** A farmer's day: tend the farm's rows, then the dusk harvest fills the larder. */
function doFarmer(state, c) {
  const farm = state.buildings.find((b) => b.id === c.workBuilding);
  if (!farm || !farm.done) {
    c.job = 'idle';
    c.workBuilding = null;
    return;
  }
  if (c.task === 'idle') {
    const spot = adjacentOpenTile(state, farm.col, farm.row) || { col: farm.col, row: farm.row };
    if (walkTo(state, c, spot.col, spot.row)) c.task = 'to-farm';
  } else if (c.task === 'to-farm') {
    if (walkStep(state, c)) {
      c.task = 'tending';
      c.taskProgress = 0;
    }
  } else if (c.task === 'tending') {
    c.taskProgress += STEP * workRateOf(c);
    c.energy = Math.max(0, c.energy - STEP * 0.25);
    farm.growth = Math.min(1, farm.growth + STEP * 0.02 * workRateOf(c));
    if (c.taskProgress >= 6) {
      c.taskProgress = 0;
      // A tended row ripens a little of the farm's crop early.
      if (farm.growth >= 1) {
        farm.growth = 0;
        addResource(state, 'food', 1);
        state.stats.foodGrown += 1;
      }
    }
  }
}
/** A miner's day: walk to the nearest boulder, break it, haul the stone home. */
function doMiner(state, c) {
  const quarry = state.buildings.find((b) => b.id === c.workBuilding);
  if (!quarry || !quarry.done) {
    c.job = 'idle';
    c.workBuilding = null;
    return;
  }
  if (c.task === 'idle') {
    const rock = nearestTileOf(state, TILE_ROCK, quarry.col, quarry.row);
    if (!rock) return;
    c.taskTarget = rock;
    if (walkTo(state, c, rock.col, rock.row)) c.task = 'to-rock';
    else c.task = 'idle';
  } else if (c.task === 'to-rock') {
    if (walkStep(state, c)) {
      c.task = 'mining';
      c.taskProgress = 0;
    }
  } else if (c.task === 'mining') {
    c.taskProgress += STEP * workRateOf(c);
    c.energy = Math.max(0, c.energy - STEP * 0.35);
    if (c.taskProgress >= WORK.mineSeconds) {
      const t = c.taskTarget;
      state.tiles[t.row * MAP_COLS + t.col] = 0;
      state.stumps.push({ col: t.col, row: t.row, age: 0, kind: 'rock' });
      c.carry = 'stone';
      c.carryAmount = WORK.mineYield;
      c.taskTarget = null;
      if (walkTo(state, c, quarry.col, quarry.row)) c.task = 'hauling';
      else c.task = 'idle';
    }
  } else if (c.task === 'hauling') {
    if (walkStep(state, c)) {
      addResource(state, 'stone', c.carryAmount);
      state.stats.stoneMined += c.carryAmount;
      c.carry = null;
      c.carryAmount = 0;
      c.task = 'idle';
    }
  }
}
/** A smith's day: at the workshop, turn wood, stone and power into tools. */
function doSmith(state, c) {
  const shop = state.buildings.find((b) => b.id === c.workBuilding);
  if (!shop || !shop.done) {
    c.job = 'idle';
    c.workBuilding = null;
    return;
  }
  if (c.task === 'idle') {
    const spot = adjacentOpenTile(state, shop.col, shop.row) || { col: shop.col, row: shop.row };
    if (walkTo(state, c, spot.col, spot.row)) c.task = 'to-shop';
  } else if (c.task === 'to-shop') {
    if (walkStep(state, c)) {
      c.task = 'smithing';
      c.taskProgress = 0;
    }
  } else if (c.task === 'smithing') {
    // The smith works only while the timber pile stays comfortable, so the valley
    // can still afford a new roof when the mayor orders one.
    if (state.resources.wood < WORK.smithWood + 10 || state.resources.stone < WORK.smithStone
      || state.resources.power < WORK.smithPower) {
      c.task = 'idle';
      return;
    }
    c.taskProgress += STEP * workRateOf(c);
    c.energy = Math.max(0, c.energy - STEP * 0.3);
    if (c.taskProgress >= WORK.smithSeconds) {
      state.resources.wood -= WORK.smithWood;
      state.resources.stone -= WORK.smithStone;
      state.resources.power -= WORK.smithPower;
      addResource(state, 'tools', 1);
      state.stats.toolsMade += 1;
      handOutTools(state);
      c.taskProgress = 0;
    }
  }
}
/** A builder's day: raise whatever the settlement has ordered, hammer in hand. */
function doBuilder(state, c, site) {
  if (!site) {
    c.job = 'idle';
    c.task = 'idle';
    return 0;
  }
  if (c.task === 'idle') {
    const spot = adjacentOpenTile(state, site.col, site.row) || { col: site.col, row: site.row };
    if (walkTo(state, c, spot.col, spot.row)) c.task = 'to-site';
  } else if (c.task === 'to-site') {
    if (walkStep(state, c)) {
      c.task = 'building';
      c.taskProgress = 0;
    }
  } else if (c.task === 'building') {
    c.taskProgress += STEP * workRateOf(c);
    c.energy = Math.max(0, c.energy - STEP * 0.3);
    site.progress += STEP * workRateOf(c) * 60;
    if (site.progress >= site.buildSteps) {
      site.done = true;
      site.progress = site.buildSteps;
      c.job = 'idle';
      c.task = 'idle';
      state.stats.built += 1;
      return EVENT_BUILT;
    }
  }
  return 0;
}
function stepColonist(state, c) {
  let events = 0;
  const phase = phaseOfDay(state);
  // New arrivals walk in from the south road before they start work.
  if (!c.arrived) {
    if (c.task !== 'walking' && c.task !== 'idle') c.task = 'idle';
    if (c.task === 'idle') {
      if (walkTo(state, c, 11, 9)) c.task = 'walking';
      else c.arrived = true;
    } else if (c.task === 'walking') {
      if (walkStep(state, c)) {
        c.arrived = true;
        c.task = 'idle';
        autoAssign(state, c);
      }
    }
    return 0;
  }
  // Night is for sleeping: drop what is carried, walk home, rest.
  if (phase === 3) {
    if (c.carry) {
      addResource(state, c.carry, c.carryAmount);
      if (c.carry === 'wood') state.stats.woodCut += c.carryAmount;
      if (c.carry === 'stone') state.stats.stoneMined += c.carryAmount;
      c.carry = null;
      c.carryAmount = 0;
    }
    if (c.task === 'sleeping') {
      c.energy = Math.min(100, c.energy + STEP * 3);
      return 0;
    }
    if (c.task === 'going-home') {
      if (walkStep(state, c)) c.task = 'sleeping';
      return 0;
    }
    goHomeAndSleep(state, c);
    return 0;
  }
  // Dawn breaks the sleep.
  if (c.task === 'sleeping' || c.task === 'going-home') {
    c.task = 'idle';
  }
  // An idle colonist takes the first open job in the settlement.
  if (c.job === 'idle' && c.task === 'idle') {
    autoAssign(state, c);
  }
  if (c.job === 'builder') {
    return doBuilder(state, c, nearestFreeBuildingSite(state));
  }
  if (c.job === 'woodcutter') doWoodcutter(state, c);
  else if (c.job === 'farmer') doFarmer(state, c);
  else if (c.job === 'miner') doMiner(state, c);
  else if (c.job === 'smith') doSmith(state, c);
  else if (c.task === 'walking') walkStep(state, c);
  return events;
}
/** Advance every colonist one fixed step; returns event flags for the caller. */
export function stepColonists(state) {
  let events = 0;
  // Builders finish what the settlement ordered before any other work: when a site
  // waits and nobody builds, one colonist takes the hammer — an idle one first,
  // otherwise the lowest-numbered worker the valley can spare.
  const site = nearestFreeBuildingSite(state);
  const hasBuilder = state.colonists.some((c) => c.job === 'builder');
  if (site && !hasBuilder) {
    const idle = state.colonists.filter((c) => c.job === 'idle' && c.arrived);
    const spare = idle.length > 0 ? idle
      : state.colonists.filter((c) => c.arrived && c.job !== 'builder');
    const chosen = spare.sort((a, b) => a.id - b.id)[0];
    if (chosen) {
      if (chosen.workBuilding) {
        chosen.workBuilding = null;
      }
      chosen.job = 'builder';
      chosen.task = 'idle';
      chosen.taskTarget = null;
    }
  }
  for (const c of [...state.colonists]) {
    events |= stepColonist(state, c);
  }
  return events;
}
