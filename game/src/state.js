// state.js — one battle, held in one plain object: the board, the units,
// whose turn it is, the smoke on the field, the battle log and the seeded
// dice. The engine mutates it; the renderer only reads it.

import { BOARD_W, BOARD_H, MAPS, PLAYER_SQUAD } from './maps.js';
import { makeUnit, resetUnitNumbers } from './units.js';
import { terrainFromGlyph } from './terrain.js';

/** Deterministic dice: same seed, same battle, every time. */
export function nextRandom(state) {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

/** A whole-number roll between low and high, inclusive. */
export function rollBetween(state, low, high) {
  return low + Math.floor(nextRandom(state) * (high - low + 1));
}

/** Apply the campaign boons a player has chosen to a fresh squad. */
function applyBoons(units, boons) {
  for (const unit of units) {
    if (boons.includes('hearts')) { unit.maxHp += 6; unit.hp += 6; }
    if (boons.includes('boots')) { unit.movePoints += 1; unit.moveLeft += 1; }
    if (boons.includes('edges')) { unit.damage += 2; unit.hit += 5; }
    if (boons.includes('wards')) { unit.defence += 1; }
  }
}

/**
 * Build a fresh battle on one campaign map.
 * boons: array of boon ids already chosen. seed: shown on screen, drives dice.
 */
export function createBattle(mapIndex, seed = 20261213, boons = []) {
  resetUnitNumbers();
  const map = MAPS[mapIndex];
  const tiles = map.rows.map((row) => [...row].map(terrainFromGlyph));

  const players = PLAYER_SQUAD.map((member, i) => {
    const [x, y] = map.playerStarts[i];
    return makeUnit(member.classId, member.name, 'player', x, y);
  });
  applyBoons(players, boons);
  const enemies = map.enemies.map((e) => makeUnit(e.classId, e.name, 'enemy', e.x, e.y));

  const state = {
    mapIndex, map, seed, boons: [...boons],
    tiles, units: [...players, ...enemies],
    round: 1, turnIndex: 0, order: [],
    smoke: new Map(), // "x,y" -> rounds remaining
    log: [], events: [],
    rngState: (seed ^ (mapIndex * 2654435761)) >>> 0,
    stats: { shots: 0, hits: 0, damageDealt: 0, damageTaken: 0, kills: 0 },
    outcome: null, // 'victory' | 'defeat'
    startedAtRound: 1,
  };
  beginRound(state);
  addLog(state, `${map.name} — ${map.objective}`, 'banner');
  return state;
}

/** Sort the living by speed: fastest acts first, banner-bearers win ties. */
export function computeInitiative(state) {
  return state.units
    .filter((u) => u.alive)
    .sort((a, b) => (b.speed - a.speed) || (a.side === b.side ? a.uid - b.uid : a.side === 'player' ? -1 : 1));
}

/** Start a round: fresh initiative, cooldowns tick, smoke thins. */
export function beginRound(state) {
  state.order = computeInitiative(state);
  state.turnIndex = 0;
  for (const unit of state.units) {
    unit.acted = false;
    for (const ability of unit.abilities) ability.readyIn = Math.max(0, ability.readyIn - 1);
  }
  for (const [key, rounds] of [...state.smoke]) {
    if (rounds <= 1) state.smoke.delete(key);
    else state.smoke.set(key, rounds - 1);
  }
}

/** The unit whose activation it currently is, or null between battles. */
export function currentUnit(state) {
  while (state.turnIndex < state.order.length && !state.order[state.turnIndex].alive) {
    state.turnIndex++;
  }
  return state.order[state.turnIndex] ?? null;
}

/** Append a line to the battle log the side panel shows. */
export function addLog(state, text, kind = 'info') {
  state.log.push({ text, kind, round: state.round });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

/** Queue a visual event (floater, projectile, toast) for the renderer. */
export function pushEvent(state, event) {
  state.events.push(event);
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return 'wall';
  return state.tiles[y][x];
}

export function inSmoke(state, x, y) {
  return state.smoke.has(`${x},${y}`);
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.alive && (side === undefined || u.side === side));
}

/** Manhattan distance — the measure every range in the game uses. */
export function distanceBetween(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
