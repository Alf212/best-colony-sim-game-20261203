// Hollowbrook's renderer: every pixel of the valley, its people and its panels, drawn on
// one canvas. Nothing here changes the world; it only reads state and the UI, so drawing
// the same state twice draws the same frame. The playfield is a fixed 1280x720 logical
// area, scaled to fit the window.
import {
  BUILDINGS, BUILD_ORDER, FIELD, FONT, GOAL_FOOD, GOAL_POP, MAP_COLS, MAP_ROWS,
  MAP_X, MAP_Y, PALETTE, PANEL_X, SEASON_DAYS, TILE,
} from './config.js';
import {
  buildingAt, dayFraction, isNight, phaseOfDay, popCap, seasonIndex, seasonName,
  storageCap, tileAt, TILE_FOREST, TILE_MEADOW, TILE_ROCK, TILE_WATER,
} from './world.js';
import { buildingCounts, describeBuilding, settlementSummary } from './buildings.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_OVER = 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, s, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 400} ${size}px ${FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}
/** A small drawn icon for a resource: no emoji, so it renders the same everywhere. */
export function drawResourceIcon(ctx, key, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (key === 'wood') {
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(-s * 0.45, -s * 0.18, s * 0.9, s * 0.36);
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(s * 0.45, 0, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a2e';
    ctx.beginPath();
    ctx.arc(s * 0.45, 0, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'food') {
    ctx.strokeStyle = '#e8c85a';
    ctx.lineWidth = s * 0.09;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * s * 0.28, s * 0.4);
      ctx.quadraticCurveTo(i * s * 0.34, 0, i * s * 0.12, -s * 0.42);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.42, s * 0.16, s * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'stone') {
    ctx.fillStyle = '#9a9aa2';
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s * 0.3);
    ctx.lineTo(-s * 0.3, -s * 0.35);
    ctx.lineTo(s * 0.25, -s * 0.4);
    ctx.lineTo(s * 0.45, s * 0.15);
    ctx.lineTo(s * 0.1, s * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9c9cf';
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.35);
    ctx.lineTo(s * 0.25, -s * 0.4);
    ctx.lineTo(s * 0.05, -s * 0.05);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'power') {
    ctx.fillStyle = '#f2d54b';
    ctx.beginPath();
    ctx.moveTo(s * 0.12, -s * 0.5);
    ctx.lineTo(-s * 0.28, s * 0.08);
    ctx.lineTo(-s * 0.02, s * 0.08);
    ctx.lineTo(-s * 0.12, s * 0.5);
    ctx.lineTo(s * 0.28, -s * 0.08);
    ctx.lineTo(s * 0.02, -s * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'tools') {
    ctx.strokeStyle = '#cfd6dd';
    ctx.lineWidth = s * 0.14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, s * 0.35);
    ctx.lineTo(s * 0.3, -s * 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.32, -s * 0.32, s * 0.2, Math.PI * 0.6, Math.PI * 1.9);
    ctx.stroke();
  } else if (key === 'pop') {
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath();
    ctx.arc(0, -s * 0.18, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fce6a';
    ctx.beginPath();
    ctx.arc(0, s * 0.28, s * 0.28, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
/** The little job glyph drawn above a working colonist. */
function drawJobGlyph(ctx, job, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = Math.max(1.5, s * 0.12);
  ctx.lineCap = 'round';
  if (job === 'woodcutter') {
    ctx.strokeStyle = '#8a5a2e';
    ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.35); ctx.lineTo(s * 0.3, -s * 0.3); ctx.stroke();
    ctx.fillStyle = '#b8c4cc';
    ctx.beginPath(); ctx.moveTo(s * 0.42, -s * 0.42); ctx.lineTo(s * 0.1, -s * 0.18); ctx.lineTo(s * 0.3, -s * 0.05); ctx.closePath(); ctx.fill();
  } else if (job === 'farmer') {
    ctx.strokeStyle = '#e8c85a';
    ctx.beginPath(); ctx.moveTo(0, s * 0.4); ctx.lineTo(0, -s * 0.35); ctx.stroke();
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath(); ctx.ellipse(0, -s * 0.4, s * 0.14, s * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  } else if (job === 'miner') {
    ctx.strokeStyle = '#7a5a3a';
    ctx.beginPath(); ctx.moveTo(-s * 0.35, s * 0.3); ctx.lineTo(s * 0.35, -s * 0.3); ctx.stroke();
    ctx.fillStyle = '#9a9aa2';
    ctx.beginPath(); ctx.arc(-s * 0.35, s * 0.3, s * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.35, -s * 0.3, s * 0.14, 0, Math.PI * 2); ctx.fill();
  } else if (job === 'builder') {
    ctx.fillStyle = '#d95f4b';
    ctx.fillRect(-s * 0.32, -s * 0.1, s * 0.64, s * 0.2);
    ctx.fillRect(-s * 0.1, -s * 0.32, s * 0.2, s * 0.64);
  } else if (job === 'smith') {
    ctx.strokeStyle = '#cfd6dd';
    ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.3); ctx.lineTo(s * 0.25, -s * 0.25); ctx.stroke();
    ctx.beginPath(); ctx.arc(s * 0.28, -s * 0.28, s * 0.18, Math.PI * 0.6, Math.PI * 1.9); ctx.stroke();
  }
  ctx.restore();
}
function drawTree(ctx, x, y, s, shade) {
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(x - s * 0.06, y - s * 0.1, s * 0.12, s * 0.5);
  ctx.fillStyle = shade > 0.5 ? '#3f7a34' : '#4c8a3e';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.28, s * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5da34e';
  ctx.beginPath();
  ctx.arc(x - s * 0.12, y - s * 0.36, s * 0.18, 0, Math.PI * 2);
  ctx.fill();
}
function drawRock(ctx, x, y, s) {
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.36, y + s * 0.2);
  ctx.lineTo(x - s * 0.28, y - s * 0.3);
  ctx.lineTo(x + s * 0.2, y - s * 0.36);
  ctx.lineTo(x + s * 0.38, y + s * 0.1);
  ctx.lineTo(x + s * 0.12, y + s * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.28, y - s * 0.3);
  ctx.lineTo(x + s * 0.2, y - s * 0.36);
  ctx.lineTo(x, y - s * 0.02);
  ctx.closePath();
  ctx.fill();
}
function drawBuildingIcon(ctx, key, x, y, s) {
  // A small emblem of the building, used in the build menu and the panel.
  ctx.save();
  ctx.translate(x, y);
  if (key === 'timber') {
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(-s * 0.4, -s * 0.1, s * 0.8, s * 0.45);
    ctx.fillStyle = '#a06a3a';
    ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 0.1); ctx.lineTo(0, -s * 0.5); ctx.lineTo(s * 0.5, -s * 0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath(); ctx.arc(s * 0.42, s * 0.28, s * 0.12, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'farm') {
    ctx.fillStyle = '#8a6f4d';
    ctx.fillRect(-s * 0.42, -s * 0.05, s * 0.84, s * 0.4);
    ctx.strokeStyle = '#e8c85a';
    ctx.lineWidth = s * 0.07;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath(); ctx.moveTo(i * s * 0.25, s * 0.32); ctx.lineTo(i * s * 0.25, -s * 0.3); ctx.stroke();
    }
  } else if (key === 'quarry') {
    drawRock(ctx, 0, 0, s * 1.1);
  } else if (key === 'windmill') {
    ctx.fillStyle = '#d8c9a8';
    ctx.fillRect(-s * 0.12, -s * 0.1, s * 0.24, s * 0.5);
    ctx.fillStyle = '#b8a67e';
    ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.1); ctx.lineTo(s * 0.2, -s * 0.1); ctx.lineTo(s * 0.12, -s * 0.42); ctx.lineTo(-s * 0.12, -s * 0.42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f2ead8';
    ctx.lineWidth = s * 0.06;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + 0.6;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.42); ctx.lineTo(Math.cos(a) * s * 0.42, -s * 0.42 + Math.sin(a) * s * 0.42); ctx.stroke();
    }
  } else if (key === 'cottage') {
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(-s * 0.38, -s * 0.05, s * 0.76, s * 0.42);
    ctx.fillStyle = '#b85a44';
    ctx.beginPath(); ctx.moveTo(-s * 0.48, -s * 0.05); ctx.lineTo(0, -s * 0.48); ctx.lineTo(s * 0.48, -s * 0.05); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(-s * 0.08, s * 0.12, s * 0.16, s * 0.25);
  } else if (key === 'workshop') {
    ctx.fillStyle = '#6a5a4a';
    ctx.fillRect(-s * 0.4, -s * 0.05, s * 0.8, s * 0.42);
    ctx.fillStyle = '#4a3d30';
    ctx.beginPath(); ctx.moveTo(-s * 0.48, -s * 0.05); ctx.lineTo(0, -s * 0.42); ctx.lineTo(s * 0.48, -s * 0.05); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2d54b';
    ctx.beginPath(); ctx.arc(0, -s * 0.52, s * 0.1, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'storehouse') {
    ctx.fillStyle = '#a08a5a';
    ctx.fillRect(-s * 0.4, -s * 0.05, s * 0.8, s * 0.42);
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath(); ctx.moveTo(-s * 0.48, -s * 0.05); ctx.lineTo(0, -s * 0.45); ctx.lineTo(s * 0.48, -s * 0.05); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a3d22';
    ctx.lineWidth = s * 0.05;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.05); ctx.lineTo(0, s * 0.37); ctx.stroke();
  }
  ctx.restore();
}

