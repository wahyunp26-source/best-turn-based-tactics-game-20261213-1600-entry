// main.js — Emberbanner Tactics boots here: canvas setup, mouse and keyboard
// input, the turn-flow conductor (your move, then the raiders answer), and
// the deterministic ?shot= scenes used for the entry screenshots.

import { createBattle, currentUnit, addLog, unitAt, terrainAt, livingUnits } from './state.js';
import {
  computeMoveRange, pathToTile, canAttack, previewAttack, resolveAttack,
  performAbility, performMove, finishActivation, abilityTargetError,
  blastTiles, weaponRange, hasLineOfSight, tileKey,
} from './engine.js';
import { enemyChooseAction } from './ai.js';
import { drawFrame } from './render.js';
import { BOARD_X, BOARD_Y, TILE, VIEW_W, VIEW_H } from './panels.js';
import { BOARD_W, BOARD_H, MAPS, BOONS } from './maps.js';
import { playSound, setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const ui = {
  screen: 'title', battle: null, buttons: [], mouse: { x: -99, y: -99 },
  hoverTile: null, cursorTile: null, inspected: null, preview: null,
  lockedTarget: null, abilityMode: null, abilityNote: null, hoverTerrain: null,
  moveRange: null, attackTiles: [], attackableFoes: [], abilityTiles: [],
  blastPreview: null, pathPreview: null, undoSnapshot: null,
  busy: false, muted: false, showHelp: false, boons: [],
  offeredBoons: null, chosenBoon: null,
  floaters: [], projectiles: [], blasts: [], visualPos: new Map(),
  dyingUnits: new Map(), flashUnits: new Map(), lungeOffsets: new Map(),
  toast: null, turnBanner: null, vignetteUntil: 0,
};

let battleToken = 0;
const nowSeconds = () => performance.now() / 1000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function announce(message) {
  statusLine.textContent = message;
}

/** Start (or restart) a battle and hand the first turn to whoever is fastest. */
function startBattle(mapIndex, seed = 20261213 + mapIndex * 7919) {
  battleToken++;
  ui.battle = createBattle(mapIndex, seed, ui.boons);
  ui.screen = 'battle';
  ui.busy = false;
  ui.abilityMode = null;
  ui.lockedTarget = null;
  ui.undoSnapshot = null;
  ui.floaters = [];
  ui.projectiles = [];
  ui.blasts = [];
  ui.visualPos.clear();
  ui.dyingUnits.clear();
  ui.chosenBoon = null;
  const first = currentUnit(ui.battle);
  ui.inspected = first;
  ui.cursorTile = first ? { x: first.x, y: first.y } : null;
  refreshDerived();
  announce(`${ui.battle.map.name}. ${first ? `${first.name} the ${first.title} acts first.` : ''}`);
  showTurnBanner(first);
  if (first && first.side === 'enemy') runEnemyActivations(battleToken);
}

function showTurnBanner(unit) {
  if (!unit) return;
  ui.turnBanner = {
    title: `Round ${ui.battle.round} — ${unit.name}`,
    sub: unit.side === 'player'
      ? `${unit.title} of the Emberbanner — your move`
      : `${unit.title} of the ash-raiders`,
    enemy: unit.side === 'enemy',
    until: nowSeconds() + 1.5,
    duration: 1.5,
  };
  playSound('turn');
}

function showToast(text, seconds = 2.6) {
  ui.toast = { text, until: nowSeconds() + seconds };
}

/** Recompute everything the overlays and preview box need from the state. */
function refreshDerived() {
  const state = ui.battle;
  ui.preview = null;
  ui.pathPreview = null;
  ui.blastPreview = null;
  ui.abilityNote = null;
  if (!state) return;
  const current = currentUnit(state);
  const yourTurn = current && current.side === 'player' && !ui.busy && !state.outcome;
  ui.moveRange = yourTurn ? computeMoveRange(state, current) : null;

  ui.attackTiles = [];
  ui.attackableFoes = [];
  if (yourTurn && !current.actionUsed) {
    const range = weaponRange(state, current);
    for (let y = 0; y < BOARD_H; y++) {
      for (let x = 0; x < BOARD_W; x++) {
        const dist = Math.abs(x - current.x) + Math.abs(y - current.y);
        if (dist >= range.min && dist <= range.max
          && (dist === 1 || hasLineOfSight(state, current, { x, y }))) {
          ui.attackTiles.push({ x, y });
        }
      }
    }
    ui.attackableFoes = livingUnits(state, 'enemy').filter((foe) => canAttack(state, current, foe));
  }

  ui.abilityTiles = [];
  if (yourTurn && ui.abilityMode) {
    for (let y = 0; y < BOARD_H; y++) {
      for (let x = 0; x < BOARD_W; x++) {
        if (!abilityTargetError(state, current, ui.abilityMode, x, y)) {
          ui.abilityTiles.push({ x, y });
        }
      }
    }
    const focus = ui.cursorTile ?? ui.hoverTile;
    if (focus && !abilityTargetError(state, current, ui.abilityMode, focus.x, focus.y)) {
      const radius = ui.abilityMode.radius ?? 0;
      ui.blastPreview = blastTiles(focus.x, focus.y, radius);
      const caught = ui.blastPreview
        .map((t) => unitAt(state, t.x, t.y))
        .filter((u) => u && u.side !== current.side);
      if (radius > 0 && ui.abilityMode.id !== 'smoke') {
        ui.abilityNote = caught.length > 0
          ? `${caught.length} foe(s) in the blast: ${caught.map((u) => u.name).join(', ')}`
            + (ui.abilityMode.id === 'fireball' ? ' — 7 damage + Burning' : '')
          : 'No foes in the blast — aim at a cluster.';
      }
    }
  }

  const focus = ui.cursorTile ?? ui.hoverTile;
  ui.hoverTerrain = focus ? terrainAt(state, focus.x, focus.y) : null;
  if (yourTurn && focus && ui.moveRange && !ui.abilityMode) {
    const node = ui.moveRange.get(tileKey(focus.x, focus.y));
    if (node && node.cost > 0) ui.pathPreview = pathToTile(ui.moveRange, focus.x, focus.y);
  }
  const previewTarget = ui.lockedTarget
    ?? (focus ? unitAt(state, focus.x, focus.y) : null);
  if (yourTurn && !ui.abilityMode && previewTarget && previewTarget.side === 'enemy'
    && !current.actionUsed && canAttack(state, current, previewTarget)) {
    ui.preview = previewAttack(state, current, previewTarget);
    ui.inspected = current;
  } else if (ui.abilityMode && current) {
    ui.inspected = current;
  } else if (focus) {
    const hovered = unitAt(state, focus.x, focus.y);
    if (hovered && !ui.lockedTarget) ui.inspected = hovered;
    else if (current) ui.inspected = current;
  }
}

/** Turn engine events into floaters, projectiles, flashes and sounds. */
function consumeEvents(delay = 0) {
  const state = ui.battle;
  const start = nowSeconds() + delay;
  for (const event of state.events.splice(0)) {
    if (event.type === 'damage') {
      ui.floaters.push({
        x: event.x, y: event.y, label: `-${event.amount}`,
        colour: event.kind === 'crit' ? '#ffb347' : event.kind === 'counter' ? '#e8b4ff' : '#ffffff',
        kind: event.kind, startedAt: start + 0.32, duration: 1.15,
      });
      ui.flashUnits.set(event.uid, 1);
      playSound(event.kind === 'crit' ? 'crit' : 'hit');
    } else if (event.type === 'heal') {
      ui.floaters.push({
        x: event.x, y: event.y, label: `+${event.amount}`, colour: '#7ee08a',
        kind: 'heal', startedAt: start + 0.1, duration: 1.15,
      });
      playSound('heal');
    } else if (event.type === 'miss') {
      ui.floaters.push({
        x: event.x, y: event.y, label: 'MISS', colour: '#8fb8d8',
        kind: 'text', startedAt: start + 0.32, duration: 1.15,
      });
      showToast(event.text);
      playSound('miss');
    } else if (event.type === 'attack') {
      if (event.ranged) {
        ui.projectiles.push({
          fromX: event.fromX, fromY: event.fromY, toX: event.toX, toY: event.toY,
          kind: event.weapon === 'pyromancer' ? 'fire' : event.weapon === 'hexer' ? 'hex' : 'arrow',
          startedAt: start, duration: 0.34,
        });
        playSound(event.weapon === 'pyromancer' ? 'fire' : event.weapon === 'hexer' ? 'hex' : 'bow');
      } else {
        const dx = Math.sign(event.toX - event.fromX) * 13;
        const dy = Math.sign(event.toY - event.fromY) * 9;
        ui.lungeOffsets.set(event.uid, { x: dx, y: dy });
        setTimeout(() => ui.lungeOffsets.delete(event.uid), 240);
        playSound('hit');
      }
    } else if (event.type === 'blast') {
      ui.blasts.push({ x: event.x, y: event.y, radius: event.radius, kind: event.kind, startedAt: start, duration: 0.55 });
      playSound(event.kind === 'fire' ? 'fire' : event.kind === 'hex' ? 'hex' : 'bow');
    } else if (event.type === 'buff') {
      ui.floaters.push({
        x: event.x, y: event.y, label: event.text, colour: '#ffd166',
        kind: 'text', startedAt: start + 0.05, duration: 1.2,
      });
      playSound('heal');
    } else if (event.type === 'death') {
      ui.dyingUnits.set(event.uid, 1);
      playSound('death');
      if (event.side === 'player') ui.vignetteUntil = nowSeconds() + 1.1;
      const fade = setInterval(() => {
        const value = (ui.dyingUnits.get(event.uid) ?? 0) - 0.08;
        if (value <= 0) {
          ui.dyingUnits.delete(event.uid);
          clearInterval(fade);
        } else ui.dyingUnits.set(event.uid, value);
      }, 50);
    }
  }
}

/** Animate a unit walking its path tile by tile. */
async function animateMove(unit, path, token) {
  if (!path || path.length < 2) return;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1];
    const to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      if (token !== battleToken) return;
      ui.visualPos.set(unit.uid, {
        x: from.x + (to.x - from.x) * (s / steps),
        y: from.y + (to.y - from.y) * (s / steps),
      });
      await sleep(26);
    }
    playSound('move');
  }
  ui.visualPos.delete(unit.uid);
}

