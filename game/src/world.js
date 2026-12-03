// Hollowbrook's world: the valley itself, its resources, its days and seasons, and the
// rules that move time forward. No drawing and no browser in here: step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens. Every number that changes comes from the seeded stream,
// so the same seed and the same orders always grow the same colony.
import {
  BUILDINGS, COTTAGE_POP, DAY_STEPS, FOOD_PER_COLONIST_PER_DAY, GOAL_FOOD, GOAL_POP,
  HUNGER_LEAVE_AT, HUNGER_PER_MISSED_MEAL, JOIN_EVERY_DAYS, JOIN_FOOD_MIN, LAST_DAY,
  MAP_COLS, MAP_ROWS, NAMES, SEASONS, SEASON_DAYS, SEASON_FARM, START_POP_CAP,
  START_RESOURCES, STOREHOUSE_BONUS, BASE_CAP, WORK,
} from './config.js';
import { createRandom, randomInt } from './rng.js';

export const TILE_GRASS = 0;
export const TILE_FOREST = 1;
export const TILE_ROCK = 2;
export const TILE_WATER = 3;
export const TILE_MEADOW = 4;

export const EVENT_DAWN = 1;
export const EVENT_JOIN = 2;
export const EVENT_LEAVE = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_END = 32;
export const EVENT_BUILT = 64;
export const EVENT_HARVEST = 128;

export function tileAt(state, col, row) {
  if (col < 0 || row < 0 || col >= MAP_COLS || row >= MAP_ROWS) return TILE_WATER;
  return state.tiles[row * MAP_COLS + col];
}
export function buildingAt(state, col, row) {
  for (const b of state.buildings) {
    if (b.col === col && b.row === row) return b;
  }
  return null;
}
export function isWalkable(state, col, row) {
  if (col < 0 || row < 0 || col >= MAP_COLS || row >= MAP_ROWS) return false;
  if (tileAt(state, col, row) === TILE_WATER) return false;
  const b = buildingAt(state, col, row);
  return b === null || b.key === 'farm';
}
/** Breadth-first path over walkable tiles; deterministic: neighbours in fixed order. */
export function findPath(state, fromCol, fromRow, toCol, toRow) {
  const start = fromRow * MAP_COLS + fromCol;
  const goal = toRow * MAP_COLS + toCol;
  if (start === goal) return [];
  const prev = new Int32Array(MAP_COLS * MAP_ROWS).fill(-1);
  const queue = [start];
  prev[start] = start;
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    if (cur === goal) break;
    const cc = cur % MAP_COLS;
    const cr = Math.floor(cur / MAP_COLS);
    for (const [dc, dr] of DIRS) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (!isWalkable(state, nc, nr)) continue;
      const ni = nr * MAP_COLS + nc;
      if (prev[ni] !== -1) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  if (prev[goal] === -1) return null;
  const path = [];
  let cur = goal;
  while (cur !== start) {
    path.push({ col: cur % MAP_COLS, row: Math.floor(cur / MAP_COLS) });
    cur = prev[cur];
  }
  path.reverse();
  return path;
}
/** The nearest tile of a kind, by breadth-first distance from a start tile. */
export function nearestTileOf(state, kind, fromCol, fromRow) {
  const seen = new Uint8Array(MAP_COLS * MAP_ROWS);
  const queue = [{ col: fromCol, row: fromRow }];
  seen[fromRow * MAP_COLS + fromCol] = 1;
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let head = 0; head < queue.length; head += 1) {
    const { col, row } = queue[head];
    if (tileAt(state, col, row) === kind && !(col === fromCol && row === fromRow)) {
      return { col, row };
    }
    for (const [dc, dr] of DIRS) {
      const nc = col + dc;
      const nr = row + dr;
      if (nc < 0 || nr < 0 || nc >= MAP_COLS || nr >= MAP_ROWS) continue;
      if (seen[nr * MAP_COLS + nc]) continue;
      seen[nr * MAP_COLS + nc] = 1;
      queue.push({ col: nc, row: nr });
    }
  }
  return null;
}

