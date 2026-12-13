// Thornwall Tactics — game state and turn flow.
//
// Four heroes hold two river bridges against seven raiders. Units act one at
// a time in initiative (speed) order, shown in the bar at the top: a hero
// may move (blue tiles) then attack (red tiles) or use a special ability;
// enemies are driven by the AI in logic.js. Defeat all seven raiders to
// win; lose all four heroes and the wall falls.
//
// Deterministic screenshot poses: ?shot=start|battle|ability|win&seed=7

import { COLS, ROWS, HEROES, ENEMIES, CLASSES, SPECIAL_COOLDOWN, HEAL_AMOUNT } from './config.js';
import { makeUnit, turnOrder, reachable, tilesInRange, lineTiles, blastTiles, rollDamage, planEnemyMove, dist, key } from './logic.js';
import { render, tileCenter, pixelToTile, buttonRects } from './render.js';
import { makeRng } from './rng.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let generation = 0; // bumped on restart so stale async turns stop

const state = {
  units: [], order: [], orderIdx: -1, activeId: null, activeUnit: null, activeSide: 'hero',
  round: 1, phase: 'menu', mode: 'move', reach: null, targetTiles: [], previewTiles: [],
  pathPreview: [], cursor: { x: 1, y: 3 }, infoUnit: null, log: [], floaters: [],
  particles: [], projectiles: [], stats: null, help: false, muted: false, time: 0,
  banner: null, prompt: '', buttonEnabled: {}, busy: false, rng: makeRng(seed),
};

function log(line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

function freshStats() {
  return { rounds: 1, kills: 0, damageDealt: 0, damageTaken: 0, healing: 0 };
}

function newGame() {
  generation++;
  state.rng = makeRng(seed + generation * 7919);
  state.units = [
    ...HEROES.map(([name, cls, x, y], i) => makeUnit(i, name, cls, 'hero', x, y)),
    ...ENEMIES.map(([name, cls, x, y], i) => makeUnit(10 + i, name, cls, 'enemy', x, y)),
  ];
  state.order = state.units.slice().sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1)).map((u) => u.id);
  state.orderIdx = -1;
  state.activeId = null;
  state.activeUnit = null;
  state.round = 1;
  state.mode = 'move';
  state.reach = null;
  state.targetTiles = [];
  state.previewTiles = [];
  state.pathPreview = [];
  state.log = [];
  state.floaters = [];
  state.particles = [];
  state.projectiles = [];
  state.stats = freshStats();
  state.busy = false;
  state.frozen = false;
  state.banner = null;
  state.infoUnit = state.units[0];
  state.cursor = { x: state.units[0].x, y: state.units[0].y };
}

const unitAt = (x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y);
const alive = (side) => state.units.filter((u) => u.alive && u.side === side);

function banner(text, sub, color) {
  state.banner = { text, sub, color, until: state.time + 1500 };
}

// ------------------------------------------------------------------ turns
function startBattle() {
  state.phase = 'battle';
  log('The raiders are crossing the river!');
  log('Hold the bridges, heroes.');
  banner('ROUND 1', 'Fastest units act first — follow the turn order above', '#ffd250');
  nextTurn();
}

function nextTurn() {
  if (checkEnd()) return;
  for (;;) {
    state.orderIdx++;
    if (state.orderIdx >= state.order.length) {
      state.round++;
      state.stats.rounds = state.round;
      state.orderIdx = 0;
      for (const u of state.units) {
        u.acted = false;
        if (u.cooldown > 0) u.cooldown--;
      }
      log(`— Round ${state.round} —`);
      banner(`ROUND ${state.round}`, `${alive('enemy').length} raiders remain`, '#ffd250');
    }
    const unit = state.units.find((u) => u.id === state.order[state.orderIdx]);
    if (unit && unit.alive) {
      activate(unit);
      return;
    }
  }
}

function activate(unit) {
  state.activeId = unit.id;
  state.activeUnit = unit;
  state.activeSide = unit.side;
  state.infoUnit = unit;
  state.cursor = { x: unit.x, y: unit.y };
  state.targetTiles = [];
  state.previewTiles = [];
  state.pathPreview = [];
  if (unit.side === 'hero') {
    state.mode = 'move';
    state.reach = reachable(state.units, unit);
    sfx.turn();
  } else {
    state.mode = 'enemy';
    state.reach = null;
    sfx.enemyTurn();
    runEnemyTurn(unit, generation);
  }
}