async function afterPlayerAction(token) {
  consumeEvents();
  refreshDerived();
  const state = ui.battle;
  if (state.outcome) {
    await sleep(900);
    if (token !== battleToken) return;
    finishBattle();
    return;
  }
  const current = currentUnit(state);
  if (current && current.actionUsed && current.moveLeft <= 0) {
    await sleep(420);
    if (token === battleToken) endCurrentTurn(token);
  }
}

function finishBattle() {
  const state = ui.battle;
  ui.screen = 'outcome';
  ui.busy = false;
  if (state.outcome === 'victory') {
    playSound('victory');
    const remaining = BOONS.filter((boon) => !ui.boons.includes(boon.id));
    ui.offeredBoons = remaining.slice(0, 3);
  } else {
    playSound('defeat');
  }
  announce(state.outcome === 'victory' ? 'Victory!' : 'Defeat. The banner falls.');
}

/** Hand over to the next unit; raiders take their turns automatically. */
async function endCurrentTurn(token) {
  const state = ui.battle;
  ui.abilityMode = null;
  ui.lockedTarget = null;
  ui.undoSnapshot = null;
  const next = finishActivation(state);
  consumeEvents();
  if (state.outcome) {
    await sleep(800);
    if (token === battleToken) finishBattle();
    return;
  }
  ui.inspected = next;
  if (next) ui.cursorTile = { x: next.x, y: next.y };
  refreshDerived();
  showTurnBanner(next);
  announce(next ? `${next.name} the ${next.title} acts.` : '');
  if (next && next.side === 'enemy') runEnemyActivations(token);
}