function scatterTerrain(random, state) {
  state.tiles.fill(TILE_GRASS);
  // A pond in the north-west corner.
  const pond = [[2, 1], [3, 1], [2, 2], [3, 2], [4, 2], [3, 3]];
  for (const [c, r] of pond) state.tiles[r * MAP_COLS + c] = TILE_WATER;
  // Meadow patches.
  for (let i = 0; i < 26; i += 1) {
    const c = randomInt(random, MAP_COLS);
    const r = randomInt(random, MAP_ROWS);
    if (state.tiles[r * MAP_COLS + c] === TILE_GRASS) state.tiles[r * MAP_COLS + c] = TILE_MEADOW;
  }
  // Forest clusters: three groves the woodcutters can work.
  const groves = [[16, 2], [18, 11], [5, 12]];
  for (const [gc, gr] of groves) {
    for (let i = 0; i < 9; i += 1) {
      const c = gc + randomInt(random, 5) - 2;
      const r = gr + randomInt(random, 5) - 2;
      if (c < 0 || r < 0 || c >= MAP_COLS || r >= MAP_ROWS) continue;
      if (state.tiles[r * MAP_COLS + c] === TILE_GRASS) state.tiles[r * MAP_COLS + c] = TILE_FOREST;
    }
  }
  // Boulders for the quarry, east and south.
  const rocks = [[19, 4], [20, 5], [19, 6], [10, 14], [11, 14], [8, 2]];
  for (const [c, r] of rocks) state.tiles[r * MAP_COLS + c] = TILE_ROCK;
  // Stumps remember felled trees; they regrow after two days.
  state.stumps = [];
  // Per-tile decoration picked once from the seed, so the valley never reshuffles.
  state.decor = [];
  for (let i = 0; i < MAP_COLS * MAP_ROWS; i += 1) {
    state.decor.push({ flower: random() < 0.12, tuft: random() < 0.3, shade: random() });
  }
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    tiles: new Array(MAP_COLS * MAP_ROWS).fill(TILE_GRASS),
    decor: [],
    stumps: [],
    buildings: [],
    colonists: [],
    resources: { ...START_RESOURCES },
    day: 1,
    stepInDay: 0,
    totalSteps: 0,
    over: false,
    won: false,
    lost: false,
    ended: false,
    log: [],
    nextColonistId: 1,
    nextBuildingId: 1,
    nameIndex: 0,
    stats: { woodCut: 0, stoneMined: 0, foodGrown: 0, toolsMade: 0, built: 0 },
  };
  scatterTerrain(random, state);
  state.random = random;
  return state;
}

