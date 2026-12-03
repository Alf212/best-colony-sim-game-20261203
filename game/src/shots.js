// Hollowbrook's screenshot scenes behind ?shot=cover|build|night|harvest. Each one
// plays the real rules forward from a fresh valley for a fixed number of steps,
// steered by a scripted mayor: build orders issued at fixed steps, always on the same
// grass tiles, so the frame is what a real game looks like after those days and the
// same seed always gives the same frame. No step here is faked: every building is
// raised by a builder, every log is hauled by a woodcutter.
import { DAY_STEPS } from './config.js';
import { canPlace, placeBuilding, stepWorld } from './world.js';
import { stepColonists } from './colonists.js';

/** Build orders, in the order the mayor issues them: key, tile, earliest step. */
const ORDERS = [
  { key: 'timber', col: 13, row: 10, at: 60 },
  { key: 'farm', col: 10, row: 8, at: 120 },
  { key: 'quarry', col: 12, row: 14, at: 5000 },
  { key: 'cottage', col: 7, row: 8, at: 8000 },
  { key: 'windmill', col: 11, row: 5, at: 11000 },
  { key: 'workshop', col: 8, row: 6, at: 15000 },
  { key: 'storehouse', col: 7, row: 10, at: 19000 },
];
/** How far each scene plays: day, and how far through it, in fractions of a day. */
const SHOT_STEPS = {
  cover: 13 * DAY_STEPS + Math.floor(DAY_STEPS * 0.4),
  build: 2 * DAY_STEPS + Math.floor(DAY_STEPS * 0.5),
  night: 8 * DAY_STEPS + Math.floor(DAY_STEPS * 0.9),
  harvest: 14 * DAY_STEPS + Math.floor(DAY_STEPS * 0.85),
};
/** The latest step each scene's orders may be issued at. */
const SHOT_ORDER_CUT = {
  cover: 15000,
  build: 120,
  night: 11000,
  harvest: 19000,
};

/**
 * Play the valley forward to `targetSteps`, issuing the mayor's orders as their time
 * comes. An order that the valley cannot yet afford waits for the next step, so a
 * slow harvest only delays a building — it never invents one.
 */
function runForward(game, targetSteps, cutStep) {
  const { state } = game;
  const pending = ORDERS.filter((o) => o.at <= cutStep);
  while (state.totalSteps < targetSteps && !state.over) {
    // Try every order whose time has come: one that the valley cannot yet afford
    // waits, one whose tile can never hold a building is dropped, and a stuck
    // order never blocks the orders behind it.
    for (let i = pending.length - 1; i >= 0; i -= 1) {
      const order = pending[i];
      if (state.totalSteps < order.at) continue;
      if (!canPlace(state, order.key, order.col, order.row)) {
        pending.splice(i, 1);
        continue;
      }
      const built = placeBuilding(state, order.key, order.col, order.row);
      if (built) pending.splice(i, 1);
    }
    stepWorld(state, stepColonists);
  }
}

/**
 * Set the game to the named scene and freeze it: the frame a headless browser then
 * captures is a real render of this code, and the same seed always stages the same
 * frame. Unknown names stage the cover.
 */
export function stageShot(name, game) {
  const scene = name in SHOT_STEPS ? name : 'cover';
  game.startFresh();
  runForward(game, SHOT_STEPS[scene], SHOT_ORDER_CUT[scene]);
  const { state, ui } = game;
  ui.speed = 0;
  ui.buildMenuOpen = false;
  ui.buildSelected = null;
  ui.selectedColonist = null;
  ui.selectedBuilding = null;
  ui.hoverTile = null;
  if (scene === 'cover') {
    // The fullest view: a grown colony, the build menu open over the map, a cottage
    // ghosted on its tile, and Mira inspected in the side panel.
    ui.buildMenuOpen = true;
    ui.buildSelected = 'storehouse';
    ui.hoverTile = { col: 7, row: 10 };
    const mira = state.colonists.find((c) => c.name === 'Mira');
    if (mira) ui.selectedColonist = mira.id;
  } else if (scene === 'build') {
    // The early valley: two buildings up, the mayor about to raise a cottage.
    ui.buildMenuOpen = true;
    ui.buildSelected = 'cottage';
    ui.hoverTile = { col: 7, row: 8 };
  } else if (scene === 'night') {
    // Night over the valley: lamps lit, colonists home asleep.
    ui.buildMenuOpen = false;
  } else if (scene === 'harvest') {
    // Dusk harvest: the farm inspected, its rows ripe, the larder filling.
    const farm = state.buildings.find((b) => b.key === 'farm' && b.done);
    if (farm) ui.selectedBuilding = farm.id;
  }
  return scene;
}