function endTurn() {
  const unit = state.activeUnit;
  if (unit) unit.acted = true;
  state.reach = null;
  state.targetTiles = [];
  state.previewTiles = [];
  state.pathPreview = [];
  nextTurn();
}

function checkEnd() {
  if (state.phase !== 'battle') return state.phase === 'won' || state.phase === 'lost';
  if (alive('enemy').length === 0) {
    state.phase = 'won';
    log('All raiders defeated. Victory!');
    sfx.victory();
    return true;
  }
  if (alive('hero').length === 0) {
    state.phase = 'lost';
    log('The heroes have fallen…');
    sfx.defeat();
    return true;
  }
  return false;
}

// ------------------------------------------------------------------ combat
function floater(unit, str, color, size = 21) {
  const { cx, cy } = tileCenter(unit.x, unit.y);
  state.floaters.push({ x: cx, y: cy - 34, str, color, size, t: 0 });
}

function burst(unit, color, n = 16) {
  const { cx, cy } = tileCenter(unit.x, unit.y);
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = 40 + state.rng() * 130;
    state.particles.push({ x: cx, y: cy - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, r: 2 + state.rng() * 3.4, color, t: 0, life: 0.55 + state.rng() * 0.4 });
  }
}

async function animateMove(unit, path, gen) {
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1];
    const to = path[i];
    unit.facing = to.x > from.x ? 1 : to.x < from.x ? -1 : unit.facing;
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      if (gen !== generation) return;
      unit.px = from.x + ((to.x - from.x) * s) / steps;
      unit.py = from.y + ((to.y - from.y) * s) / steps - Math.sin((s / steps) * Math.PI) * 0.07;
      await sleep(18);
    }
    unit.x = to.x;
    unit.y = to.y;
    unit.px = to.x;
    unit.py = to.y;
    sfx.step();
  }
}

async function projectile(from, to, color, r = 4.5, arc = 42) {
  const a = tileCenter(from.x, from.y);
  const b = tileCenter(to.x, to.y);
  const p = { x0: a.cx + 14 * from.facing, y0: a.cy - 18, x1: b.cx, y1: b.cy - 14, t: 0, color, r, arc };
  state.projectiles.push(p);
  for (let i = 0; i <= 10; i++) {
    p.t = i / 10;
    await sleep(26);
  }
  state.projectiles = state.projectiles.filter((q) => q !== p);
}

function applyDamage(attacker, defender, scale = 1) {
  const { dmg, crit } = rollDamage(attacker, defender, state.rng, scale);
  defender.hp -= dmg;
  defender.flash = 0.6;
  if (attacker.side === 'hero') state.stats.damageDealt += dmg;
  else state.stats.damageTaken += dmg;
  floater(defender, crit ? `${dmg} CRIT!` : `-${dmg}`, crit ? '#ffd250' : defender.side === 'hero' ? '#ff9a8a' : '#ffffff', crit ? 25 : 21);
  burst(defender, crit ? '#ffd250' : '#e05252', crit ? 22 : 13);
  sfx.hit();
  log(`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (critical!)' : ''}.`);
  if (defender.hp <= 0 && defender.alive) {
    defender.hp = 0;
    defender.alive = false;
    if (defender.side === 'enemy') state.stats.kills++;
    floater(defender, 'FALLEN', '#ffb02e', 19);
    burst(defender, '#9db8a2', 24);
    sfx.death();
    log(`${defender.name} has fallen!`);
  }
  return dmg;
}

async function doAttack(attacker, defender, gen) {
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  const ranged = dist(attacker, defender) > 1;
  if (attacker.cls === 'mage' || attacker.cls === 'hexer') { sfx.magic(); await projectile(attacker, defender, attacker.cls === 'mage' ? '#ffb02e' : '#e06ac8', 6, 30); }
  else if (ranged) { sfx.bow(); await projectile(attacker, defender, '#f4e8c8', 3.4, 48); }
  else { sfx.sword(); await sleep(160); }
  if (gen !== generation) return;
  applyDamage(attacker, defender);
  await sleep(420);
  // Counterattack: a surviving defender in range strikes back at 60%.
  if (defender.alive && attacker.alive && dist(defender, attacker) <= defender.range && gen === generation) {
    defender.facing = attacker.x >= defender.x ? 1 : -1;
    log(`${defender.name} counterattacks!`);
    if (dist(defender, attacker) > 1) await projectile(defender, attacker, '#c9d6e8', 3.4, 40);
    else { sfx.sword(); await sleep(150); }
    if (gen !== generation) return;
    applyDamage(defender, attacker, 0.6);
    await sleep(420);
  }
}