export function popCap(state) {
  let cap = START_POP_CAP;
  for (const b of state.buildings) if (b.done && b.key === 'cottage') cap += COTTAGE_POP;
  return cap;
}
export function storageCap(state) {
  let cap = BASE_CAP;
  for (const b of state.buildings) if (b.done && b.key === 'storehouse') cap += STOREHOUSE_BONUS;
  return cap;
}
export function addResource(state, key, amount) {
  const cap = storageCap(state);
  state.resources[key] = Math.max(0, Math.min(cap, state.resources[key] + amount));
}
export function canAfford(state, cost) {
  return Object.keys(cost).every((k) => state.resources[k] >= cost[k]);
}
export function payCost(state, cost) {
  for (const k of Object.keys(cost)) state.resources[k] -= cost[k];
}
export function seasonIndex(state) {
  return Math.floor(((state.day - 1) / SEASON_DAYS)) % SEASONS.length;
}
export function seasonName(state) {
  return SEASONS[seasonIndex(state)];
}
export function dayFraction(state) {
  return state.stepInDay / DAY_STEPS;
}
/** 0 = dawn, 1 = day, 2 = dusk, 3 = night. */
export function phaseOfDay(state) {
  const f = dayFraction(state);
  if (f < 0.08) return 0;
  if (f < 0.72) return 1;
  if (f < 0.85) return 2;
  return 3;
}
export function isNight(state) {
  return phaseOfDay(state) === 3;
}
export function addLog(state, text) {
  state.log.unshift(`Day ${state.day}: ${text}`);
  if (state.log.length > 40) state.log.length = 40;
}
export function makeColonist(state, job) {
  const name = NAMES[state.nameIndex % NAMES.length];
  state.nameIndex += 1;
  const id = state.nextColonistId;
  state.nextColonistId += 1;
  // New arrivals walk in from the south road.
  const col = 10 + (id % 3) - 1;
  return {
    id, name, job: job || 'idle',
    col, row: MAP_ROWS - 1,
    x: col * 40 + 20, y: (MAP_ROWS - 1) * 40 + 20,
    path: [], pathIndex: 0,
    task: 'idle', taskProgress: 0, taskTarget: null,
    carry: null, carryAmount: 0,
    hunger: 0, energy: 100,
    home: null, workBuilding: null, hasTool: false,
    arrived: false,
  };
}
export function addColonist(state, job) {
  const c = makeColonist(state, job);
  state.colonists.push(c);
  return c;
}
/** A tile can hold a building when it is grass or meadow and empty. */
export function canPlace(state, key, col, row) {
  if (col < 0 || row < 0 || col >= MAP_COLS || row >= MAP_ROWS) return false;
  const t = tileAt(state, col, row);
  if (t !== TILE_GRASS && t !== TILE_MEADOW) return false;
  if (buildingAt(state, col, row)) return false;
  return true;
}
export function placeBuilding(state, key, col, row) {
  const def = BUILDINGS[key];
  if (!def || !canPlace(state, key, col, row) || !canAfford(state, def.cost)) return null;
  payCost(state, def.cost);
  const b = {
    id: state.nextBuildingId, key, col, row,
    done: false, progress: 0, buildSteps: def.buildSteps,
    workers: [], growth: 0,
  };
  state.nextBuildingId += 1;
  state.buildings.push(b);
  return b;
}
export function buildingWorkers(state, building) {
  return state.colonists.filter((c) => c.workBuilding === building.id);
}
export function assignWorker(state, colonist, building) {
  const def = BUILDINGS[building.key];
  if (buildingWorkers(state, building).length >= def.workers) return false;
  colonist.workBuilding = building.id;
  colonist.job = building.key === 'timber' ? 'woodcutter'
    : building.key === 'farm' ? 'farmer'
    : building.key === 'quarry' ? 'miner'
    : building.key === 'workshop' ? 'smith' : 'idle';
  colonist.task = 'idle';
  colonist.taskTarget = null;
  return true;
}
export function unassignWorker(state, colonist) {
  colonist.workBuilding = null;
  colonist.job = 'idle';
  colonist.task = 'idle';
  colonist.taskTarget = null;
}
/** Hand an idle colonist the first open job in the settlement. */
export function autoAssign(state, colonist) {
  for (const b of state.buildings) {
    if (!b.done) continue;
    const def = BUILDINGS[b.key];
    if (def.workers > 0 && buildingWorkers(state, b).length < def.workers) {
      return assignWorker(state, colonist, b);
    }
  }
  return false;
}
/** Give the settlement's tools to its hardest workers, first come first served. */
export function handOutTools(state) {
  const workers = state.colonists.filter((c) => c.job !== 'idle');
  const tools = Math.min(state.resources.tools, workers.length);
  workers.forEach((c, i) => { c.hasTool = i < tools; });
  state.colonists.filter((c) => c.job === 'idle').forEach((c) => { c.hasTool = false; });
}
/** Windmill power: the wind blows harder by day, and the breeze changes each dawn. */
export function windStrength(state) {
  const daySeed = createRandom(state.seed + state.day * 7919);
  return 0.6 + daySeed() * 0.8;
}
function dawnMeals(state) {
  let events = 0;
  // Everyone eats at dawn; a missed meal leaves a colonist hungry.
  for (const c of [...state.colonists]) {
    if (state.resources.food >= FOOD_PER_COLONIST_PER_DAY) {
      state.resources.food -= FOOD_PER_COLONIST_PER_DAY;
      c.hunger = Math.max(0, c.hunger - 40);
    } else {
      c.hunger += HUNGER_PER_MISSED_MEAL;
    }
  }
  const leaving = state.colonists.filter((c) => c.hunger >= HUNGER_LEAVE_AT);
  for (const c of leaving) {
    state.colonists = state.colonists.filter((o) => o !== c);
    addLog(state, `${c.name} left Hollowbrook, hungry and unheard.`);
    events |= EVENT_LEAVE;
  }
  // A wanderer joins every few dawns while there is room and food to share.
  if (state.day % JOIN_EVERY_DAYS === 0 && state.colonists.length < popCap(state)
    && state.resources.food >= JOIN_FOOD_MIN && !state.over) {
    const newcomer = addColonist(state, 'idle');
    addLog(state, `Wanderer ${newcomer.name} arrived from the south road.`);
    events |= EVENT_JOIN;
  }
  return events;
}
function harvestFarms(state) {
  let events = 0;
  const mult = SEASON_FARM[seasonIndex(state)];
  for (const b of state.buildings) {
    if (!b.done || b.key !== 'farm') continue;
    const farmers = buildingWorkers(state, b).length;
    if (farmers === 0) continue;
    const yieldAmount = Math.round(WORK.farmYield * farmers * mult);
    if (yieldAmount > 0) {
      addResource(state, 'food', yieldAmount);
      state.stats.foodGrown += yieldAmount;
      events |= EVENT_HARVEST;
    }
  }
  return events;
}
/**
 * One fixed step of the valley. Colonist movement and work live in colonists.js and are
 * driven from here; this function owns the clock, the dawn, the harvest and the ending.
 */
