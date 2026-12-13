// Pure battle logic: movement (Dijkstra over terrain costs), attack ranges,
// line/AoE shapes, damage and the enemy AI's choice of move. No DOM, no
// canvas — this file is unit-tested directly under Node.

import { COLS, ROWS, MAP, TERRAIN, CLASSES } from './config.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (x, y) => MAP[y][x];
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function makeUnit(id, name, cls, side, x, y) {
  const c = CLASSES[cls];
  return {
    id, name, cls, side, x, y,
    hp: c.hp, maxHp: c.hp, move: c.move, range: c.range, atk: c.atk, speed: c.speed,
    cooldown: 0, alive: true, acted: false, facing: side === 'hero' ? 1 : -1,
    px: x, py: y, // pixel-space position in tile units, for animation
    flash: 0,
  };
}

// Initiative: fastest first; heroes win ties so the player opens most rounds.
export function turnOrder(units) {
  return units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
}

function occupancy(units, except) {
  const occ = new Map();
  for (const u of units) if (u.alive && u !== except) occ.set(key(u.x, u.y), u);
  return occ;
}

// Every tile `unit` can reach this turn, with the cheapest path to each.
// Dijkstra because forest and hills cost 2. Enemies block passage entirely;
// allies may be passed through but not stopped on.
export function reachable(units, unit) {
  const occ = occupancy(units, unit);
  const best = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const frontier = [best.get(start)];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = TERRAIN[terrainAt(nx, ny)];
      if (!t.passable) continue;
      const blocker = occ.get(key(nx, ny));
      if (blocker && blocker.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
        best.set(k, node);
        frontier.push(node);
      }
    }
  }
  // Cannot end the move on an occupied tile.
  for (const [k, node] of best) {
    if (k !== start && occ.has(k)) best.delete(k);
    else if (k === start) node.path = [{ x: unit.x, y: unit.y }];
  }
  return best;
}

// Tiles within Manhattan `range` of (x, y), clipped to the board.
export function tilesInRange(x, y, range) {
  const out = [];
  for (let ty = y - range; ty <= y + range; ty++) {
    for (let tx = x - range; tx <= x + range; tx++) {
      if (inBounds(tx, ty) && Math.abs(tx - x) + Math.abs(ty - y) <= range) out.push({ x: tx, y: ty });
    }
  }
  return out;
}

// Straight line of tiles from (x,y) toward (tx,ty) — archer's piercing shot.
// Only axis-aligned targets are valid; returns [] otherwise.
export function lineTiles(x, y, tx, ty, range) {
  const dx = Math.sign(tx - x);
  const dy = Math.sign(ty - y);
  if ((dx === 0 && dy === 0) || (dx !== 0 && dy !== 0)) return [];
  const out = [];
  for (let i = 1; i <= range; i++) {
    const nx = x + dx * i;
    const ny = y + dy * i;
    if (!inBounds(nx, ny)) break;
    out.push({ x: nx, y: ny });
    if (!TERRAIN[terrainAt(nx, ny)].passable && terrainAt(nx, ny) === '#') break;
  }
  return out;
}

export function blastTiles(x, y) {
  const out = [];
  for (let ty = y - 1; ty <= y + 1; ty++)
    for (let tx = x - 1; tx <= x + 1; tx++) if (inBounds(tx, ty)) out.push({ x: tx, y: ty });
  return out;
}

// Damage of one hit, before the random spread: hill bonus for the attacker,
// forest cover for the defender. Always at least 1.
export function baseDamage(attacker, defender, scale = 1) {
  let dmg = attacker.atk * scale;
  if (terrainAt(attacker.x, attacker.y) === 'H') dmg += 2;
  dmg -= TERRAIN[terrainAt(defender.x, defender.y)].cover;
  return Math.max(1, Math.round(dmg));
}

export function rollDamage(attacker, defender, rng, scale = 1) {
  const spread = Math.floor(rng() * 3); // 0..2
  const crit = rng() < 0.12;
  let dmg = baseDamage(attacker, defender, scale) + spread;
  if (crit) dmg = Math.round(dmg * 1.5);
  return { dmg: Math.max(1, dmg), crit };
}

// Enemy AI: pick the reachable tile + target that deals the most expected
// damage (preferring a killing blow, then the weakest hero, then cover).
// If nothing can be attacked, advance toward the nearest hero, favouring
// forest/hill tiles on the way.
export function planEnemyMove(units, unit) {
  const heroes = units.filter((u) => u.alive && u.side === 'hero');
  const reach = reachable(units, unit);
  let bestAttack = null;
  for (const node of reach.values()) {
    const probe = { ...unit, x: node.x, y: node.y };
    for (const hero of heroes) {
      if (dist(probe, hero) > unit.range || dist(probe, hero) === 0) continue;
      const dmg = baseDamage(probe, hero);
      const score = dmg * 10 + (dmg >= hero.hp ? 500 : 0) + (30 - hero.hp) - node.cost;
      if (!bestAttack || score > bestAttack.score) bestAttack = { node, target: hero, score };
    }
  }
  if (bestAttack) return { path: bestAttack.node.path, target: bestAttack.target };
  let bestAdvance = null;
  for (const node of reach.values()) {
    const nearest = Math.min(...heroes.map((h) => dist(node, h)));
    const t = terrainAt(node.x, node.y);
    const score = -nearest * 10 + (t === 'F' ? 3 : t === 'H' ? 2 : 0) - node.cost * 0.1;
    if (!bestAdvance || score > bestAdvance.score) bestAdvance = { node, score };
  }
  return { path: bestAdvance.node.path, target: null };
}
