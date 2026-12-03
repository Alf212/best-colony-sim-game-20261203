// Hollowbrook's main loop: the canvas, the fixed-step clock, the screens, and the
// wiring between the world, the colonists, the renderer and the input. The simulation
// advances in fixed 1/60-second steps whatever the display's rate, so the same orders
// always play out the same way; the clock only paces the steps, it never feeds them.
import { FIELD, SEED, STEP } from './config.js';
import {
  addColonist, addLog, createWorld, stepWorld,
  EVENT_BUILT, EVENT_END, EVENT_LOSE, EVENT_WIN,
} from './world.js';
import { stepColonists } from './colonists.js';
import { BUILDINGS } from './config.js';
import { drawGame, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

function freshUi() {
  return {
    speed: 1,
    buildMenuOpen: false,
    buildSelected: null,
    hoverTile: null,
    selectedColonist: null,
    selectedBuilding: null,
    speedButtons: [],
    buildCards: [],
    colonistRows: [],
  };
}
const game = {
  state: createWorld(SEED),
  screen: SCREEN_TITLE,
  ui: freshUi(),
  builtCount: 0,
  startFresh() {
    this.state = createWorld(SEED);
    for (let i = 0; i < 6; i += 1) addColonist(this.state, 'idle');
    addLog(this.state, 'Hollowbrook is founded: six souls, a pond, and a grove.');
    this.screen = SCREEN_PLAY;
    this.ui = freshUi();
    this.builtCount = 0;
  },
  start() {
    this.startFresh();
  },
  restart() {
    this.startFresh();
  },
};
attachInput(canvas, game);
// A read-only handle for play-testing from a console; it changes nothing.
window.__hollowbrook = game;

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.floor(window.innerWidth * ratio);
  const h = Math.floor(window.innerHeight * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}
function drawFrame() {
  resizeCanvas();
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const ox = (canvas.width - FIELD.width * scale) / 2;
  const oy = (canvas.height - FIELD.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  drawGame(ctx, game);
  const { state } = game;
  statusLine.textContent = `Hollowbrook, day ${state.day}, ${state.colonists.length} colonists, `
    + `${state.resources.wood} wood, ${state.resources.food} food, ${state.resources.stone} stone.`;
}
function announceBuild(state) {
  const finished = state.buildings.filter((b) => b.done);
  const latest = finished[finished.length - 1];
  if (latest) addLog(state, `The ${BUILDINGS[latest.key].name} stands finished.`);
}
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - frame.last) / 1000));
  frame.last = now;
  if (game.screen === SCREEN_PLAY && game.ui.speed > 0) {
    let budget = 600;
    frame.acc += dt * game.ui.speed;
    while (frame.acc >= STEP && budget > 0) {
      frame.acc -= STEP;
      budget -= 1;
      const events = stepWorld(game.state, stepColonists);
      if (events & EVENT_BUILT) announceBuild(game.state);
      if (events & (EVENT_WIN | EVENT_LOSE | EVENT_END)) {
        game.screen = SCREEN_OVER;
        game.ui.speed = 0;
        break;
      }
    }
    if (budget === 0) frame.acc = 0;
  }
  drawFrame();
  requestAnimationFrame(frame);
}
frame.last = 0;
frame.acc = 0;

// Screenshot mode: ?shot=cover|build|night|harvest stages one frozen frame of the
// real game and raises the flag a headless browser waits for. No loop runs here.
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  stageShot(shotName, game);
  drawFrame();
  window.__shotReady = true;
} else {
  requestAnimationFrame((now) => {
    frame.last = now;
    requestAnimationFrame(frame);
  });
}
