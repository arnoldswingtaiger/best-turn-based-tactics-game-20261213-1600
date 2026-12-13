// Thornwall Tactics — static data: the map, the terrain and the two forces.
// Everything the battle needs that never changes lives here so logic.js can
// stay pure and main.js can stay about state.

export const COLS = 12;
export const ROWS = 8;

// Terrain glyphs: . meadow  F forest  H hill  W river  B bridge  # ruin wall
export const MAP = [
  '..F...WW.H..',
  '.F....WW...F',
  '....H.BB..#.',
  '.#....WW.F..',
  '...F..WW....',
  '..H...BB.F..',
  '.F....WW..#.',
  '....F.WW.H..',
];

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, cover: 0, passable: true, blurb: 'Open ground. No cover.' },
  F: { name: 'Forest', cost: 2, cover: 3, passable: true, blurb: 'Costs 2 to enter. +3 cover: takes 3 less damage.' },
  H: { name: 'Hill', cost: 2, cover: 0, passable: true, blurb: 'Costs 2 to enter. Attacks from a hill deal +2 damage.' },
  W: { name: 'River', cost: 99, cover: 0, passable: false, blurb: 'Deep water. Impassable — use a bridge.' },
  B: { name: 'Bridge', cost: 1, cover: 0, passable: true, blurb: 'A plank bridge over the river. A chokepoint.' },
  '#': { name: 'Ruin wall', cost: 99, cover: 0, passable: false, blurb: 'Broken stonework. Impassable, blocks movement.' },
};

// Class templates. speed decides the initiative (turn) order; range is in
// tiles (Manhattan); special is the class ability, on a 3-round cooldown.
export const CLASSES = {
  knight: { label: 'Knight', hp: 36, move: 4, range: 1, atk: 10, speed: 6, color: '#4f83cc', trim: '#d9e6f7', special: 'Cleave', specialBlurb: 'Hit every adjacent enemy for 70% damage.' },
  archer: { label: 'Archer', hp: 24, move: 5, range: 3, atk: 8, speed: 9, color: '#4da35a', trim: '#e6f2d8', special: 'Piercing Shot', specialBlurb: 'A shot that pierces every enemy in a straight line, range 4.' },
  mage: { label: 'Mage', hp: 21, move: 4, range: 3, atk: 9, speed: 7, color: '#8a5fc0', trim: '#efe4ff', special: 'Fireball', specialBlurb: 'Explodes in a 3x3 blast at range 3 for full damage.' },
  cleric: { label: 'Cleric', hp: 27, move: 4, range: 2, atk: 6, speed: 8, color: '#d8b84a', trim: '#fff6d8', special: 'Mend', specialBlurb: 'Restore 15 HP to an ally within range 3.' },
  brute: { label: 'Orc Brute', hp: 34, move: 3, range: 1, atk: 11, speed: 4, color: '#5d7a3a', trim: '#2e3d1e', special: '—', specialBlurb: '' },
  goblin: { label: 'Goblin Skirmisher', hp: 18, move: 6, range: 1, atk: 7, speed: 11, color: '#7fae4c', trim: '#33471c', special: '—', specialBlurb: '' },
  darkarcher: { label: 'Dark Archer', hp: 22, move: 4, range: 3, atk: 8, speed: 8, color: '#4a4a63', trim: '#c9c9e0', special: '—', specialBlurb: '' },
  hexer: { label: 'Hexer', hp: 20, move: 4, range: 3, atk: 9, speed: 7, color: '#7a3a63', trim: '#f2d4e6', special: '—', specialBlurb: '' },
};

// Starting forces: [name, class, x, y]
export const HEROES = [
  ['Bram', 'knight', 1, 4],
  ['Sylvi', 'archer', 1, 1],
  ['Odette', 'mage', 2, 5],
  ['Pell', 'cleric', 1, 6],
];

export const ENEMIES = [
  ['Ghor', 'brute', 9, 2],
  ['Murk', 'brute', 10, 5],
  ['Skrit', 'goblin', 9, 0],
  ['Nib', 'goblin', 11, 3],
  ['Vex', 'darkarcher', 10, 1],
  ['Sorrow', 'darkarcher', 11, 6],
  ['Mother Hex', 'hexer', 10, 4],
];

export const SPECIAL_COOLDOWN = 3;
export const HEAL_AMOUNT = 15;
