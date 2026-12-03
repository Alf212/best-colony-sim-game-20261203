// Hollowbrook's buildings: what the settlement has raised, what each one does, and how
// the pieces fit together. The definitions themselves live in config.js; this file reads
// the world and answers the questions the HUD and the panels ask about buildings.
import { BUILDINGS, BUILD_ORDER, COTTAGE_POP, STOREHOUSE_BONUS, WORKER_SLOTS } from './config.js';
import { buildingWorkers, popCap, storageCap, windStrength } from './world.js';

/** One line of plain truth about a building, for the info panel. */
export function describeBuilding(state, building) {
  const def = BUILDINGS[building.key];
  if (!building.done) {
    const pct = Math.floor((building.progress / building.buildSteps) * 100);
    return `${def.name} — under construction, ${pct}% raised.`;
  }
  const workers = buildingWorkers(state, building).length;
  switch (building.key) {
    case 'timber': return `${def.name} — ${workers} woodcutter${workers === 1 ? '' : 's'} felling the grove.`;
    case 'farm': return `${def.name} — ${workers} farmer${workers === 1 ? '' : 's'} tending rows ${Math.floor(building.growth * 100)}% ripe.`;
    case 'quarry': return `${def.name} — ${workers} miner${workers === 1 ? '' : 's'} breaking boulders.`;
    case 'windmill': return `${def.name} — turning in a ${windStrength(state).toFixed(1)} breeze, making power.`;
    case 'cottage': return `${def.name} — home to ${COTTAGE_POP} colonists; they sleep here at night.`;
    case 'workshop': return `${def.name} — ${workers === 1 ? 'a smith' : 'no smith'} turning wood, stone and power into tools.`;
    case 'storehouse': return `${def.name} — dry shelves, +${STOREHOUSE_BONUS} storage for everything.`;
    default: return def.name;
  }
}
/** How many buildings of each kind stand, finished or not. */
export function buildingCounts(state) {
  const counts = {};
  for (const key of BUILD_ORDER) counts[key] = { done: 0, raising: 0 };
  for (const b of state.buildings) {
    if (b.done) counts[b.key].done += 1;
    else counts[b.key].raising += 1;
  }
  return counts;
}
/** Open worker slots across the finished production buildings. */
export function openSlots(state) {
  let open = 0;
  for (const b of state.buildings) {
    if (!b.done) continue;
    const slots = WORKER_SLOTS[b.key] || 0;
    open += Math.max(0, slots - buildingWorkers(state, b).length);
  }
  return open;
}
/** The settlement's power picture: mills turning, and what the workshop wants. */
export function powerSummary(state) {
  const mills = state.buildings.filter((b) => b.done && b.key === 'windmill').length;
  const smiths = state.buildings.filter((b) => b.done && b.key === 'workshop').length;
  return {
    mills,
    perDay: Math.round(windStrength(state) * mills * 12),
    smiths,
    wantPerTool: WORKER_SLOTS.workshop ? 1 : 0,
  };
}
/** Small facts for the goal panel: roofs, workers, storage. */
export function settlementSummary(state) {
  return {
    population: state.colonists.length,
    popCap: popCap(state),
    storageCap: storageCap(state),
    buildingsDone: state.buildings.filter((b) => b.done).length,
    buildingsRaising: state.buildings.filter((b) => !b.done).length,
    openSlots: openSlots(state),
  };
}