export function stepWorld(state, stepColonists) {
  if (state.over) return 0;
  let events = 0;
  state.stepInDay += 1;
  state.totalSteps += 1;
  // Windmills turn the wind into power all day long.
  const mills = state.buildings.filter((b) => b.done && b.key === 'windmill').length;
  if (mills > 0) {
    const perStep = (windStrength(state) * mills) / DAY_STEPS * 12;
    addResource(state, 'power', perStep);
  }
  // Dusk: the farms are harvested before the colonists go home.
  if (state.stepInDay === Math.floor(DAY_STEPS * 0.85)) {
    events |= harvestFarms(state);
  }
  // A new day begins at dawn.
  if (state.stepInDay >= DAY_STEPS) {
    state.stepInDay = 0;
    state.day += 1;
    events |= EVENT_DAWN;
    events |= dawnMeals(state);
    // Stumps regrow after two days: trees grow back as forest, boulders as rock.
    for (const s of state.stumps) s.age += 1;
    const regrown = state.stumps.filter((s) => s.age >= 2);
    for (const s of regrown) {
      state.tiles[s.row * MAP_COLS + s.col] = s.kind === 'rock' ? TILE_ROCK : TILE_FOREST;
    }
    state.stumps = state.stumps.filter((s) => s.age < 2);
    if (state.day > LAST_DAY && !state.over) {
      state.over = true;
      state.ended = true;
      addLog(state, 'Thirty days have passed; the valley keeps what it has built.');
      events |= EVENT_END;
    }
    if (state.day % SEASON_DAYS === 1 && state.day > 1) {
      addLog(state, `${seasonName(state)} begins.`);
    }
  }
  // Colonists act: work by day, sleep by night.
  if (stepColonists) events |= stepColonists(state);
  // The goal: twelve colonists and a full larder.
  if (!state.over && state.colonists.length >= GOAL_POP && state.resources.food >= GOAL_FOOD) {
    state.over = true;
    state.won = true;
    addLog(state, `Hollowbrook thrives: ${GOAL_POP} souls and a full larder!`);
    events |= EVENT_WIN;
  }
  if (!state.over && state.colonists.length === 0) {
    state.over = true;
    state.lost = true;
    addLog(state, 'The last fire in Hollowbrook went out.');
    events |= EVENT_LOSE;
  }
  return events;
}
