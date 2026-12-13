// Canvas rendering for Thornwall Tactics. All art is drawn in code: the
// meadow, river and bridges, forests and hills, and a distinct little figure
// for every class. render(state) draws one frame; main.js owns the state.

import { COLS, ROWS, MAP, TERRAIN, CLASSES } from './config.js';
import { tileHash } from './rng.js';
import { key } from './logic.js';

export const W = 1280;
export const H = 720;
export const OX = 20;
export const OY = 78;
export const TILE = 74;
export const PANEL_X = 924;

export const tileCenter = (x, y) => ({ cx: OX + x * TILE + TILE / 2, cy: OY + y * TILE + TILE / 2 });
export const pixelToTile = (px, py) => ({ x: Math.floor((px - OX) / TILE), y: Math.floor((py - OY) / TILE) });

// Action buttons in the side panel; main.js hit-tests the same rectangles.
export function buttonRects() {
  const x = PANEL_X + 16;
  const w = 152;
  return [
    { id: 'attack', label: 'Attack', x, y: 356, w, h: 40 },
    { id: 'special', label: 'Special', x: x + w + 8, y: 356, w, h: 40 },
    { id: 'wait', label: 'Wait (E)', x, y: 404, w, h: 40 },
    { id: 'help', label: 'Help (H)', x: x + w + 8, y: 404, w, h: 40 },
  ];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------- terrain
function drawTile(ctx, x, y, time) {
  const px = OX + x * TILE;
  const py = OY + y * TILE;
  const t = MAP[y][x];
  const v = tileHash(x, y);
  if (t === 'W') {
    const grad = ctx.createLinearGradient(px, py, px, py + TILE);
    grad.addColorStop(0, '#2b6ea8');
    grad.addColorStop(1, '#1d4f7e');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190,225,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 24 + Math.sin(time / 700 + x * 1.7 + i * 2.1) * 3;
      const wx = px + 8 + tileHash(x, y, i) * 30;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 10, wy - 5, wx + 20, wy);
      ctx.quadraticCurveTo(wx + 30, wy + 5, wx + 40, wy);
      ctx.stroke();
    }
    return;
  }
  // Grass base with per-tile variation and a soft checker.
  const light = (x + y) % 2 === 0;
  ctx.fillStyle = light ? `rgb(${92 + v * 16},${138 + v * 14},${66 + v * 10})` : `rgb(${82 + v * 14},${126 + v * 14},${60 + v * 10})`;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(46,74,34,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const gx = px + 8 + tileHash(x, y, i + 10) * (TILE - 16);
    const gy = py + 10 + tileHash(x, y, i + 20) * (TILE - 18);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2, gy - 6);
    ctx.moveTo(gx + 3, gy);
    ctx.lineTo(gx + 5, gy - 7);
    ctx.stroke();
  }
  if (tileHash(x, y, 99) > 0.86 && t === '.') {
    ctx.fillStyle = '#f4e38a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + 14 + tileHash(x, y, i + 30) * 44, py + 14 + tileHash(x, y, i + 40) * 44, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (t === 'F') {
    // A cluster of pines; units standing here are drawn after, in front.
    const trees = [[0.3, 0.34, 1], [0.68, 0.26, 0.85], [0.5, 0.62, 1.1], [0.2, 0.72, 0.8], [0.82, 0.68, 0.9]];
    for (const [fx, fy, s] of trees) {
      const tx = px + fx * TILE;
      const ty = py + fy * TILE;
      ctx.fillStyle = 'rgba(30,50,24,0.35)';
      ctx.beginPath(); ctx.ellipse(tx, ty + 12 * s, 13 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(tx - 2.5 * s, ty + 4 * s, 5 * s, 9 * s);
      for (let layer = 0; layer < 3; layer++) {
        const wdt = (17 - layer * 4.5) * s;
        const top = ty - 22 * s + layer * 9 * s;
        ctx.fillStyle = ['#2e5d33', '#35703c', '#3f8447'][layer];
        ctx.beginPath();
        ctx.moveTo(tx - wdt, top + 14 * s);
        ctx.lineTo(tx, top);
        ctx.lineTo(tx + wdt, top + 14 * s);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (t === 'H') {
    ctx.fillStyle = 'rgba(120,96,58,0.5)';
    ctx.beginPath(); ctx.ellipse(px + TILE / 2, py + TILE * 0.66, TILE * 0.42, TILE * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a98a58';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 12);
    ctx.quadraticCurveTo(px + TILE / 2, py + 6, px + TILE - 8, py + TILE - 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c2a26e';
    ctx.beginPath();
    ctx.moveTo(px + 22, py + TILE - 14);
    ctx.quadraticCurveTo(px + TILE / 2, py + 16, px + TILE - 24, py + TILE - 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,40,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 12, py + 30);
    ctx.quadraticCurveTo(px + TILE / 2, py + 24, px + TILE / 2 + 12, py + 30);
    ctx.stroke();
  } else if (t === 'B') {
    ctx.fillStyle = '#1d4f7e';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.fillStyle = '#75552f';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + i * 15 + 2, py + 8, 3, TILE - 16);
    ctx.fillStyle = '#5d4326';
    ctx.fillRect(px, py + 4, TILE, 6);
    ctx.fillRect(px, py + TILE - 10, TILE, 6);
    ctx.fillStyle = '#4a351e';
    for (const fx of [0.12, 0.5, 0.88]) {
      ctx.beginPath(); ctx.arc(px + fx * TILE, py + 7, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px + fx * TILE, py + TILE - 7, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (t === '#') {
    ctx.fillStyle = '#6d6a72';
    roundRect(ctx, px + 7, py + 16, TILE - 14, TILE - 22, 5); ctx.fill();
    ctx.fillStyle = '#83808c';
    roundRect(ctx, px + 7, py + 10, TILE - 14, 20, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(40,38,48,0.55)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(px + 7, py + 16 + i * 16); ctx.lineTo(px + TILE - 7, py + 16 + i * 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 7 + i * 20, py + 16); ctx.lineTo(px + 7 + i * 20, py + TILE - 6); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(90,130,70,0.8)';
    ctx.beginPath(); ctx.ellipse(px + 18, py + 14, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + TILE - 16, py + 12, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------------------------------------------------------- units
export function drawUnitFigure(ctx, unit, cx, cy, s, time) {
  const c = CLASSES[unit.cls];
  const bob = unit.alive ? Math.sin(time / 480 + unit.id * 1.7) * 1.6 * s : 0;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(unit.facing * s, s);
  // Shadow
  ctx.fillStyle = 'rgba(20,34,16,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 26, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  const bulky = unit.cls === 'brute' ? 1.25 : unit.cls === 'goblin' ? 0.78 : 1;
  ctx.scale(bulky, bulky);
  // Cloak / body
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(-13, 24);
  ctx.quadraticCurveTo(-15, -2, -8, -12);
  ctx.lineTo(8, -12);
  ctx.quadraticCurveTo(15, -2, 13, 24);
  ctx.quadraticCurveTo(0, 28, -13, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(2, -12); ctx.lineTo(8, -12); ctx.quadraticCurveTo(15, -2, 13, 24); ctx.quadraticCurveTo(7, 26, 2, 25);
  ctx.closePath(); ctx.fill();
  // Belt + trim
  ctx.fillStyle = c.trim;
  ctx.fillRect(-10, 6, 20, 4);
  ctx.fillRect(-2, -12, 4, 18);
  // Head
  const skin = unit.side === 'hero' ? '#f0c8a0' : unit.cls === 'hexer' ? '#d9b8c9' : '#8fae5a';
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -20, 9, 0, Math.PI * 2); ctx.fill();
  // Eyes
  ctx.fillStyle = '#26221e';
  ctx.beginPath(); ctx.arc(3.5, -20, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-2.5, -20, 1.4, 0, Math.PI * 2); ctx.fill();

  if (unit.cls === 'knight') {
    ctx.fillStyle = '#c7d2e0';
    ctx.beginPath(); ctx.arc(0, -22, 10, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10, -23, 20, 4);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(10, -30, 9, -22); ctx.lineTo(2, -24); ctx.closePath(); ctx.fill();
    // Shield
    ctx.fillStyle = '#37507a';
    ctx.beginPath(); ctx.moveTo(-20, -6); ctx.lineTo(-9, -6); ctx.lineTo(-9, 8); ctx.quadraticCurveTo(-14.5, 16, -20, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d9e6f7'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f2c14e'; ctx.fillRect(-16, -2, 3, 10); ctx.fillRect(-19, 1, 9, 3);
    // Sword
    ctx.strokeStyle = '#e8eef6'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(12, 4); ctx.lineTo(24, -14); ctx.stroke();
    ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(9, 8); ctx.lineTo(13, 2); ctx.stroke();
  } else if (unit.cls === 'archer' || unit.cls === 'darkarcher') {
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(0, -21, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(0, -12, -11, -21); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6e4f2e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(15, -2, 15, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.9)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(15 + 15 * Math.cos(-Math.PI * 0.45), -2 + 15 * Math.sin(-Math.PI * 0.45));
    ctx.lineTo(15 + 15 * Math.cos(Math.PI * 0.45), -2 + 15 * Math.sin(Math.PI * 0.45)); ctx.stroke();
    ctx.strokeStyle = '#d9c9a8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(24, -2); ctx.stroke();
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.moveTo(-13, -24); ctx.lineTo(2, -46); ctx.quadraticCurveTo(8, -34, 13, -24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.ellipse(0, -24, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6e4f2e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 22); ctx.lineTo(18, -22); ctx.stroke();
    const glow = 0.75 + Math.sin(time / 300 + unit.id) * 0.25;
    ctx.fillStyle = unit.cls === 'mage' ? `rgba(255,170,60,${glow})` : `rgba(220,90,200,${glow})`;
    ctx.beginPath(); ctx.arc(18, -27, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(16, -29, 2, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'cleric') {
    ctx.fillStyle = '#f4ecd4';
    ctx.beginPath(); ctx.arc(0, -21, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(0, -11, -11, -21); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 22); ctx.lineTo(16, -18); ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(14.5, -30, 3.4, 13); ctx.fillRect(11, -26, 10.5, 3.4);
  } else if (unit.cls === 'brute') {
    ctx.fillStyle = '#3d4a26';
    ctx.beginPath(); ctx.arc(0, -24, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e8e0c8';
    ctx.beginPath(); ctx.moveTo(-6, -13); ctx.lineTo(-4, -19); ctx.lineTo(-1, -13); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(3, -13); ctx.lineTo(6, -19); ctx.lineTo(8, -13); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5d4326'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(22, -12); ctx.stroke();
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath(); ctx.moveTo(22, -20); ctx.quadraticCurveTo(32, -12, 24, -2); ctx.quadraticCurveTo(19, -11, 22, -20); ctx.fill();
  } else if (unit.cls === 'goblin') {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.moveTo(-8, -24); ctx.lineTo(-19, -30); ctx.lineTo(-9, -16); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, -24); ctx.lineTo(19, -30); ctx.lineTo(9, -16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(11, 4); ctx.lineTo(20, -6); ctx.stroke();
  }
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${Math.min(0.55, unit.flash)})`;
    ctx.beginPath(); ctx.arc(0, -6, 24, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, state, unit) {
  const { cx, cy } = tileCenter(unit.px, unit.py);
  const isActive = state.activeId === unit.id && state.phase === 'battle';
  // Side ring under the unit
  ctx.strokeStyle = unit.side === 'hero' ? 'rgba(90,170,255,0.95)' : 'rgba(255,96,80,0.95)';
  ctx.lineWidth = isActive ? 4 : 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 27, 24, 9, 0, 0, Math.PI * 2); ctx.stroke();
  if (isActive) {
    const pulse = 1 + Math.sin(state.time / 220) * 0.08;
    ctx.strokeStyle = 'rgba(255,210,80,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 27, 29 * pulse, 11 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    // Bouncing marker
    const my = cy - 58 + Math.sin(state.time / 260) * 4;
    ctx.fillStyle = '#ffd250';
    ctx.beginPath(); ctx.moveTo(cx - 8, my); ctx.lineTo(cx + 8, my); ctx.lineTo(cx, my + 11); ctx.closePath(); ctx.fill();
  }
  if (unit.acted && state.phase === 'battle' && !isActive) ctx.globalAlpha = 0.62;
  drawUnitFigure(ctx, unit, cx, cy + 2, 1.05, state.time);
  ctx.globalAlpha = 1;
  // HP bar
  const w = 46;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(18,22,18,0.75)';
  roundRect(ctx, cx - w / 2 - 1, cy + 32, w + 2, 8, 3); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#58c96b' : frac > 0.25 ? '#e8b93e' : '#e05252';
  if (frac > 0) { roundRect(ctx, cx - w / 2, cy + 33, w * frac, 6, 3); ctx.fill(); }
  text(ctx, `${unit.hp}`, cx, cy + 36.5, 9, '#ffffff', 'center', '700');
}

// ---------------------------------------------------------------- panels
function drawTopBar(ctx, state) {
  ctx.fillStyle = '#17251c';
  ctx.fillRect(0, 0, W, 66);
  ctx.fillStyle = '#22382a';
  ctx.fillRect(0, 64, W, 2);
  text(ctx, 'THORNWALL TACTICS', 20, 22, 19, '#f2d492', 'left', '800');
  const heroesLeft = state.units.filter((u) => u.side === 'hero' && u.alive).length;
  const foesLeft = state.units.filter((u) => u.side === 'enemy' && u.alive).length;
  const phaseLabel = state.phase === 'menu' ? 'Defend the bridges' : state.phase === 'won' ? 'Victory — the wall stands' : state.phase === 'lost' ? 'Defeat — the wall has fallen' : `Round ${state.round} · ${state.activeSide === 'hero' ? 'Your move' : 'Enemy move'}`;
  text(ctx, `${phaseLabel}   ·   Heroes ${heroesLeft}/4   ·   Foes ${foesLeft}/7`, 20, 47, 13.5, '#cfe3cf');
  // Turn order chips
  text(ctx, 'TURN ORDER', 402, 15, 11, '#9db8a2', 'left', '700');
  const order = state.order.map((id) => state.units.find((u) => u.id === id)).filter(Boolean);
  order.forEach((u, i) => {
    const x = 402 + i * 72;
    const active = u.id === state.activeId && state.phase === 'battle';
    ctx.fillStyle = !u.alive ? '#2a2f2c' : active ? '#4a3d14' : u.side === 'hero' ? '#1e3a52' : '#4a2422';
    roundRect(ctx, x, 24, 66, 36, 7); ctx.fill();
    ctx.strokeStyle = active ? '#ffd250' : u.side === 'hero' ? '#4f83cc' : '#b0503f';
    ctx.lineWidth = active ? 3 : 1.5;
    roundRect(ctx, x, 24, 66, 36, 7); ctx.stroke();
    ctx.save();
    ctx.beginPath(); roundRect(ctx, x, 24, 66, 36, 7); ctx.clip();
    if (!u.alive) ctx.globalAlpha = 0.35;
    else if (u.acted && !active) ctx.globalAlpha = 0.55;
    drawUnitFigure(ctx, u, x + 17, 45, 0.52, state.time);
    ctx.restore();
    text(ctx, u.name === 'Mother Hex' ? 'Hex' : u.name.split(' ')[0], x + 31, 36, 11.5, u.alive ? '#f4f1e4' : '#8a8f8a', 'left', '700');
    text(ctx, u.alive ? `${u.hp} HP` : 'fallen', x + 31, 51, 10.5, u.alive ? '#bcd2bc' : '#8a8f8a');
    if (i < order.length - 1) text(ctx, '›', x + 68.5, 42, 15, '#7d977f', 'center', '700');
  });
}

function statLine(ctx, label, value, x, y) {
  text(ctx, label, x, y, 13, '#9db8a2');
  text(ctx, String(value), x + 118, y, 13.5, '#f4f1e4', 'left', '700');
}

function drawPanel(ctx, state) {
  const x = PANEL_X;
  ctx.fillStyle = '#1b2b21';
  roundRect(ctx, x, 78, 336, 592, 10); ctx.fill();
  ctx.strokeStyle = '#33513c'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, 78, 336, 592, 10); ctx.stroke();
  const u = state.infoUnit;
  if (u) {
    const c = CLASSES[u.cls];
    ctx.fillStyle = u.side === 'hero' ? '#1e3a52' : '#4a2422';
    roundRect(ctx, x + 14, 92, 308, 96, 9); ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 2;
    roundRect(ctx, x + 14, 92, 308, 96, 9); ctx.stroke();
    drawUnitFigure(ctx, u, x + 56, 146, 1.25, state.time);
    text(ctx, u.name, x + 100, 114, 21, '#ffffff', 'left', '800');
    text(ctx, `${c.label} · ${u.side === 'hero' ? 'Hero' : 'Enemy'}${u.id === state.activeId && state.phase === 'battle' ? ' · acting now' : ''}`, x + 100, 138, 13, '#cfe3cf');
    const w = 196;
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, x + 100, 152, w, 14, 4); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#58c96b' : frac > 0.25 ? '#e8b93e' : '#e05252';
    if (frac > 0) { roundRect(ctx, x + 100, 152, w * frac, 14, 4); ctx.fill(); }
    text(ctx, `${u.hp} / ${u.maxHp} HP`, x + 100 + w / 2, 159.5, 11.5, '#ffffff', 'center', '700');
    statLine(ctx, 'Move', u.move, x + 22, 212);
    statLine(ctx, 'Range', u.range, x + 172, 212);
    statLine(ctx, 'Attack', u.atk, x + 22, 236);
    statLine(ctx, 'Speed', u.speed, x + 172, 236);
    if (u.side === 'hero') {
      const cd = u.cooldown > 0 ? ` (ready in ${u.cooldown})` : ' (ready!)';
      text(ctx, `★ ${c.special}${cd}`, x + 22, 262, 14, u.cooldown > 0 ? '#9db8a2' : '#ffd250', 'left', '700');
      wrapText(ctx, c.specialBlurb, x + 22, 282, 292, 12.5, '#cfe3cf', 16);
    } else {
      wrapText(ctx, 'Foes hunt the weakest hero they can reach. Forest cover and hills blunt their blows.', x + 22, 268, 292, 12.5, '#cfe3cf', 16);
    }
  }
  // Prompt line
  ctx.fillStyle = '#24382b';
  roundRect(ctx, x + 14, 308, 308, 38, 8); ctx.fill();
  wrapText(ctx, state.prompt, x + 24, 320, 290, 13.5, '#ffe9a8', 17, '700');
  // Buttons
  for (const b of buttonRects()) {
    const enabled = state.buttonEnabled[b.id];
    const armed = (b.id === 'attack' && state.mode === 'target-attack') || (b.id === 'special' && state.mode === 'target-special');
    let label = b.label;
    if (b.id === 'special' && state.activeUnit && state.activeUnit.side === 'hero') {
      label = state.activeUnit.cooldown > 0 ? `★ ${state.activeUnit.cooldown} rounds` : '★ Special';
    }
    ctx.fillStyle = armed ? '#8a6d1c' : enabled ? '#2e5d3a' : '#26332a';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill();
    ctx.strokeStyle = armed ? '#ffd250' : enabled ? '#58c96b' : '#3a4a3e';
    ctx.lineWidth = armed ? 2.5 : 1.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8); ctx.stroke();
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 15, enabled || armed ? '#ffffff' : '#7d8a7d', 'center', '700');
  }
  // Terrain under cursor
  const t = TERRAIN[MAP[state.cursor.y][state.cursor.x]];
  text(ctx, `Tile: ${t.name}`, x + 22, 468, 13.5, '#f2d492', 'left', '700');
  wrapText(ctx, t.blurb, x + 22, 487, 292, 12.5, '#cfe3cf', 16);
  // Combat log
  text(ctx, 'BATTLE LOG', x + 22, 528, 11.5, '#9db8a2', 'left', '700');
  ctx.strokeStyle = '#33513c'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + 22, 540); ctx.lineTo(x + 314, 540); ctx.stroke();
  state.log.slice(-6).forEach((line, i) => {
    wrapText(ctx, line, x + 22, 554 + i * 19, 292, 12.5, i === state.log.slice(-6).length - 1 ? '#f4f1e4' : '#a9bfa9', 15);
  });
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight, weight = '500') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = String(str).split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, ly, size, color, 'left', weight);
      line = word;
      ly += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, ly, size, color, 'left', weight);
  return ly;
}

// ---------------------------------------------------------------- overlays
function drawOverlay(ctx, state) {
  if (state.phase === 'battle' && !state.help) return;
  ctx.fillStyle = 'rgba(10,18,13,0.72)';
  ctx.fillRect(0, 66, W, H - 66);
  const cx = 464;
  if (state.help) {
    ctx.fillStyle = '#1b2b21';
    roundRect(ctx, cx - 330, 120, 660, 480, 14); ctx.fill();
    ctx.strokeStyle = '#58c96b'; ctx.lineWidth = 2;
    roundRect(ctx, cx - 330, 120, 660, 480, 14); ctx.stroke();
    text(ctx, 'How to play', cx, 158, 30, '#f2d492', 'center', '800');
    const lines = [
      'Units act in the turn order shown at the top — fastest first.',
      'On a hero\u2019s turn: click a blue tile to move (forest and hills cost 2,',
      'the river can only be crossed at the two bridges), then click a red',
      'tile to attack — or attack first and skip the move.',
      '',
      '★ Special abilities recharge over 3 rounds: the Knight cleaves all',
      'adjacent foes, the Archer pierces a line, the Mage\u2019s fireball blasts',
      'a 3×3 area, and the Cleric mends an ally for 15 HP.',
      '',
      'Forest gives +3 cover. Hills add +2 damage. Melee defenders may',
      'counterattack. Defeat all 7 foes to win; if all 4 heroes fall, you lose.',
      '',
      'Keys: WASD/arrows move cursor · Enter/Space confirm · Tab inspect hero',
      'E wait/end turn · Esc cancel · H help · M mute · R restart',
    ];
    lines.forEach((l, i) => text(ctx, l, cx - 300, 200 + i * 26, 16.5, '#e6efdf'));
    text(ctx, 'Press H or Esc to close', cx, 572, 15, '#ffd250', 'center', '700');
    return;
  }
  if (state.phase === 'menu') {
    text(ctx, 'THORNWALL', cx, 168, 64, '#f2d492', 'center', '800');
    text(ctx, 'T A C T I C S', cx, 222, 34, '#a9d69a', 'center', '800');
    wrapText(ctx, 'Seven raiders are crossing the river to burn the thornwall villages. Four heroes hold the bridges. Command them in turn order — use the forest for cover, the hills for power, and their special abilities well.', cx - 320, 272, 640, 17, '#e6efdf', 24);
    // Squad cards
    const heroes = state.units.filter((u) => u.side === 'hero');
    heroes.forEach((u, i) => {
      const x = cx - 330 + i * 168;
      ctx.fillStyle = 'rgba(27,43,33,0.92)';
      roundRect(ctx, x, 352, 156, 150, 10); ctx.fill();
      ctx.strokeStyle = CLASSES[u.cls].color; ctx.lineWidth = 2;
      roundRect(ctx, x, 352, 156, 150, 10); ctx.stroke();
      drawUnitFigure(ctx, u, x + 78, 408, 1.15, state.time);
      text(ctx, u.name, x + 78, 452, 17, '#ffffff', 'center', '800');
      text(ctx, `${CLASSES[u.cls].label} · ★ ${CLASSES[u.cls].special}`, x + 78, 476, 12, '#cfe3cf', 'center');
    });
    ctx.fillStyle = '#2e5d3a';
    roundRect(ctx, cx - 130, 532, 260, 54, 10); ctx.fill();
    ctx.strokeStyle = '#ffd250'; ctx.lineWidth = 2.5;
    roundRect(ctx, cx - 130, 532, 260, 54, 10); ctx.stroke();
    text(ctx, '▶  Begin the battle', cx, 560, 20, '#ffffff', 'center', '800');
    text(ctx, 'Click or press Enter · H for help · M mute', cx, 612, 14, '#bcd2bc', 'center');
    return;
  }
  // Victory / defeat
  const won = state.phase === 'won';
  text(ctx, won ? 'VICTORY!' : 'THE WALL HAS FALLEN', cx, 190, 52, won ? '#ffd250' : '#e05252', 'center', '800');
  wrapText(ctx, won
    ? 'The last raider falls at the bridge. The thornwall villages are safe — and the heroes\u2019 names will be sung at the harvest fire.'
    : 'The bridges are lost and the raiders pour through. The villages will remember who stood, and for how long.', cx - 310, 244, 620, 17, '#e6efdf', 24);
  const s = state.stats;
  const rows = [
    ['Rounds fought', s.rounds],
    ['Heroes standing', `${state.units.filter((u) => u.side === 'hero' && u.alive).length} / 4`],
    ['Foes defeated', `${s.kills} / 7`],
    ['Damage dealt', s.damageDealt],
    ['Damage taken', s.damageTaken],
    ['Healing done', s.healing],
  ];
  ctx.fillStyle = 'rgba(27,43,33,0.92)';
  roundRect(ctx, cx - 210, 322, 420, 196, 12); ctx.fill();
  ctx.strokeStyle = won ? '#ffd250' : '#7a3a3a'; ctx.lineWidth = 2;
  roundRect(ctx, cx - 210, 322, 420, 196, 12); ctx.stroke();
  rows.forEach(([label, value], i) => {
    text(ctx, label, cx - 180, 352 + i * 28, 16, '#cfe3cf');
    text(ctx, String(value), cx + 180, 352 + i * 28, 16, '#ffffff', 'right', '800');
  });
  // Surviving heroes take a bow
  state.units.filter((u) => u.side === 'hero' && u.alive).forEach((u, i, arr) => {
    drawUnitFigure(ctx, u, cx + (i - (arr.length - 1) / 2) * 84, 568, 1.1, state.time);
  });
  ctx.fillStyle = '#2e5d3a';
  roundRect(ctx, cx - 130, 606, 260, 50, 10); ctx.fill();
  ctx.strokeStyle = '#ffd250'; ctx.lineWidth = 2.5;
  roundRect(ctx, cx - 130, 606, 260, 50, 10); ctx.stroke();
  text(ctx, '↻  Play again (R)', cx, 632, 19, '#ffffff', 'center', '800');
}

// ---------------------------------------------------------------- frame
export function render(ctx, state) {
  ctx.fillStyle = '#101c14';
  ctx.fillRect(0, 0, W, H);
  // Board frame
  ctx.fillStyle = '#0c150f';
  roundRect(ctx, OX - 6, OY - 6, COLS * TILE + 12, ROWS * TILE + 12, 10); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, x, y, state.time);
  ctx.strokeStyle = 'rgba(30,50,30,0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(OX + x * TILE, OY); ctx.lineTo(OX + x * TILE, OY + ROWS * TILE); ctx.stroke(); }
  for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(OX, OY + y * TILE); ctx.lineTo(OX + COLS * TILE, OY + y * TILE); ctx.stroke(); }

  if (state.phase === 'battle') {
    // Movement range
    if (state.mode === 'move' && state.reach) {
      for (const node of state.reach.values()) {
        if (node.cost === 0) continue;
        ctx.fillStyle = 'rgba(80,160,255,0.34)';
        ctx.fillRect(OX + node.x * TILE + 2, OY + node.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = 'rgba(150,205,255,0.8)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(OX + node.x * TILE + 2, OY + node.y * TILE + 2, TILE - 4, TILE - 4);
        text(ctx, String(node.cost), OX + node.x * TILE + 11, OY + node.y * TILE + 11, 11, 'rgba(230,245,255,0.95)', 'center', '700');
      }
    }
    // Attack / special target tiles
    if (state.targetTiles && state.targetTiles.length) {
      const heal = state.mode === 'target-special' && state.activeUnit && state.activeUnit.cls === 'cleric';
      for (const t of state.targetTiles) {
        ctx.fillStyle = heal ? 'rgba(90,220,140,0.30)' : 'rgba(255,80,60,0.30)';
        ctx.fillRect(OX + t.x * TILE + 2, OY + t.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = heal ? 'rgba(140,255,180,0.9)' : 'rgba(255,140,120,0.9)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(OX + t.x * TILE + 2, OY + t.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    // Blast / line preview under the cursor
    if (state.previewTiles && state.previewTiles.length) {
      for (const t of state.previewTiles) {
        ctx.fillStyle = 'rgba(255,170,40,0.45)';
        ctx.fillRect(OX + t.x * TILE + 2, OY + t.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = '#ffb02e';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(OX + t.x * TILE + 2, OY + t.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    // Path preview
    if (state.pathPreview && state.pathPreview.length > 1) {
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 4;
      ctx.setLineDash([2, 9]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      state.pathPreview.forEach((p, i) => {
        const { cx, cy } = tileCenter(p.x, p.y);
        if (i === 0) ctx.moveTo(cx, cy + 24); else ctx.lineTo(cx, cy + 24);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      const end = state.pathPreview[state.pathPreview.length - 1];
      const { cx, cy } = tileCenter(end.x, end.y);
      ctx.strokeStyle = '#ffd250'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy + 27, 26, 10, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // Cursor
    const cur = state.cursor;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    const cxp = OX + cur.x * TILE;
    const cyp = OY + cur.y * TILE;
    const L = 16;
    for (const [sx, sy, dx, dy] of [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cxp + sx * TILE + dx * 3, cyp + sy * TILE + dy * (3 + L));
      ctx.lineTo(cxp + sx * TILE + dx * 3, cyp + sy * TILE + dy * 3);
      ctx.lineTo(cxp + sx * TILE + dx * (3 + L), cyp + sy * TILE + dy * 3);
      ctx.stroke();
    }
  }

  // Units, back row first
  const sorted = state.units.filter((u) => u.alive).slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnitOnBoard(ctx, state, u);

  // Projectiles
  for (const p of state.projectiles) {
    const t = Math.min(1, p.t);
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * p.arc;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(x - p.r * 0.3, y - p.r * 0.3, p.r * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  // Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Damage / heal floaters
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    text(ctx, f.str, f.x, f.y - f.t * 44, f.size, f.color, 'center', '800');
  }
  ctx.globalAlpha = 1;

  drawTopBar(ctx, state);
  drawPanel(ctx, state);
  text(ctx, state.muted ? 'Sound off (M)' : 'Sound on (M)', PANEL_X + 336, 694, 12.5, '#8fae94', 'right');
  text(ctx, 'Click blue tile to move · red tile to attack · Tab inspect · E wait · H help · R restart', OX, 694, 13.5, '#a9bfa9');

  // Phase banner
  if (state.banner && state.time < state.banner.until && state.phase === 'battle') {
    const remain = state.banner.until - state.time;
    ctx.globalAlpha = Math.min(1, remain / 350);
    ctx.fillStyle = 'rgba(12,22,15,0.82)';
    roundRect(ctx, 264, 330, 400, 84, 12); ctx.fill();
    ctx.strokeStyle = state.banner.color; ctx.lineWidth = 2.5;
    roundRect(ctx, 264, 330, 400, 84, 12); ctx.stroke();
    text(ctx, state.banner.text, 464, 362, 30, state.banner.color, 'center', '800');
    text(ctx, state.banner.sub, 464, 392, 15, '#e6efdf', 'center');
    ctx.globalAlpha = 1;
  }
  drawOverlay(ctx, state);
}

export { key };