/** Play out consecutive enemy activations with readable pacing. */
async function runEnemyActivations(token) {
  const state = ui.battle;
  ui.busy = true;
  refreshDerived();
  let unit = currentUnit(state);
  while (unit && unit.side === 'enemy' && !state.outcome && token === battleToken) {
    await sleep(780);
    if (token !== battleToken || state.outcome) break;
    const plan = enemyChooseAction(state, unit);
    if (plan.path && plan.path.length > 1) {
      const walked = performMove(state, unit, plan.path);
      consumeEvents();
      await animateMove(unit, walked, token);
      await sleep(180);
    }
    if (unit.alive && !state.outcome && token === battleToken) {
      if (plan.action.kind === 'attack' && plan.action.target.alive) {
        resolveAttack(state, unit, plan.action.target);
        unit.actionUsed = true;
      } else if (plan.action.kind === 'ability') {
        performAbility(state, unit, plan.action.ability, plan.action.x, plan.action.y);
      }
      consumeEvents();
      refreshDerived();
      await sleep(760);
    }
    if (state.outcome || token !== battleToken) break;
    const next = finishActivation(state);
    consumeEvents();
    unit = next;
    ui.inspected = next;
    if (next) ui.cursorTile = { x: next.x, y: next.y };
    refreshDerived();
    if (next && !state.outcome) showTurnBanner(next);
  }
  ui.busy = false;
  if (token !== battleToken) return;
  if (state.outcome) {
    await sleep(700);
    if (token === battleToken) finishBattle();
    return;
  }
  refreshDerived();
}