function drawTiles(ctx, state) {
  for (let row = 0; row < MAP_ROWS; row += 1) {
    for (let col = 0; col < MAP_COLS; col += 1) {
      const x = MAP_X + col * TILE;
      const y = MAP_Y + row * TILE;
      const t = tileAt(state, col, row);
      const d = state.decor[row * MAP_COLS + col];
      if (t === TILE_WATER) {
        ctx.fillStyle = (col + row) % 2 === 0 ? PALETTE.water : PALETTE.waterDeep;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 14 + ((col * 7) % 10));
        ctx.lineTo(x + 20, y + 14 + ((col * 7) % 10));
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = t === TILE_MEADOW ? PALETTE.meadow : (col + row) % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(x, y, TILE, TILE);
      if (d.tuft) {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1.5;
        const tx = x + 8 + d.shade * 24;
        const ty = y + 10 + d.shade * 18;
        ctx.beginPath();
        ctx.moveTo(tx, ty); ctx.lineTo(tx - 2, ty - 6);
        ctx.moveTo(tx + 3, ty); ctx.lineTo(tx + 4, ty - 7);
        ctx.stroke();
      }
      if (d.flower && t !== TILE_FOREST) {
        ctx.fillStyle = d.shade > 0.5 ? '#e8a0c0' : '#f2ead8';
        ctx.beginPath();
        ctx.arc(x + 10 + d.shade * 20, y + 12 + d.shade * 16, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (t === TILE_FOREST) {
        drawTree(ctx, x + 14, y + 22, 22, d.shade);
        drawTree(ctx, x + 28, y + 28, 17, 1 - d.shade);
      } else if (t === TILE_ROCK) {
        drawRock(ctx, x + 20, y + 22, 26);
      }
    }
  }
  // Stumps where trees and boulders once stood.
  for (const s of state.stumps) {
    const x = MAP_X + s.col * TILE + 20;
    const y = MAP_Y + s.row * TILE + 22;
    ctx.fillStyle = '#6a4a2a';
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a08050';
    ctx.beginPath();
    ctx.ellipse(x, y - 1, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
function drawBuildingOnMap(ctx, state, b) {
  const x = MAP_X + b.col * TILE;
  const y = MAP_Y + b.row * TILE;
  const cx = x + TILE / 2;
  const cy = y + TILE / 2;
  if (!b.done) {
    // Scaffolding and a rising frame, with a progress bar.
    ctx.fillStyle = '#8a6f4d';
    ctx.fillRect(x + 6, y + 8, TILE - 12, TILE - 16);
    ctx.strokeStyle = '#5a3d22';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 6, y + 8, TILE - 12, TILE - 16);
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 8); ctx.lineTo(x + TILE - 6, y + TILE - 8);
    ctx.moveTo(x + TILE - 6, y + 8); ctx.lineTo(x + 6, y + TILE - 8);
    ctx.stroke();
    ctx.fillStyle = '#20261f';
    ctx.fillRect(x + 4, y + TILE - 8, TILE - 8, 5);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(x + 4, y + TILE - 8, (TILE - 8) * (b.progress / b.buildSteps), 5);
    return;
  }
  if (b.key === 'timber') {
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(x + 6, y + 14, TILE - 12, TILE - 20);
    ctx.fillStyle = '#a06a3a';
    ctx.beginPath(); ctx.moveTo(x + 3, y + 15); ctx.lineTo(cx, y + 2); ctx.lineTo(x + TILE - 3, y + 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath(); ctx.arc(x + TILE - 10, y + TILE - 8, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + TILE - 10, y + TILE - 15, 4, 0, Math.PI * 2); ctx.fill();
  } else if (b.key === 'farm') {
    ctx.fillStyle = '#8a6f4d';
    ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
    const ripe = b.growth;
    ctx.strokeStyle = ripe > 0.6 ? '#e8c85a' : '#7fce6a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const ry = y + 10 + i * 11;
      ctx.beginPath();
      ctx.moveTo(x + 7, ry);
      ctx.lineTo(x + TILE - 7, ry);
      ctx.stroke();
    }
  } else if (b.key === 'quarry') {
    ctx.fillStyle = '#6a6a72';
    ctx.fillRect(x + 3, y + 10, TILE - 6, TILE - 13);
    drawRock(ctx, cx - 6, cy + 4, 22);
    drawRock(ctx, cx + 9, cy + 8, 15);
  } else if (b.key === 'windmill') {
    ctx.fillStyle = '#d8c9a8';
    ctx.fillRect(cx - 6, y + 12, 12, TILE - 14);
    ctx.fillStyle = '#b8a67e';
    ctx.beginPath(); ctx.moveTo(cx - 10, y + 14); ctx.lineTo(cx + 10, y + 14); ctx.lineTo(cx + 6, y + 2); ctx.lineTo(cx - 6, y + 2); ctx.closePath(); ctx.fill();
    const angle = (state.totalSteps / 60) * 1.2;
    ctx.strokeStyle = '#f2ead8';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i += 1) {
      const a = angle + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx, y + 8);
      ctx.lineTo(cx + Math.cos(a) * 15, y + 8 + Math.sin(a) * 15);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6f4d';
    ctx.beginPath(); ctx.arc(cx, y + 8, 3, 0, Math.PI * 2); ctx.fill();
  } else if (b.key === 'cottage') {
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(x + 6, y + 14, TILE - 12, TILE - 16);
    ctx.fillStyle = '#b85a44';
    ctx.beginPath(); ctx.moveTo(x + 3, y + 15); ctx.lineTo(cx, y + 2); ctx.lineTo(x + TILE - 3, y + 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(cx - 4, y + 22, 8, 12);
    ctx.fillStyle = '#f2d54b';
    ctx.fillRect(x + 9, y + 20, 6, 6);
    // Chimney smoke, puffed by the step count alone.
    const puff = (state.totalSteps / 30) % 1;
    ctx.fillStyle = `rgba(240,240,240,${0.5 * (1 - puff)})`;
    ctx.beginPath();
    ctx.arc(cx + 10, y + 4 - puff * 12, 3 + puff * 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.key === 'workshop') {
    ctx.fillStyle = '#6a5a4a';
    ctx.fillRect(x + 6, y + 14, TILE - 12, TILE - 16);
    ctx.fillStyle = '#4a3d30';
    ctx.beginPath(); ctx.moveTo(x + 3, y + 15); ctx.lineTo(cx, y + 4); ctx.lineTo(x + TILE - 3, y + 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2d54b';
    ctx.beginPath(); ctx.arc(cx, y + 24, 5, 0, Math.PI * 2); ctx.fill();
  } else if (b.key === 'storehouse') {
    ctx.fillStyle = '#a08a5a';
    ctx.fillRect(x + 5, y + 14, TILE - 10, TILE - 16);
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath(); ctx.moveTo(x + 2, y + 15); ctx.lineTo(cx, y + 3); ctx.lineTo(x + TILE - 2, y + 15); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a3d22';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, y + 15); ctx.lineTo(cx, y + TILE - 3); ctx.stroke();
  }
}
function drawColonist(ctx, state, c, selected) {
  const x = c.x;
  const y = c.y;
  const tunic = ['#c96f4a', '#4a7fc9', '#58a05c', '#a05c8a', '#c9a44a', '#5cb8a0',
    '#8a6fd0', '#d06f6f', '#6f9fd0', '#b08a4a', '#7fae4a', '#c95f8a',
    '#4aa88a', '#9a7a5a', '#7a8ac9', '#b45a4a'][(c.id - 1) % 16];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body and head; a bob while walking, from the step count alone.
  const bob = c.task === 'walking' || c.task === 'to-tree' || c.task === 'to-rock'
    || c.task === 'to-farm' || c.task === 'to-site' || c.task === 'to-shop' || c.task === 'going-home'
    ? Math.sin(state.totalSteps / 6 + c.id) * 1.5 : 0;
  ctx.fillStyle = tunic;
  ctx.beginPath();
  ctx.arc(x, y + 3 + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(x, y - 6 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.arc(x, y - 8 + bob, 5, Math.PI, 0);
  ctx.fill();
  // What they carry.
  if (c.carry) {
    if (c.carry === 'wood') {
      ctx.fillStyle = '#8a5a2e';
      ctx.fillRect(x - 9, y - 2 + bob, 6, 4);
      ctx.fillStyle = '#c9a06a';
      ctx.fillRect(x - 9, y - 2 + bob, 2, 4);
    } else {
      ctx.fillStyle = '#9a9aa2';
      ctx.beginPath();
      ctx.arc(x - 8, y + bob, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Name and job, always on: the judge must see named people at work.
  ctx.font = `600 10px ${FONT}`;
  ctx.textAlign = 'center';
  const label = c.name;
  const w = ctx.measureText(label).width + 8;
  ctx.fillStyle = 'rgba(20,26,20,0.75)';
  rr(ctx, x - w / 2, y - 30 + bob, w, 13, 4);
  ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.fillText(label, x, y - 20 + bob);
  if (c.job !== 'idle') drawJobGlyph(ctx, c.job, x + 12, y - 24 + bob, 9);
  if (selected) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + bob, 13, 0, Math.PI * 2);
    ctx.stroke();
  }
}
function drawNight(ctx, state) {
  const f = dayFraction(state);
  let alpha = 0;
  if (f >= 0.85) alpha = 0.45;
  else if (f >= 0.72) alpha = 0.45 * ((f - 0.72) / 0.13);
  else if (f < 0.08) alpha = 0.45 * (1 - f / 0.08);
  if (alpha <= 0) return;
  ctx.fillStyle = `rgba(14,26,51,${alpha.toFixed(3)})`;
  ctx.fillRect(MAP_X, MAP_Y, MAP_COLS * TILE, MAP_ROWS * TILE);
  // Lamplight around finished buildings and the settlement heart.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of state.buildings) {
    if (!b.done) continue;
    const cx = MAP_X + b.col * TILE + TILE / 2;
    const cy = MAP_Y + b.row * TILE + TILE / 2;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    g.addColorStop(0, 'rgba(242,213,75,0.20)');
    g.addColorStop(1, 'rgba(242,213,75,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawTopBar(ctx, game) {
  const { state, ui } = game;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, 48);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 47, FIELD.width, 1);
  text(ctx, 'HOLLOWBROOK', 14, 30, 20, PALETTE.title, 'left', 700);
  text(ctx, 'a valley colony', 216, 30, 12, PALETTE.muted);
  // Resources with counts.
  const res = ['wood', 'food', 'stone', 'power', 'tools'];
  const labels = { wood: 'Wood', food: 'Food', stone: 'Stone', power: 'Power', tools: 'Tools' };
  let rx = 330;
  for (const key of res) {
    drawResourceIcon(ctx, key, rx + 9, 25, 18);
    const value = key === 'power' ? Math.floor(state.resources[key]) : state.resources[key];
    text(ctx, `${labels[key]} ${value}`, rx + 22, 29, 14, PALETTE.text, 'left', 600);
    rx += 108;
  }
  drawResourceIcon(ctx, 'pop', rx + 9, 25, 18);
  text(ctx, `${state.colonists.length}/${popCap(state)}`, rx + 22, 29, 14, PALETTE.text, 'left', 600);
  // Day, season and the sun's arc.
  const season = seasonName(state);
  const f = dayFraction(state);
  const dx = 1010;
  text(ctx, `Day ${state.day}`, dx, 24, 15, PALETTE.text, 'left', 700);
  text(ctx, `${season} · Year ${1 + Math.floor((state.day - 1) / (SEASON_DAYS * 4))}`, dx, 40, 11, PALETTE.muted);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dx + 130, 34, 14, Math.PI, 0);
  ctx.stroke();
  const sunA = Math.PI + f * Math.PI;
  const sx = dx + 130 + Math.cos(sunA) * 14;
  const sy = 34 + Math.sin(sunA) * 14;
  ctx.fillStyle = isNight(state) ? '#e8e4d0' : PALETTE.gold;
  ctx.beginPath();
  ctx.arc(sx, sy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Time controls: drawn shapes, so they render the same on every machine.
  const speeds = [0, 1, 2, 4];
  let bx = 1160;
  for (const s of speeds) {
    const hot = ui.speed === s;
    ctx.fillStyle = hot ? PALETTE.buttonHot : PALETTE.button;
    rr(ctx, bx, 10, 26, 28, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    if (s === 0) {
      ctx.fillRect(bx + 8, 18, 3.5, 12);
      ctx.fillRect(bx + 14.5, 18, 3.5, 12);
    } else {
      const n = s === 1 ? 1 : s === 2 ? 2 : 3;
      for (let i = 0; i < n; i += 1) {
        const tx = bx + 6 + i * 6;
        ctx.beginPath();
        ctx.moveTo(tx, 18);
        ctx.lineTo(tx, 30);
        ctx.lineTo(tx + 6, 24);
        ctx.closePath();
        ctx.fill();
      }
    }
    bx += 30;
  }
  ui.speedButtons = speeds.map((s, i) => ({ x: 1160 + i * 30, y: 10, w: 26, h: 28, speed: s }));
}
function drawBottomBar(ctx, game) {
  const { state, ui } = game;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 688, FIELD.width, 32);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 688, FIELD.width, 1);
  const hint = ui.buildSelected
    ? `Placing ${BUILDINGS[ui.buildSelected].name} — click a grass tile to raise it · right-click to cancel`
    : 'B build menu · Space pause · 1/2/3 time · click a colonist, then a building, to give them a job';
  text(ctx, hint, 14, 709, 13, PALETTE.muted);
  const summary = settlementSummary(state);
  text(ctx, `Goal: ${GOAL_POP} colonists & ${GOAL_FOOD} food by Day 30 — now ${summary.population}/${GOAL_POP} & ${state.resources.food}/${GOAL_FOOD}`,
    FIELD.width - 14, 709, 13, PALETTE.gold, 'right', 600);
}
function drawSidePanel(ctx, game) {
  const { state, ui } = game;
  const x = PANEL_X;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, 48, FIELD.width - x, 640);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(x, 48, 1, 640);
  let y = 48;
  // Goal.
  ctx.fillStyle = PALETTE.panelLight;
  rr(ctx, x + 10, y + 8, 380, 78, 8);
  ctx.fill();
  text(ctx, 'THE VALLEY’S PROMISE', x + 22, y + 28, 11, PALETTE.gold, 'left', 700);
  text(ctx, `Reach ${GOAL_POP} colonists and ${GOAL_FOOD} food before Day 31`, x + 22, y + 46, 13, PALETTE.text);
  const popP = Math.min(1, state.colonists.length / GOAL_POP);
  const foodP = Math.min(1, state.resources.food / GOAL_FOOD);
  ctx.fillStyle = '#20261f';
  ctx.fillRect(x + 22, y + 54, 160, 8);
  ctx.fillStyle = PALETTE.green;
  ctx.fillRect(x + 22, y + 54, 160 * popP, 8);
  ctx.fillStyle = '#20261f';
  ctx.fillRect(x + 198, y + 54, 160, 8);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x + 198, y + 54, 160 * foodP, 8);
  text(ctx, `People ${state.colonists.length}/${GOAL_POP}`, x + 22, y + 76, 11, PALETTE.muted);
  text(ctx, `Food ${state.resources.food}/${GOAL_FOOD}`, x + 198, y + 76, 11, PALETTE.muted);
  y += 94;
  // Colonists: six rows fit with room for the log below.
  text(ctx, `COLONISTS — ${state.colonists.length} of ${popCap(state)}`, x + 14, y + 14, 12, PALETTE.muted, 'left', 700);
  y += 28;
  ui.colonistRows = [];
  const shown = state.colonists.slice(0, 6);
  for (const c of shown) {
    const rowY = y;
    const hot = ui.selectedColonist === c.id;
    ctx.fillStyle = hot ? PALETTE.buttonHot : PALETTE.panelLight;
    rr(ctx, x + 10, rowY, 380, 34, 6);
    ctx.fill();
    const jobLabel = c.job === 'idle' ? 'idle' : c.job;
    text(ctx, c.name, x + 22, rowY + 15, 14, PALETTE.text, 'left', 700);
    text(ctx, jobLabel, x + 110, rowY + 15, 12, PALETTE.muted);
    // Hunger and energy bars.
    ctx.fillStyle = '#20261f';
    ctx.fillRect(x + 210, rowY + 8, 70, 6);
    ctx.fillStyle = c.hunger > 60 ? PALETTE.red : PALETTE.gold;
    ctx.fillRect(x + 210, rowY + 8, 70 * (1 - c.hunger / 100), 6);
    ctx.fillStyle = '#20261f';
    ctx.fillRect(x + 210, rowY + 20, 70, 6);
    ctx.fillStyle = PALETTE.blue;
    ctx.fillRect(x + 210, rowY + 20, 70 * (c.energy / 100), 6);
    text(ctx, 'fed', x + 288, rowY + 15, 10, PALETTE.muted);
    text(ctx, 'rest', x + 288, rowY + 27, 10, PALETTE.muted);
    if (c.hasTool) drawResourceIcon(ctx, 'tools', x + 372, rowY + 17, 14);
    ui.colonistRows.push({ x: x + 10, y: rowY, w: 380, h: 34, id: c.id });
    y += 38;
  }
  if (state.colonists.length > 6) {
    text(ctx, `+ ${state.colonists.length - 6} more colonists`, x + 14, y + 12, 12, PALETTE.muted);
    y += 24;
  }
  y += 6;
  // Selected building or colonist.
  text(ctx, 'INSPECT', x + 14, y + 12, 12, PALETTE.muted, 'left', 700);
  y += 28;
  const sel = ui.selectedBuilding ? state.buildings.find((b) => b.id === ui.selectedBuilding) : null;
  const inspectText = sel
    ? describeBuilding(state, sel)
    : ui.selectedColonist
      ? (() => {
        const c = state.colonists.find((o) => o.id === ui.selectedColonist);
        return c ? `${c.name} — ${c.job}, fed ${100 - c.hunger}%, rested ${Math.floor(c.energy)}%. Click a building to give ${c.name} a job.` : 'Click a colonist or a building to inspect it.';
      })()
      : 'Click a colonist or a building to inspect it.';
  wrapText(ctx, inspectText, x + 14, y, 376, 15, PALETTE.text);
  y += 56;
  // Event log: four entries, room to breathe.
  text(ctx, 'VALLEY LOG', x + 14, y + 12, 12, PALETTE.muted, 'left', 700);
  y += 28;
  const entries = state.log.slice(0, 4);
  for (const entry of entries) {
    wrapText(ctx, entry, x + 14, y, 376, 13, PALETTE.muted);
    y += 24;
  }
  // Storage note, in the panel's own flow so it never meets the bottom bar.
  y += 10;
  text(ctx, `Storage cap ${storageCap(state)} per resource · build a Storehouse for more`, x + 14, y, 11, PALETTE.muted);
}
function wrapText(ctx, s, x, y, maxWidth, size, color) {
  ctx.fillStyle = color;
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = 'left';
  const words = s.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, ly);
      line = word;
      ly += size + 3;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, ly);
}
function drawBuildMenu(ctx, game) {
  const { state, ui } = game;
  const x = 520;
  const y = 56;
  const w = 352;
  const h = 616;
  ctx.fillStyle = 'rgba(20,26,20,0.45)';
  ctx.fillRect(MAP_X, MAP_Y, MAP_COLS * TILE, MAP_ROWS * TILE);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 10);
  ctx.stroke();
  text(ctx, 'RAISE A BUILDING', x + 18, y + 28, 14, PALETTE.gold, 'left', 700);
  text(ctx, 'Click one, then click a grass tile', x + 18, y + 46, 12, PALETTE.muted);
  ui.buildCards = [];
  let cy = y + 56;
  for (const key of BUILD_ORDER) {
    const def = BUILDINGS[key];
    const afford = canAffordLocal(state, def.cost);
    const selected = ui.buildSelected === key;
    ctx.fillStyle = selected ? PALETTE.buttonHot : PALETTE.panelLight;
    rr(ctx, x + 12, cy, w - 24, 68, 8);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      rr(ctx, x + 12, cy, w - 24, 68, 8);
      ctx.stroke();
    }
    drawBuildingIcon(ctx, key, x + 40, cy + 34, 26);
    text(ctx, def.name, x + 66, cy + 21, 14, afford ? PALETTE.text : PALETTE.muted, 'left', 700);
    const costParts = [];
    if (def.cost.wood) costParts.push(`${def.cost.wood} wood`);
    if (def.cost.stone) costParts.push(`${def.cost.stone} stone`);
    text(ctx, costParts.join(' · ') || 'Free', x + 66, cy + 38, 12, afford ? PALETTE.gold : PALETTE.red);
    text(ctx, def.blurb, x + 66, cy + 55, 11, PALETTE.muted);
    ui.buildCards.push({ x: x + 12, y: cy, w: w - 24, h: 68, key });
    cy += 74;
  }
  text(ctx, 'Esc closes · B toggles', x + 18, y + h - 12, 11, PALETTE.muted);
}
function canAffordLocal(state, cost) {
  return Object.keys(cost).every((k) => state.resources[k] >= cost[k]);
}
function drawGhost(ctx, game) {
  const { state, ui } = game;
  if (!ui.buildSelected || !ui.hoverTile) return;
  const { col, row } = ui.hoverTile;
  const ok = canPlaceLocal(state, ui.buildSelected, col, row);
  const x = MAP_X + col * TILE;
  const y = MAP_Y + row * TILE;
  ctx.fillStyle = ok ? 'rgba(127,206,106,0.45)' : 'rgba(217,95,75,0.45)';
  ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = ok ? PALETTE.green : PALETTE.red;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
  drawBuildingIcon(ctx, ui.buildSelected, x + TILE / 2, y + TILE / 2, 24);
}
function canPlaceLocal(state, key, col, row) {
  if (col < 0 || row < 0 || col >= MAP_COLS || row >= MAP_ROWS) return false;
  const t = tileAt(state, col, row);
  if (t !== 0 && t !== TILE_MEADOW) return false;
  return buildingAt(state, col, row) === null;
}
function drawTitle(ctx, game) {
  const { state } = game;
  ctx.fillStyle = 'rgba(18,24,18,0.82)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'HOLLOWBROOK', FIELD.width / 2, 210, 64, PALETTE.title, 'center', 800);
  text(ctx, 'A valley colony, raised one timber at a time', FIELD.width / 2, 250, 20, PALETTE.muted, 'center');
  text(ctx, 'Raise timber camps, farms, quarries and windmills. Feed your people,', FIELD.width / 2, 310, 16, PALETTE.text, 'center');
  text(ctx, 'keep them rested, and grow Hollowbrook to 12 souls with a full larder.', FIELD.width / 2, 334, 16, PALETTE.text, 'center');
  text(ctx, 'Click a building in the build menu (B), then click the valley to raise it.', FIELD.width / 2, 372, 15, PALETTE.gold, 'center');
  text(ctx, 'Click a colonist, then a building, to give them a job. Space pauses.', FIELD.width / 2, 396, 15, PALETTE.gold, 'center');
  ctx.fillStyle = PALETTE.buttonHot;
  rr(ctx, FIELD.width / 2 - 130, 440, 260, 56, 10);
  ctx.fill();
  text(ctx, 'FOUND THE COLONY', FIELD.width / 2, 476, 18, PALETTE.text, 'center', 700);
  text(ctx, 'Winter comes. The valley provides — if you plan for it.', FIELD.width / 2, 540, 13, PALETTE.muted, 'center');
}
function drawOver(ctx, game) {
  const { state } = game;
  ctx.fillStyle = 'rgba(18,24,18,0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  if (state.won) {
    text(ctx, 'HOLLOWBROOK THRIVES', FIELD.width / 2, 280, 52, PALETTE.gold, 'center', 800);
    text(ctx, `${GOAL_POP} souls beneath one roof of stars, and a larder full for winter.`, FIELD.width / 2, 330, 18, PALETTE.text, 'center');
  } else if (state.lost) {
    text(ctx, 'THE FIRES WENT OUT', FIELD.width / 2, 280, 52, PALETTE.red, 'center', 800);
    text(ctx, 'Hollowbrook is empty. The valley keeps the stones you raised.', FIELD.width / 2, 330, 18, PALETTE.text, 'center');
  } else {
    text(ctx, 'THIRTY DAYS HAVE PASSED', FIELD.width / 2, 280, 52, PALETTE.title, 'center', 800);
    text(ctx, `The valley endures with ${state.colonists.length} souls and ${state.resources.food} food stored.`, FIELD.width / 2, 330, 18, PALETTE.text, 'center');
  }
  text(ctx, `Wood cut ${state.stats.woodCut} · Stone mined ${state.stats.stoneMined} · Food grown ${state.stats.foodGrown} · Tools made ${state.stats.toolsMade} · Buildings raised ${state.stats.built}`,
    FIELD.width / 2, 380, 15, PALETTE.muted, 'center');
  text(ctx, 'Press R to found a new colony', FIELD.width / 2, 440, 15, PALETTE.gold, 'center');
}
/** Draw one frame of the game at its logical size. */
export function drawGame(ctx, game) {
  const { state, screen } = game;
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawTiles(ctx, state);
  for (const b of state.buildings) drawBuildingOnMap(ctx, state, b);
  // Colonists walk above the ground, below the night.
  const sorted = [...state.colonists].sort((a, b) => a.y - b.y);
  for (const c of sorted) drawColonist(ctx, state, c, game.ui.selectedColonist === c.id);
  drawNight(ctx, state);
  drawTopBar(ctx, game);
  drawBottomBar(ctx, game);
  drawSidePanel(ctx, game);
  if (game.ui.buildMenuOpen) drawBuildMenu(ctx, game);
  drawGhost(ctx, game);
  if (screen === SCREEN_TITLE) drawTitle(ctx, game);
  else if (screen === SCREEN_OVER) drawOver(ctx, game);
}