async function doSpecial(unit, tx, ty, gen) {
  unit.cooldown = SPECIAL_COOLDOWN;
  const foes = alive('enemy');
  if (unit.cls === 'knight') {
    sfx.sword();
    log(`${unit.name} cleaves in a wide arc!`);
    burst(unit, '#c7d2e0', 20);
    await sleep(220);
    for (const foe of foes.filter((f) => dist(unit, f) === 1)) applyDamage(unit, foe, 0.7);
    await sleep(450);
  } else if (unit.cls === 'archer') {
    sfx.bow();
    const line = lineTiles(unit.x, unit.y, tx, ty, 4);
    const end = line[line.length - 1] || { x: tx, y: ty };
    log(`${unit.name} looses a piercing shot!`);
    await projectile(unit, end, '#ffe9a8', 3.6, 12);
    if (gen !== generation) return;
    for (const t of line) {
      const foe = unitAt(t.x, t.y);
      if (foe && foe.side === 'enemy') applyDamage(unit, foe, 0.9);
    }
    await sleep(450);
  } else if (unit.cls === 'mage') {
    sfx.magic();
    log(`${unit.name} hurls a fireball!`);
    await projectile(unit, { x: tx, y: ty }, '#ff8a3c', 8, 66);
    if (gen !== generation) return;
    sfx.fireball();
    const blast = blastTiles(tx, ty);
    for (const t of blast) {
      const { cx, cy } = tileCenter(t.x, t.y);
      for (let i = 0; i < 7; i++) {
        state.particles.push({ x: cx + (state.rng() - 0.5) * 44, y: cy + (state.rng() - 0.5) * 44, vx: (state.rng() - 0.5) * 90, vy: -40 - state.rng() * 90, r: 3 + state.rng() * 5, color: ['#ff8a3c', '#ffb02e', '#e05252'][i % 3], t: 0, life: 0.7 });
      }
    }
    for (const t of blast) {
      const foe = unitAt(t.x, t.y);
      if (foe && foe.side === 'enemy') applyDamage(unit, foe, 1);
    }
    await sleep(520);
  } else if (unit.cls === 'cleric') {
    const ally = unitAt(tx, ty);
    if (ally && ally.side === 'hero') {
      sfx.heal();
      const healed = Math.min(HEAL_AMOUNT, ally.maxHp - ally.hp);
      ally.hp += healed;
      state.stats.healing += healed;
      floater(ally, `+${healed}`, '#7de89a', 23);
      burst(ally, '#7de89a', 18);
      log(`${unit.name} mends ${ally.name} for ${healed} HP.`);
      await sleep(500);
    }
  }
}

// ------------------------------------------------------------------ enemy AI
async function runEnemyTurn(unit, gen) {
  state.busy = true;
  await sleep(520);
  if (gen !== generation || state.phase !== 'battle') return;
  const plan = planEnemyMove(state.units, unit);
  if (plan.path.length > 1) {
    log(`${unit.name} advances.`);
    await animateMove(unit, plan.path, gen);
  }
  if (gen !== generation) return;
  await sleep(240);
  if (plan.target && plan.target.alive && dist(unit, plan.target) <= unit.range) {
    await doAttack(unit, plan.target, gen);
  } else {
    log(`${unit.name} holds position.`);
    await sleep(260);
  }
  if (gen !== generation) return;
  state.busy = false;
  if (!checkEnd()) endTurn();
}

// ------------------------------------------------------------------ input
function attackTargets(unit) {
  return alive(unit.side === 'hero' ? 'enemy' : 'hero')
    .filter((f) => dist(unit, f) <= unit.range)
    .map((f) => ({ x: f.x, y: f.y }));
}

function enterActMode() {
  state.mode = 'act';
  state.reach = null;
  state.pathPreview = [];
  state.targetTiles = attackTargets(state.activeUnit);
}

