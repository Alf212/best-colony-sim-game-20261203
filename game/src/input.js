// Hollowbrook's input: mouse and keyboard, translated from window pixels into the
// game's fixed 1280x720 logical area. Clicking is how the valley is run: pick a
// building in the build menu and raise it on a grass tile, or pick a colonist and
// then a building to give them a job.
import { BUILDINGS, FIELD, MAP_COLS, MAP_ROWS, MAP_X, MAP_Y, PANEL_X, TILE } from './config.js';
import { addLog, assignWorker, buildingAt, canPlace, placeBuilding, unassignWorker } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function toLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const ox = (rect.width - FIELD.width * scale) / 2;
  const oy = (rect.height - FIELD.height * scale) / 2;
  return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
}
function inside(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}
function tileFromPoint(p) {
  const col = Math.floor((p.x - MAP_X) / TILE);
  const row = Math.floor((p.y - MAP_Y) / TILE);
  if (col < 0 || row < 0 || col >= MAP_COLS || row >= MAP_ROWS) return null;
  return { col, row };
}
function colonistNear(state, p) {
  let best = null;
  let bestDist = 16;
  for (const c of state.colonists) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}
function tryPlace(game, col, row) {
  const { state, ui } = game;
  const key = ui.buildSelected;
  if (!key) return false;
  const def = BUILDINGS[key];
  if (!canPlace(state, key, col, row)) return false;
  const b = placeBuilding(state, key, col, row);
  if (!b) return false;
  addLog(state, `Ordered a ${def.name}; a builder will raise it.`);
  return true;
}
function handleClick(game, p) {
  const { state, ui } = game;
  if (game.screen === SCREEN_TITLE) {
    if (p.x >= FIELD.width / 2 - 130 && p.x <= FIELD.width / 2 + 130 && p.y >= 440 && p.y <= 496) {
      game.start();
    }
    return;
  }
  if (game.screen === SCREEN_OVER) {
    game.restart();
    return;
  }
  // Time controls in the top bar.
  for (const btn of ui.speedButtons || []) {
    if (inside(p, btn)) {
      ui.speed = btn.speed;
      return;
    }
  }
  // The build menu, when open, takes the click first.
  if (ui.buildMenuOpen) {
    for (const card of ui.buildCards || []) {
      if (inside(p, card)) {
        ui.buildSelected = ui.buildSelected === card.key ? null : card.key;
        return;
      }
    }
    const tile = tileFromPoint(p);
    if (tile && ui.buildSelected) {
      tryPlace(game, tile.col, tile.row);
      return;
    }
    if (tile) {
      ui.buildMenuOpen = false;
      ui.buildSelected = null;
    }
  }
  // Colonist rows in the side panel.
  for (const row of ui.colonistRows || []) {
    if (inside(p, row)) {
      ui.selectedColonist = ui.selectedColonist === row.id ? null : row.id;
      ui.selectedBuilding = null;
      return;
    }
  }
  // The map itself.
  const tile = tileFromPoint(p);
  if (!tile) return;
  if (ui.buildSelected) {
    tryPlace(game, tile.col, tile.row);
    return;
  }
  const person = colonistNear(state, p);
  if (person) {
    ui.selectedColonist = person.id;
    ui.selectedBuilding = null;
    return;
  }
  const building = buildingAt(state, tile.col, tile.row);
  if (building) {
    // A selected colonist takes a job here; otherwise the building is inspected.
    if (ui.selectedColonist) {
      const c = state.colonists.find((o) => o.id === ui.selectedColonist);
      if (c && building.done && BUILDINGS[building.key].workers > 0) {
        if (c.workBuilding) unassignWorker(state, c);
        if (assignWorker(state, c, building)) {
          addLog(state, `${c.name} now works at the ${BUILDINGS[building.key].name}.`);
          ui.selectedColonist = null;
          return;
        }
      }
    }
    ui.selectedBuilding = building.id;
    ui.selectedColonist = null;
    return;
  }
  ui.selectedColonist = null;
  ui.selectedBuilding = null;
}
export function attachInput(canvas, game) {
  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(canvas, event.clientX, event.clientY);
    game.ui.hoverTile = tileFromPoint(p);
  });
  canvas.addEventListener('click', (event) => {
    const p = toLogical(canvas, event.clientX, event.clientY);
    handleClick(game, p);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    game.ui.buildSelected = null;
    game.ui.buildMenuOpen = false;
  });
  window.addEventListener('keydown', (event) => {
    const { ui } = game;
    if (event.key === ' ') {
      event.preventDefault();
      if (game.screen === SCREEN_PLAY) ui.speed = ui.speed === 0 ? 1 : 0;
    } else if (event.key === '1') ui.speed = 1;
    else if (event.key === '2') ui.speed = 2;
    else if (event.key === '3') ui.speed = 4;
    else if (event.key === 'b' || event.key === 'B') {
      if (game.screen === SCREEN_PLAY) ui.buildMenuOpen = !ui.buildMenuOpen;
    } else if (event.key === 'Escape') {
      ui.buildSelected = null;
      ui.buildMenuOpen = false;
      ui.selectedColonist = null;
      ui.selectedBuilding = null;
    } else if (event.key === 'r' || event.key === 'R') {
      if (game.screen === SCREEN_OVER) game.restart();
    } else if (event.key === 'Enter') {
      if (game.screen === SCREEN_TITLE) game.start();
    }
  });
}