async function playerMove(path) {
  const state = ui.battle;
  const unit = currentUnit(state);
  const token = battleToken;
  ui.undoSnapshot = { uid: unit.uid, x: unit.x, y: unit.y, moveLeft: unit.moveLeft };
  ui.busy = true;
  ui.lockedTarget = null;
  const walked = performMove(state, unit, path);
  consumeEvents();
  refreshDerived();
  await animateMove(unit, walked, token);
  ui.busy = false;
  if (token !== battleToken) return;
  addLog(state, `${unit.name} moves to ${terrainAt(state, unit.x, unit.y)}.`, 'info');
  await afterPlayerAction(token);
}

async function playerAttack(target) {
  const state = ui.battle;
  const unit = currentUnit(state);
  const token = battleToken;
  ui.busy = true;
  ui.lockedTarget = null;
  ui.undoSnapshot = null;
  resolveAttack(state, unit, target);
  unit.actionUsed = true;
  consumeEvents();
  refreshDerived();
  await sleep(720);
  ui.busy = false;
  if (token === battleToken) await afterPlayerAction(token);
}

async function playerAbility(ability, x, y) {
  const state = ui.battle;
  const unit = currentUnit(state);
  const token = battleToken;
  ui.busy = true;
  ui.abilityMode = null;
  ui.lockedTarget = null;
  ui.undoSnapshot = null;
  performAbility(state, unit, ability, x, y);
  consumeEvents();
  refreshDerived();
  await sleep(680);
  ui.busy = false;
  if (token === battleToken) await afterPlayerAction(token);
}

function activateAbilityButton(index) {
  const unit = currentUnit(ui.battle);
  if (!unit || unit.side !== 'player' || ui.busy) return;
  const ability = unit.abilities[index];
  if (!ability || ability.readyIn > 0 || unit.actionUsed) return;
  playSound('select');
  if (ability.target === 'self') {
    playerAbility(ability, unit.x, unit.y);
  } else {
    ui.abilityMode = ui.abilityMode === ability ? null : ability;
    ui.lockedTarget = null;
    refreshDerived();
  }
}

function handleButton(id) {
  const state = ui.battle;
  if (id === 'begin') { playSound('select'); ui.screen = 'maps'; }
  else if (id === 'back' || id === 'title') { ui.screen = 'title'; ui.boons = []; }
  else if (id === 'maps') { ui.screen = 'maps'; }
  else if (id.startsWith('map')) startBattle(Number(id.slice(3)));
  else if (id === 'mute') {
    ui.muted = !ui.muted;
    setMuted(ui.muted);
  } else if (id === 'help') ui.showHelp = true;
  else if (id === 'closehelp') ui.showHelp = false;
  else if (id === 'endturn') {
    const unit = currentUnit(state);
    if (unit && unit.side === 'player' && !ui.busy) {
      addLog(state, `${unit.name} ends the turn.`, 'info');
      endCurrentTurn(battleToken);
    }
  } else if (id === 'undo') {
    const unit = currentUnit(state);
    if (unit && ui.undoSnapshot && ui.undoSnapshot.uid === unit.uid && !unit.actionUsed) {
      unit.x = ui.undoSnapshot.x;
      unit.y = ui.undoSnapshot.y;
      unit.moveLeft = ui.undoSnapshot.moveLeft;
      ui.undoSnapshot = null;
      playSound('select');
      refreshDerived();
    }
  } else if (id === 'confirm') {
    if (ui.lockedTarget) playerAttack(ui.lockedTarget);
  } else if (id === 'cancel') {
    ui.lockedTarget = null;
    refreshDerived();
  } else if (id.startsWith('ability')) activateAbilityButton(Number(id.slice(7)));
  else if (id.startsWith('boon')) {
    const boon = (ui.offeredBoons ?? [])[Number(id.slice(4))];
    if (boon) {
      ui.chosenBoon = boon.id;
      playSound('heal');
    }
  } else if (id === 'next') {
    if (ui.chosenBoon && !ui.boons.includes(ui.chosenBoon)) ui.boons.push(ui.chosenBoon);
    startBattle(Math.min(MAPS.length - 1, state.mapIndex + 1));
  } else if (id === 'retry') {
    startBattle(state.mapIndex);
  }
}