function enterSpecialMode() {
  const unit = state.activeUnit;
  if (!unit || unit.side !== 'hero' || unit.cooldown > 0) { sfx.denied(); return; }
  if (unit.cls === 'knight') {
    const adjacent = alive('enemy').filter((f) => dist(unit, f) === 1);
    if (!adjacent.length) { sfx.denied(); log('Cleave needs an adjacent foe.'); return; }
    state.busy = true;
    doSpecial(unit, unit.x, unit.y, generation).then(() => {
      state.busy = false;
      if (!checkEnd()) endTurn();
    });
    return;
  }
  state.mode = 'target-special';
  state.pathPreview = [];
  if (unit.cls === 'archer') {
    state.targetTiles = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .flatMap(([dx, dy]) => lineTiles(unit.x, unit.y, unit.x + dx, unit.y + dy, 4));
  } else if (unit.cls === 'mage') {
    state.targetTiles = tilesInRange(unit.x, unit.y, 3).filter((t) => dist(unit, t) > 0);
  } else if (unit.cls === 'cleric') {
    state.targetTiles = alive('hero').filter((a) => dist(unit, a) <= 3).map((a) => ({ x: a.x, y: a.y }));
  }
  sfx.select();
}

async function heroMoveTo(node) {
  const unit = state.activeUnit;
  state.busy = true;
  state.pathPreview = [];
  await animateMove(unit, node.path, generation);
  state.busy = false;
  log(`${unit.name} moves.`);
  enterActMode();
  if (!state.targetTiles.length && unit.cooldown > 0) {
    // Nothing to hit and no special: still let the player press Wait.
  }
}

async function heroAttackAt(x, y) {
  const unit = state.activeUnit;
  const foe = unitAt(x, y);
  if (!foe || foe.side !== 'enemy' || dist(unit, foe) > unit.range) { sfx.denied(); return; }
  state.busy = true;
  state.targetTiles = [];
  state.previewTiles = [];
  await doAttack(unit, foe, generation);
  state.busy = false;
  if (!checkEnd()) endTurn();
}

async function heroSpecialAt(x, y) {
  const unit = state.activeUnit;
  const valid = state.targetTiles.some((t) => t.x === x && t.y === y);
  if (!valid) { sfx.denied(); return; }
  if (unit.cls === 'cleric') {
    const ally = unitAt(x, y);
    if (!ally || ally.side !== 'hero') { sfx.denied(); return; }
  }
  state.busy = true;
  state.targetTiles = [];
  state.previewTiles = [];
  await doSpecial(unit, x, y, generation);
  state.busy = false;
  if (!checkEnd()) endTurn();
}

function handleTile(x, y) {
  if (state.phase === 'menu') { startBattle(); return; }
  if (state.phase === 'won' || state.phase === 'lost') { restart(); return; }
  if (state.busy || state.help) return;
  const unit = state.activeUnit;
  if (!unit || unit.side !== 'hero') return;
  const clicked = unitAt(x, y);
  if (clicked) state.infoUnit = clicked;
  if (state.mode === 'move') {
    if (clicked && clicked.side === 'enemy' && dist(unit, clicked) <= unit.range) { heroAttackAt(x, y); return; }
    const node = state.reach && state.reach.get(key(x, y));
    if (node && node.cost > 0) { heroMoveTo(node); return; }
    if (x === unit.x && y === unit.y) { enterActMode(); sfx.select(); return; }
    if (clicked) { sfx.select(); return; }
    sfx.denied();
  } else if (state.mode === 'act' || state.mode === 'target-attack') {
    if (clicked && clicked.side === 'enemy') heroAttackAt(x, y);
    else if (clicked) sfx.select();
    else sfx.denied();
  } else if (state.mode === 'target-special') {
    heroSpecialAt(x, y);
  }
}

function handleButton(id) {
  if (id === 'help') { state.help = !state.help; sfx.select(); return; }
  if (state.phase !== 'battle' || state.busy || state.help) return;
  const unit = state.activeUnit;
  if (!unit || unit.side !== 'hero') return;
  if (id === 'attack') {
    if (state.mode === 'move' || state.mode === 'act') {
      state.mode = 'target-attack';
      state.pathPreview = [];
      state.targetTiles = attackTargets(unit);
      if (!state.targetTiles.length) log('No foe in range — move closer first.');
      sfx.select();
    }
  } else if (id === 'special') {
    if (state.mode !== 'target-special') enterSpecialMode();
  } else if (id === 'wait') {
    log(`${unit.name} waits.`);
    endTurn();
  }
}

function restart() {
  newGame();
  state.phase = 'battle';
  log('The raiders are crossing the river!');
  banner('ROUND 1', 'Fastest units act first — follow the turn order above', '#ffd250');
  nextTurn();
}

function updatePreview() {
  state.pathPreview = [];
  state.previewTiles = [];
  if (state.phase !== 'battle' || state.busy) return;
  const { x, y } = state.cursor;
  if (state.mode === 'move' && state.reach) {
    const node = state.reach.get(key(x, y));
    if (node && node.cost > 0) state.pathPreview = node.path;
  } else if (state.mode === 'target-special' && state.activeUnit) {
    const unit = state.activeUnit;
    if (unit.cls === 'mage' && state.targetTiles.some((t) => t.x === x && t.y === y)) {
      state.previewTiles = blastTiles(x, y);
    } else if (unit.cls === 'archer' && state.targetTiles.some((t) => t.x === x && t.y === y)) {
      state.previewTiles = lineTiles(unit.x, unit.y, x, y, 4);
    }
  }
}

function updateUI() {
  const unit = state.activeUnit;
  const heroTurn = state.phase === 'battle' && unit && unit.side === 'hero' && (!state.busy || state.frozen);
  state.buttonEnabled = {
    attack: heroTurn && state.mode !== 'target-special',
    special: heroTurn && unit.cooldown === 0 && state.mode !== 'target-special',
    wait: heroTurn,
    help: true,
  };
  if (state.phase === 'menu') state.prompt = 'Four heroes. Two bridges. Seven raiders.';
  else if (state.phase === 'won') state.prompt = 'Victory! The thornwall stands.';
  else if (state.phase === 'lost') state.prompt = 'Defeat. Press R to try again.';
  else if (!unit) state.prompt = '';
  else if (unit.side === 'enemy') state.prompt = `${unit.name} (${CLASSES[unit.cls].label}) is moving…`;
  else if (state.mode === 'move') state.prompt = `${unit.name}: click a blue tile to move, or a foe in range to attack.`;
  else if (state.mode === 'act') state.prompt = state.targetTiles.length
    ? `${unit.name}: click a red tile to attack, use ★ Special, or Wait.`
    : `${unit.name}: no foe in range. Use ★ Special or Wait (E).`;
  else if (state.mode === 'target-attack') state.prompt = `${unit.name}: choose a foe to attack (Esc to cancel).`;
  else if (state.mode === 'target-special') state.prompt = `${unit.name}: aim ${CLASSES[unit.cls].special} (Esc to cancel).`;
}

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
  const t = pixelToTile(px, py);
  if (t.x >= 0 && t.x < COLS && t.y >= 0 && t.y < ROWS) {
    state.cursor = t;
    const u = unitAt(t.x, t.y);
    if (u && state.phase === 'battle') state.infoUnit = u;
    updatePreview();
  }
});

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
  for (const b of buttonRects()) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) { handleButton(b.id); return; }
  }
  const t = pixelToTile(px, py);
  if (t.x >= 0 && t.x < COLS && t.y >= 0 && t.y < ROWS) {
    state.cursor = t;
    handleTile(t.x, t.y);
  } else if (state.phase === 'menu') startBattle();
  else if (state.phase === 'won' || state.phase === 'lost') restart();
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
  if (k === 'm') {
    state.muted = !state.muted;
    setMuted(state.muted);
    return;
  }
  if (k === 'h') { state.help = !state.help; return; }
  if (state.help) {
    if (k === 'escape') state.help = false;
    return;
  }
  if (k === 'r' && state.phase !== 'menu') { restart(); return; }
  if (state.phase === 'menu') {
    if (k === 'enter' || k === ' ') startBattle();
    return;
  }
  if (state.phase === 'won' || state.phase === 'lost') {
    if (k === 'enter' || k === ' ') restart();
    return;
  }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    state.cursor = {
      x: Math.max(0, Math.min(COLS - 1, state.cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + moves[k][1])),
    };
    const u = unitAt(state.cursor.x, state.cursor.y);
    if (u) state.infoUnit = u;
    updatePreview();
    return;
  }
  if (k === 'tab') {
    const heroes = alive('hero');
    const idx = heroes.findIndex((h) => h.id === (state.infoUnit && state.infoUnit.id));
    const next = heroes[(idx + 1) % heroes.length];
    if (next) {
      state.infoUnit = next;
      state.cursor = { x: next.x, y: next.y };
      updatePreview();
    }
    return;
  }
  if (state.busy) return;
  if (k === 'enter' || k === ' ') handleTile(state.cursor.x, state.cursor.y);
  else if (k === 'e') handleButton('wait');
  else if (k === 'escape') {
    const unit = state.activeUnit;
    if (unit && unit.side === 'hero' && (state.mode === 'target-attack' || state.mode === 'target-special')) {
      // Back to moving if the hero has not moved yet this turn, else to acting.
      if (state.mode === 'target-special' || true) {
        state.mode = state.reach ? 'move' : 'act';
        if (state.mode === 'act') state.targetTiles = attackTargets(unit);
        else state.targetTiles = [];
        state.previewTiles = [];
      }
    }
  }
});