function handleBoardClick(tile) {
  const state = ui.battle;
  if (!state || ui.screen !== 'battle' || ui.busy || state.outcome) return;
  const current = currentUnit(state);
  if (!current || current.side !== 'player') return;
  ui.cursorTile = { ...tile };
  const clicked = unitAt(state, tile.x, tile.y);

  if (ui.abilityMode) {
    const error = abilityTargetError(state, current, ui.abilityMode, tile.x, tile.y);
    if (!error) playerAbility(ui.abilityMode, tile.x, tile.y);
    else showToast(error, 1.6);
    refreshDerived();
    return;
  }
  if (clicked && clicked.side === 'enemy' && !current.actionUsed
    && canAttack(state, current, clicked)) {
    if (ui.lockedTarget === clicked) {
      playerAttack(clicked);
    } else {
      ui.lockedTarget = clicked;
      playSound('select');
      refreshDerived();
    }
    return;
  }
  if (clicked && clicked !== current) {
    ui.inspected = clicked;
    ui.lockedTarget = null;
    refreshDerived();
    return;
  }
  const node = ui.moveRange?.get(tileKey(tile.x, tile.y));
  if (node && node.cost > 0) {
    playerMove(pathToTile(ui.moveRange, tile.x, tile.y));
    return;
  }
  refreshDerived();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW_W / rect.width),
    y: (event.clientY - rect.top) * (VIEW_H / rect.height),
  };
}