// ------------------------------------------------------------------ shots
function place(name, x, y, hp) {
  const u = state.units.find((q) => q.name === name);
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function setupShot(name) {
  newGame();
  if (name === 'start') {
    state.phase = 'menu';
    state.prompt = 'Four heroes. Two bridges. Seven raiders.';
    return;
  }
  state.phase = 'battle';
  state.busy = true; // frozen pose: no AI, no input needed
  state.frozen = true;
  if (name === 'battle') {
    state.round = 3;
    state.stats = { rounds: 3, kills: 1, damageDealt: 47, damageTaken: 29, healing: 0 };
    place('Bram', 6, 2, 27);
    const sylvi = place('Sylvi', 4, 2, 24);
    place('Odette', 3, 4, 18);
    place('Pell', 2, 6, 27);
    place('Ghor', 8, 2, 21);
    place('Murk', 8, 5, 34);
    const skrit = place('Skrit', 9, 0, 0);
    skrit.alive = false;
    place('Nib', 8, 3, 12);
    place('Vex', 9, 1, 22);
    place('Sorrow', 9, 6, 15);
    place('Mother Hex', 9, 4, 20);
    for (const u of state.units) u.acted = ['Nib', 'Bram'].includes(u.name);
    state.activeId = sylvi.id;
    state.activeUnit = sylvi;
    state.activeSide = 'hero';
    state.infoUnit = sylvi;
    state.mode = 'move';
    state.reach = reachable(state.units, sylvi);
    const node = state.reach.get(key(5, 1));
    state.pathPreview = node ? node.path : [];
    state.cursor = { x: 5, y: 1 };
    state.log = [
      '— Round 3 —',
      'Nib darts across the north bridge!',
      'Bram hits Ghor for 9 on the bridge.',
      'Ghor counterattacks Bram for 6.',
      'Skrit has fallen!',
      'Sylvi takes the hill — +2 damage from high ground.',
    ];
  } else if (name === 'ability') {
    state.round = 4;
    state.stats = { rounds: 4, kills: 1, damageDealt: 63, damageTaken: 41, healing: 15 };
    place('Bram', 6, 5, 19);
    place('Sylvi', 4, 2, 17);
    const odette = place('Odette', 5, 4, 21);
    place('Pell', 3, 6, 24);
    place('Ghor', 8, 4, 18);
    place('Murk', 8, 5, 26);
    const skrit = place('Skrit', 9, 0, 0);
    skrit.alive = false;
    place('Nib', 8, 3, 9);
    place('Vex', 10, 1, 22);
    place('Sorrow', 9, 6, 15);
    place('Mother Hex', 9, 4, 20);
    state.activeId = odette.id;
    state.activeUnit = odette;
    state.activeSide = 'hero';
    state.infoUnit = odette;
    state.mode = 'target-special';
    state.targetTiles = tilesInRange(odette.x, odette.y, 3).filter((t) => dist(odette, t) > 0);
    state.previewTiles = blastTiles(8, 4);
    state.cursor = { x: 8, y: 4 };
    state.log = [
      '— Round 4 —',
      'Murk shoves onto the south bridge.',
      'Pell mends Bram for 15 HP.',
      'Mother Hex hits Sylvi for 7.',
      'The raiders bunch up east of the river…',
      'Odette raises her staff — fireball ready!',
    ];
  } else if (name === 'win') {
    state.round = 6;
    state.stats = { rounds: 6, kills: 7, damageDealt: 168, damageTaken: 74, healing: 30 };
    place('Bram', 7, 2, 14);
    place('Sylvi', 6, 1, 17);
    place('Odette', 5, 4, 9);
    place('Pell', 6, 5, 21);
    for (const u of state.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    state.phase = 'won';
    state.infoUnit = state.units[0];
    state.log = ['Mother Hex has fallen!', 'All raiders defeated. Victory!'];
  }
}

// ------------------------------------------------------------------ loop
newGame();
state.phase = 'menu';
if (shot) setupShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time = now;
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 1.6);
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < 1.15);
  for (const p of state.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  state.particles = state.particles.filter((p) => p.t < p.life);
  updateUI();
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