function tileAtPoint(point) {
  const x = Math.floor((point.x - BOARD_X) / TILE);
  const y = Math.floor((point.y - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}

canvas.addEventListener('mousemove', (event) => {
  ui.mouse = canvasPoint(event);
  const tile = tileAtPoint(ui.mouse);
  const changed = JSON.stringify(tile) !== JSON.stringify(ui.hoverTile);
  ui.hoverTile = tile;
  if (tile) ui.cursorTile = tile;
  if (changed && ui.screen === 'battle') refreshDerived();
});

canvas.addEventListener('click', (event) => {
  const point = canvasPoint(event);
  ui.mouse = point;
  for (let i = ui.buttons.length - 1; i >= 0; i--) {
    const b = ui.buttons[i];
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  const tile = tileAtPoint(point);
  if (tile) handleBoardClick(tile);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { handleButton('mute'); return; }
  if (ui.screen !== 'battle' || !ui.battle) {
    if (key === 'enter' && ui.screen === 'title') handleButton('begin');
    return;
  }
  const moves = {
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  };
  if (moves[key]) {
    event.preventDefault();
    const base = ui.cursorTile ?? { x: 0, y: 0 };
    ui.cursorTile = {
      x: Math.max(0, Math.min(BOARD_W - 1, base.x + moves[key][0])),
      y: Math.max(0, Math.min(BOARD_H - 1, base.y + moves[key][1])),
    };
    ui.hoverTile = ui.cursorTile;
    refreshDerived();
  } else if (key === 'enter') {
    if (ui.lockedTarget) playerAttack(ui.lockedTarget);
    else if (ui.cursorTile) handleBoardClick(ui.cursorTile);
  } else if (key === ' ') {
    event.preventDefault();
    handleButton('endturn');
  } else if (key === 'escape') {
    ui.abilityMode = null;
    ui.lockedTarget = null;
    ui.showHelp = false;
    refreshDerived();
  } else if (key === '1' || key === '2') {
    activateAbilityButton(Number(key) - 1);
  } else if (key === 'u') {
    handleButton('undo');
  } else if (key === 'tab') {
    event.preventDefault();
    const alive = livingUnits(ui.battle);
    const index = alive.indexOf(ui.inspected);
    ui.inspected = alive[(index + 1) % alive.length];
    if (ui.inspected) ui.cursorTile = { x: ui.inspected.x, y: ui.inspected.y };
    refreshDerived();
  }
});

/** Frame loop: prune finished effects, draw, repeat. */
function frame() {
  const time = nowSeconds();
  ui.floaters = ui.floaters.filter((f) => time - f.startedAt < f.duration);
  ui.projectiles = ui.projectiles.filter((p) => time - p.startedAt < p.duration + 0.05);
  ui.blasts = ui.blasts.filter((b) => time - b.startedAt < b.duration);
  for (const [uid, value] of ui.flashUnits) {
    if (value <= 0.04) ui.flashUnits.delete(uid);
    else ui.flashUnits.set(uid, value * 0.86);
  }
  try {
    drawFrame(ctx, ui, time);
  } catch (error) {
    // A drawing fault must never freeze the game: log it and keep looping.
    console.error('drawFrame failed', error);
  }
  ui.frameCount = (ui.frameCount ?? 0) + 1;
  requestAnimationFrame(frame);
}

// ---- Deterministic screenshot scenes (?shot=cover|ability|enemy|victory) ----
// Each scene drives the game's own state into a representative moment.

function place(state, name, x, y, hp) {
  const unit = state.units.find((u) => u.name === name);
  unit.x = x;
  unit.y = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function setActingUnit(state, name, actedNames = []) {
  const unit = state.units.find((u) => u.name === name);
  state.order = [unit, ...state.order.filter((u) => u !== unit)];
  state.turnIndex = 0;
  for (const u of state.units) u.acted = actedNames.includes(u.name);
  unit.acted = false;
  unit.moveLeft = unit.movePoints;
  unit.actionUsed = false;
  return unit;
}

function setupShotScene(name) {
  battleToken++;
  ui.screen = 'battle';
  ui.busy = false;
  ui.turnBanner = null;
  ui.toast = null;
  if (name === 'cover') {
    ui.battle = createBattle(0, 20261213, []);
    const state = ui.battle;
    state.round = 3;
    place(state, 'Bram', 6, 4, 26);
    const mira = place(state, 'Mira', 4, 2, 17); // on the cinder hill
    place(state, 'Sable', 3, 5, 20);
    place(state, 'Odric', 4, 5, 22);
    place(state, 'Wren', 6, 3, 19);
    place(state, 'Ghor', 8, 4, 18);
    place(state, 'Vesk', 7, 3, 20);
    place(state, 'Tamm', 7, 6, 15);
    const ilya = place(state, 'Ilya', 8, 2, 19); // in the ashwood forest
    place(state, 'Petr', 10, 6, 19);
    place(state, 'Morvain', 9, 4, 17);
    place(state, 'Old Sef', 10, 4, 19);
    setActingUnit(state, 'Mira', ['Wren', 'Vesk']);
    state.log = [];
    addLog(state, 'Wren backstabs Tamm for 12 — CRITICAL!', 'crit');
    addLog(state, 'Vesk hits Bram for 4. Bram counterattacks for 3.', 'counter');
    addLog(state, 'Mira takes the hill. Ilya hides in the ashwood...', 'info');
    ui.lockedTarget = ilya;
    ui.inspected = mira;
    ui.cursorTile = { x: ilya.x, y: ilya.y };
    ui.hoverTile = ui.cursorTile;
  } else if (name === 'ability') {
    ui.battle = createBattle(0, 20261213, []);
    const state = ui.battle;
    state.round = 2;
    place(state, 'Bram', 5, 4, 30);
    place(state, 'Mira', 3, 2, 22);
    const sable = place(state, 'Sable', 4, 4, 20);
    place(state, 'Odric', 3, 5, 24);
    place(state, 'Wren', 6, 6, 23);
    place(state, 'Ghor', 7, 4, 24);
    place(state, 'Vesk', 7, 3, 20);
    place(state, 'Morvain', 8, 4, 17);
    place(state, 'Tamm', 7, 5, 20);
    place(state, 'Ilya', 9, 2, 19);
    place(state, 'Petr', 10, 6, 19);
    place(state, 'Old Sef', 10, 4, 19);
    setActingUnit(state, 'Sable', ['Wren']);
    state.log = [];
    addLog(state, 'The raiders bunch up at the ford — a gift for a pyromancer.', 'info');
    addLog(state, 'Bram raises the Shieldwall!', 'buff');
    state.units.find((u) => u.name === 'Bram').statuses.guard = 2;
    state.units.find((u) => u.name === 'Bram').statuses.taunt = 2;
    ui.abilityMode = sable.abilities[0]; // Fireball
    ui.inspected = sable;
    ui.cursorTile = { x: 7, y: 4 };
    ui.hoverTile = ui.cursorTile;
  } else if (name === 'enemy') {
    ui.battle = createBattle(0, 20261213, []);
    const state = ui.battle;
    state.round = 4;
    place(state, 'Bram', 6, 4, 19);
    const mira = place(state, 'Mira', 1, 1, 14); // in the forest
    place(state, 'Sable', 4, 5, 16);
    place(state, 'Odric', 5, 5, 24);
    place(state, 'Wren', 7, 5, 11);
    place(state, 'Ghor', 8, 4, 12);
    place(state, 'Vesk', 7, 3, 9);
    place(state, 'Tamm', 8, 6, 20);
    const ilya = place(state, 'Ilya', 4, 1, 19);
    place(state, 'Petr', 9, 6, 19);
    place(state, 'Morvain', 9, 4, 17);
    place(state, 'Old Sef', 10, 4, 13);
    setActingUnit(state, 'Ilya', ['Wren', 'Mira', 'Vesk', 'Sable']);
    state.log = [];
    addLog(state, 'Sable burns Morvain for 3 damage.', 'crit');
    addLog(state, 'Ilya shoots at Mira: Missed Mira — forest cover.', 'miss');
    addLog(state, 'Ghor slams Bram for 6. Bram holds the ford!', 'bad');
    ui.busy = true;
    ui.inspected = ilya;
    ui.cursorTile = { x: ilya.x, y: ilya.y };
    showToast('Missed Mira — forest cover', 30);
    const t = nowSeconds();
    ui.floaters = [
      { x: mira.x, y: mira.y, label: 'MISS', colour: '#8fb8d8', kind: 'text', startedAt: t - 0.25, duration: 30 },
      { x: 6, y: 4, label: '-6', colour: '#ffffff', kind: 'hit', startedAt: t - 0.45, duration: 30 },
      { x: 9, y: 4, label: '-3', colour: '#ffb347', kind: 'crit', startedAt: t - 0.65, duration: 30 },
    ];
  } else if (name === 'victory') {
    ui.battle = createBattle(0, 20261213, []);
    const state = ui.battle;
    state.round = 6;
    place(state, 'Bram', 7, 4, 21);
    place(state, 'Mira', 6, 2, 17);
    place(state, 'Sable', 6, 5, 20);
    place(state, 'Odric', 7, 5, 24);
    place(state, 'Wren', 8, 3, 13);
    for (const foe of livingUnits(state, 'enemy')) {
      foe.hp = 0;
      foe.alive = false;
    }
    state.stats = { shots: 19, hits: 15, damageDealt: 148, damageTaken: 47, kills: 7 };
    state.outcome = 'victory';
    state.log = [];
    addLog(state, 'Victory! The enemy force is routed.', 'banner');
    ui.offeredBoons = BOONS.slice(0, 3);
    ui.chosenBoon = 'boots';
    ui.screen = 'outcome';
    ui.inspected = state.units[0];
  }
  refreshDerived();
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) setupShotScene(shot);
else if (params.get('screen') === 'maps') ui.screen = 'maps';
requestAnimationFrame(frame);

// Exposed for the headless playthrough test: read-only handles on the game.
window.__emberbanner = { ui, startBattle, handleButton, handleBoardClick };
