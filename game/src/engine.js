// engine.js — the rules of Emberbanner Tactics. Movement ranges, line of
// sight, the damage preview the player reads before committing, how a shot
// resolves (and why it missed), abilities, status effects and turn flow.
// No drawing, no DOM: the same code runs in the browser and in Node tests.

import { BOARD_W, BOARD_H } from './maps.js';
import { terrainDef, isWalkable, blocksSight, coverLabel } from './terrain.js';
import {
  currentUnit, beginRound, addLog, pushEvent, unitAt, terrainAt,
  inSmoke, livingUnits, distanceBetween, nextRandom, rollBetween,
} from './state.js';

export const tileKey = (x, y) => `${x},${y}`;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Effective move points right now (Soaked and Pinned slow a unit down). */
export function effectiveMove(unit) {
  let move = unit.movePoints;
  if (unit.statuses.soaked) move -= 2;
  if (unit.statuses.pinned) move -= 2;
  if (unit.classId === 'ashlord' && unit.hp <= unit.maxHp / 2) move += 1;
  return Math.max(1, move);
}

/**
 * Dijkstra over terrain costs from the unit's tile.
 * Returns a Map of "x,y" -> {x, y, cost, parent} for every reachable tile.
 */
export function computeMoveRange(state, unit) {
  const budget = unit.moveLeft;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, parent: null };
  best.set(tileKey(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const node = frontier.shift();
    for (const [dx, dy] of DIRS) {
      const x = node.x + dx;
      const y = node.y + dy;
      if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) continue;
      const terrain = terrainAt(state, x, y);
      if (!isWalkable(terrain)) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant !== unit) continue;
      const cost = node.cost + terrainDef(terrain).moveCost;
      if (cost > budget) continue;
      const key = tileKey(x, y);
      if (!best.has(key) || cost < best.get(key).cost) {
        const entry = { x, y, cost, parent: node };
        best.set(key, entry);
        frontier.push(entry);
      }
    }
  }
  return best;
}

/** The step-by-step path to a tile inside a computed move range. */
export function pathToTile(moveRange, x, y) {
  let node = moveRange.get(tileKey(x, y));
  if (!node) return null;
  const path = [];
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.parent;
  }
  return path;
}

/** Bresenham line of sight: walls and ruins block, endpoints never do. */
export function hasLineOfSight(state, from, to) {
  let x = from.x;
  let y = from.y;
  const dx = Math.abs(to.x - x);
  const dy = Math.abs(to.y - y);
  const stepX = x < to.x ? 1 : -1;
  const stepY = y < to.y ? 1 : -1;
  let error = dx - dy;
  let guard = 0;
  while (!(x === to.x && y === to.y) && guard++ < 64) {
    const doubled = 2 * error;
    if (doubled > -dy) { error -= dy; x += stepX; }
    if (doubled < dx) { error += dx; y += stepY; }
    if (x === to.x && y === to.y) break;
    if (blocksSight(terrainAt(state, x, y))) return false;
  }
  return true;
}

/** Weapon reach, including the hill bonus for ranged attackers. */
export function weaponRange(state, unit) {
  const ranged = unit.maxRange > 1;
  const onHill = terrainAt(state, unit.x, unit.y) === 'hill';
  return {
    min: unit.minRange,
    max: unit.maxRange + (ranged && onHill ? 1 : 0),
  };
}

/** Can this unit attack that target from where it stands? */
export function canAttack(state, attacker, target) {
  if (!attacker.alive || !target.alive || attacker.side === target.side) return false;
  const dist = distanceBetween(attacker, target);
  const range = weaponRange(state, attacker);
  if (dist < range.min || dist > range.max) return false;
  if (dist > 1 && !hasLineOfSight(state, attacker, target)) return false;
  return true;
}

/** Is an ally standing on the far side of the target? That is a flank. */
export function isFlanking(state, attacker, target) {
  const dx = Math.sign(target.x - attacker.x);
  const dy = Math.sign(target.y - attacker.y);
  if (Math.abs(target.x - attacker.x) + Math.abs(target.y - attacker.y) !== 1) {
    // Ranged flank: any ally adjacent to the target on the opposite half.
    return livingUnits(state, attacker.side).some((ally) =>
      ally !== attacker
      && distanceBetween(ally, target) === 1
      && Math.sign(ally.x - target.x) === -Math.sign(attacker.x - target.x));
  }
  const beyond = unitAt(state, target.x + dx, target.y + dy);
  return Boolean(beyond && beyond.side === attacker.side && beyond !== attacker);
}

/** Rogue backstab: striking a foe who faces away, or from its flank. */
export function isBackstab(state, attacker, target) {
  if (attacker.classId !== 'rogue') return false;
  if (distanceBetween(attacker, target) !== 1) return false;
  const behindX = target.x - target.facing;
  return attacker.x === behindX || isFlanking(state, attacker, target);
}

/**
 * The full forecast shown before a shot: hit chance with every modifier
 * named, damage range, crit chance, kill marker and counterattack warning.
 */
export function previewAttack(state, attacker, target) {
  const notes = [];
  let hit = attacker.hit;
  let damageBonus = 0;

  const targetTerrain = terrainAt(state, target.x, target.y);
  const cover = terrainDef(targetTerrain).cover;
  if (cover > 0) {
    hit -= cover;
    notes.push(coverLabel(targetTerrain));
  }
  if (inSmoke(state, target.x, target.y)) {
    hit -= 30;
    notes.push('Smoke -30 hit');
  }
  const attackerTerrain = terrainAt(state, attacker.x, attacker.y);
  if (attacker.maxRange > 1 && attackerTerrain === 'hill') {
    hit += 10;
    damageBonus += 2;
    notes.push('High ground +10 hit, +2 dmg');
  }
  if (isFlanking(state, attacker, target)) {
    hit += 15;
    damageBonus += 2;
    notes.push('Flanking +15 hit, +2 dmg');
  }
  if (isBackstab(state, attacker, target)) {
    hit += 20;
    damageBonus += 5;
    notes.push('BACKSTAB +20 hit, +5 dmg');
  }
  if (attacker.statuses.bless) {
    hit += 15;
    damageBonus += 3;
    notes.push('Blessed +15 hit, +3 dmg');
  }
  if (target.statuses.guard) notes.push('Shieldwall +3 defence');
  if (attacker.classId === 'ashlord' && attacker.hp <= attacker.maxHp / 2) {
    damageBonus += 3;
    notes.push('ENRAGED +3 dmg');
  }

  const defence = target.defence + terrainDef(targetTerrain).defence
    + (target.statuses.guard ? 3 : 0);
  const base = Math.max(1, attacker.damage + damageBonus - defence);
  const damageLow = Math.max(1, base - 2);
  const damageHigh = base + 2;
  const critDamage = Math.round(base * 1.6);
  const hitChance = Math.max(5, Math.min(95, hit));

  let counter = null;
  if (canAttack(state, target, attacker)) {
    const counterBase = Math.max(1, Math.round(target.damage / 2) - attacker.defence);
    counter = { damage: counterBase, hitChance: Math.max(5, Math.min(95, target.hit - 10)) };
  }

  return {
    attacker, target, hitChance, damageLow, damageHigh, critDamage,
    critChance: attacker.crit, notes, counter,
    lethal: damageLow >= target.hp,
    expected: (hitChance / 100) * base,
  };
}

/** Plain words for why a shot missed — the toast the player reads. */
export function explainMiss(state, attacker, target, preview) {
  if (inSmoke(state, target.x, target.y)) return `Missed ${target.name} — smoke swallowed the shot`;
  const terrain = terrainAt(state, target.x, target.y);
  if (terrain === 'forest') return `Missed ${target.name} — forest cover`;
  if (terrain === 'ruins') return `Missed ${target.name} — ruins cover`;
  if (preview.hitChance <= 45) return `Missed ${target.name} — a desperate shot (${preview.hitChance}%)`;
  return `Missed ${target.name} — ${target.name} dodged (${preview.hitChance}% to hit)`;
}

/** Apply damage, handle death, queue the floating number. Returns damage dealt. */
export function dealDamage(state, source, target, amount, kind = 'hit') {
  const dealt = Math.max(0, Math.min(amount, target.hp));
  target.hp -= amount;
  pushEvent(state, { type: 'damage', x: target.x, y: target.y, amount, kind, uid: target.uid });
  if (source && source.side === 'player') state.stats.damageDealt += dealt;
  if (target.side === 'player') state.stats.damageTaken += dealt;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    if (source) source.kills++;
    if (source && source.side === 'player') state.stats.kills++;
    addLog(state, `${target.name} the ${target.title} falls!`, target.side === 'player' ? 'bad' : 'good');
    pushEvent(state, { type: 'death', x: target.x, y: target.y, uid: target.uid, side: target.side });
  }
  checkBattleEnd(state);
  return dealt;
}

/** Heal a unit, capped at its maximum, with a green floater. */
export function healUnit(state, source, target, amount) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  pushEvent(state, { type: 'heal', x: target.x, y: target.y, amount: healed, uid: target.uid });
  addLog(state, `${source.name} mends ${target.name} for ${healed} HP.`, 'heal');
  return healed;
}

/**
 * Resolve one weapon attack end to end: roll, damage or explained miss,
 * counterattack if the defender survives and can reach back.
 */
export function resolveAttack(state, attacker, target, options = {}) {
  const preview = previewAttack(state, attacker, target);
  attacker.facing = target.x >= attacker.x ? 1 : -1;
  if (attacker.side === 'player') state.stats.shots++;
  pushEvent(state, {
    type: 'attack', fromX: attacker.x, fromY: attacker.y,
    toX: target.x, toY: target.y, uid: attacker.uid, ranged: distanceBetween(attacker, target) > 1,
    weapon: attacker.classId,
  });

  const roll = nextRandom(state) * 100;
  let hit = roll < preview.hitChance;
  if (options.forceHit) hit = true;
  if (options.forceMiss) hit = false;

  if (!hit) {
    const reason = explainMiss(state, attacker, target, preview);
    addLog(state, `${attacker.name} attacks ${target.name}: ${reason}.`, 'miss');
    pushEvent(state, { type: 'miss', x: target.x, y: target.y, text: reason, uid: target.uid });
    return { hit: false, preview, reason };
  }

  if (attacker.side === 'player') state.stats.hits++;
  const crit = nextRandom(state) * 100 < preview.critChance;
  const damage = crit
    ? preview.critDamage
    : rollBetween(state, preview.damageLow, preview.damageHigh);
  addLog(state,
    `${attacker.name} hits ${target.name} for ${damage}${crit ? ' — CRITICAL!' : ''} (${preview.hitChance}% to hit).`,
    crit ? 'crit' : 'hit');
  dealDamage(state, attacker, target, damage, crit ? 'crit' : 'hit');

  if (!options.noCounter && target.alive && preview.counter && !state.outcome) {
    const counterRoll = nextRandom(state) * 100;
    pushEvent(state, {
      type: 'attack', fromX: target.x, fromY: target.y,
      toX: attacker.x, toY: attacker.y, uid: target.uid,
      ranged: distanceBetween(attacker, target) > 1, weapon: target.classId,
    });
    if (counterRoll < preview.counter.hitChance) {
      addLog(state, `${target.name} counterattacks ${attacker.name} for ${preview.counter.damage}.`, 'counter');
      dealDamage(state, target, attacker, preview.counter.damage, 'counter');
    } else {
      addLog(state, `${target.name}'s counterattack misses ${attacker.name}.`, 'miss');
      pushEvent(state, { type: 'miss', x: attacker.x, y: attacker.y, text: 'Counter missed', uid: attacker.uid });
    }
  }
  return { hit: true, crit, damage, preview };
}

/** Shove a unit one tile away from a source; walls and water have opinions. */
export function pushUnit(state, source, target) {
  const dx = Math.sign(target.x - source.x);
  const dy = Math.sign(target.y - source.y);
  const nx = target.x + (dx !== 0 ? dx : 0);
  const ny = target.y + (dx !== 0 ? 0 : dy);
  const into = terrainAt(state, nx, ny);
  if (!isWalkable(into) || unitAt(state, nx, ny)) {
    addLog(state, `${target.name} is slammed against stone (+3 damage).`, 'hit');
    dealDamage(state, source, target, 3, 'hit');
    return false;
  }
  target.x = nx;
  target.y = ny;
  pushEvent(state, { type: 'shove', uid: target.uid, x: nx, y: ny });
  if (into === 'river') {
    target.statuses.soaked = 2;
    addLog(state, `${target.name} is shoved into the river — Soaked! (+4 damage)`, 'crit');
    dealDamage(state, source, target, 4, 'crit');
  } else {
    addLog(state, `${target.name} is pushed back.`, 'info');
  }
  return true;
}

/** Every tile an area ability would touch, clipped to the board. */
export function blastTiles(cx, cy, radius) {
  const tiles = [];
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H) tiles.push({ x, y });
    }
  }
  return tiles;
}

/** Can this ability be aimed at that tile right now? Returns a reason if not. */
export function abilityTargetError(state, unit, ability, x, y) {
  if (ability.readyIn > 0) return `${ability.name} recharges in ${ability.readyIn} round(s)`;
  if (unit.actionUsed) return 'Already acted this turn';
  const dist = Math.abs(x - unit.x) + Math.abs(y - unit.y);
  const target = unitAt(state, x, y);
  switch (ability.target) {
    case 'self':
      return null;
    case 'enemy':
      if (!target || target.side === unit.side) return 'Choose an enemy';
      if (dist > (ability.range ?? 1) || dist < (ability.minRange ?? 0)) return 'Out of range';
      if (dist > 1 && !hasLineOfSight(state, unit, target)) return 'No line of sight';
      return null;
    case 'ally':
      if (!target || target.side !== unit.side) return 'Choose an ally';
      if (dist > (ability.range ?? 3)) return 'Out of range';
      return null;
    case 'tile': {
      if (dist > (ability.range ?? 3) || dist < (ability.minRange ?? 0)) return 'Out of range';
      if (ability.id === 'shadowstep' && (target || !isWalkable(terrainAt(state, x, y)))) {
        return 'That tile is not free';
      }
      if (dist > 1 && !hasLineOfSight(state, unit, { x, y })) return 'No line of sight';
      return null;
    }
    default:
      return 'Unknown ability';
  }
}

/**
 * Fire an ability at a tile. Caller has already checked abilityTargetError.
 * Sets cooldown and consumes the unit's action.
 */
export function performAbility(state, unit, ability, x, y) {
  ability.readyIn = ability.cooldown;
  unit.actionUsed = true;
  const target = unitAt(state, x, y);
  const foesInBlast = () => blastTiles(x, y, ability.radius ?? 0)
    .map((t) => unitAt(state, t.x, t.y))
    .filter((u) => u && u.side !== unit.side);

  switch (ability.id) {
    case 'shieldwall':
      unit.statuses.guard = 2;
      unit.statuses.taunt = 2;
      addLog(state, `${unit.name} raises the Shieldwall — enemies must face the knight first!`, 'buff');
      pushEvent(state, { type: 'buff', x: unit.x, y: unit.y, text: 'SHIELDWALL', uid: unit.uid });
      break;
    case 'overwatch':
      unit.statuses.overwatch = 1;
      addLog(state, `${unit.name} takes Overwatch, bow drawn.`, 'buff');
      pushEvent(state, { type: 'buff', x: unit.x, y: unit.y, text: 'OVERWATCH', uid: unit.uid });
      break;
    case 'push':
      addLog(state, `${unit.name} shield-pushes ${target.name} for 3.`, 'hit');
      dealDamage(state, unit, target, 3, 'hit');
      if (target.alive) pushUnit(state, unit, target);
      break;
    case 'slam':
      addLog(state, `${unit.name} slams ${target.name} for 6.`, 'hit');
      pushEvent(state, { type: 'attack', fromX: unit.x, fromY: unit.y, toX: target.x, toY: target.y, uid: unit.uid, ranged: false, weapon: unit.classId });
      dealDamage(state, unit, target, 6, 'hit');
      if (target.alive) pushUnit(state, unit, target);
      break;
    case 'volley': {
      pushEvent(state, { type: 'blast', x, y, radius: 1, kind: 'arrows' });
      const caught = foesInBlast();
      addLog(state, `${unit.name}'s volley rains down on ${caught.length} foe(s) for 5 each.`, 'hit');
      for (const foe of caught) dealDamage(state, unit, foe, 5, 'hit');
      break;
    }
    case 'fireball': {
      pushEvent(state, { type: 'blast', x, y, radius: 1, kind: 'fire' });
      const caught = foesInBlast();
      addLog(state, `${unit.name}'s fireball bursts over ${caught.length} foe(s) — 7 damage and Burning!`, 'crit');
      for (const foe of caught) {
        foe.statuses.burn = 2;
        dealDamage(state, unit, foe, 7, 'crit');
      }
      break;
    }
    case 'hexblast': {
      pushEvent(state, { type: 'blast', x, y, radius: 1, kind: 'hex' });
      const caught = foesInBlast();
      addLog(state, `${unit.name}'s hexblast scourges ${caught.length} banner-bearer(s) for 6.`, 'bad');
      for (const foe of caught) dealDamage(state, unit, foe, 6, 'hit');
      break;
    }
    case 'cinder':
      target.statuses.burn = 2;
      addLog(state, `${unit.name} marks ${target.name} with cinders — Burning!`, 'buff');
      pushEvent(state, { type: 'buff', x: target.x, y: target.y, text: 'BURNING', uid: target.uid });
      break;
    case 'heal':
      healUnit(state, unit, target, 12);
      break;
    case 'mend':
      healUnit(state, unit, target, 10);
      break;
    case 'bless':
      target.statuses.bless = 2;
      addLog(state, `${unit.name} blesses ${target.name}: +15 hit, +3 damage.`, 'buff');
      pushEvent(state, { type: 'buff', x: target.x, y: target.y, text: 'BLESSED', uid: target.uid });
      break;
    case 'smoke':
      for (const tile of blastTiles(x, y, 1)) state.smoke.set(tileKey(tile.x, tile.y), 2);
      addLog(state, `${unit.name} vanishes into a smoke bomb — shots into it suffer -30 hit.`, 'buff');
      pushEvent(state, { type: 'blast', x, y, radius: 1, kind: 'smoke' });
      break;
    case 'shadowstep':
      unit.x = x;
      unit.y = y;
      addLog(state, `${unit.name} shadowsteps behind enemy lines.`, 'buff');
      pushEvent(state, { type: 'shove', uid: unit.uid, x, y });
      break;
    case 'pin':
      addLog(state, `${unit.name}'s pinning bolt strikes ${target.name} for 5 — Pinned!`, 'hit');
      pushEvent(state, { type: 'attack', fromX: unit.x, fromY: unit.y, toX: target.x, toY: target.y, uid: unit.uid, ranged: true, weapon: unit.classId });
      target.statuses.pinned = 1;
      dealDamage(state, unit, target, 5, 'hit');
      break;
    case 'cleave': {
      const adjacent = livingUnits(state, unit.side === 'player' ? 'enemy' : 'player')
        .filter((u) => distanceBetween(unit, u) === 1);
      addLog(state, `The Ashlord cleaves through ${adjacent.length} banner-bearer(s) for 7!`, 'bad');
      pushEvent(state, { type: 'blast', x: unit.x, y: unit.y, radius: 1, kind: 'hex' });
      for (const foe of adjacent) dealDamage(state, unit, foe, 7, 'crit');
      break;
    }
    default:
      addLog(state, `${unit.name} uses ${ability.name}.`, 'info');
  }
  checkBattleEnd(state);
}

/**
 * Move a unit along a path, spending movement. Enemy overwatch may interrupt.
 * Returns the path actually walked.
 */
export function performMove(state, unit, path) {
  if (!path || path.length < 2) return path ?? [];
  const walked = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const step = path[i];
    const cost = terrainDef(terrainAt(state, step.x, step.y)).moveCost;
    if (cost > unit.moveLeft) break;
    unit.moveLeft -= cost;
    unit.facing = step.x >= unit.x ? 1 : step.x < unit.x ? -1 : unit.facing;
    unit.x = step.x;
    unit.y = step.y;
    walked.push(step);
    // Overwatch: a waiting archer shoots the first foe who crosses her range.
    for (const watcher of livingUnits(state)) {
      if (watcher.side !== unit.side && watcher.statuses.overwatch && canAttack(state, watcher, unit)) {
        delete watcher.statuses.overwatch;
        addLog(state, `${watcher.name}'s overwatch shot catches ${unit.name} moving!`, 'counter');
        resolveAttack(state, watcher, unit, { noCounter: true });
        break;
      }
    }
    if (!unit.alive || state.outcome) break;
  }
  if (terrainAt(state, unit.x, unit.y) === 'river' && unit.alive) {
    unit.statuses.soaked = Math.max(unit.statuses.soaked ?? 0, 1);
  }
  return walked;
}

/** Start-of-activation upkeep: burning ticks, fresh move and action. */
export function beginActivation(state, unit) {
  unit.moveLeft = effectiveMove(unit);
  unit.actionUsed = false;
  if (unit.statuses.burn && unit.alive) {
    addLog(state, `${unit.name} burns for 3 damage.`, 'crit');
    dealDamage(state, null, unit, 3, 'crit');
  }
  delete unit.statuses.overwatch; // an unspent overwatch expires on your next turn
  for (const key of Object.keys(unit.statuses)) {
    unit.statuses[key] -= 1;
    if (unit.statuses[key] <= 0) delete unit.statuses[key];
  }
}

/**
 * End the current unit's activation and advance the initiative ribbon.
 * Returns the next unit to act, or null when the battle is over.
 */
export function finishActivation(state) {
  const unit = currentUnit(state);
  if (unit) unit.acted = true;
  if (state.outcome) return null;
  state.turnIndex++;
  let next = currentUnit(state);
  if (!next) {
    state.round++;
    beginRound(state);
    addLog(state, `— Round ${state.round} —`, 'banner');
    next = currentUnit(state);
  }
  if (next) beginActivation(state, next);
  return next;
}

/** Rout or ruin: the map ends the moment one side has nobody standing. */
export function checkBattleEnd(state) {
  if (state.outcome) return state.outcome;
  if (livingUnits(state, 'enemy').length === 0) {
    state.outcome = 'victory';
    addLog(state, 'Victory! The enemy force is routed.', 'banner');
  } else if (livingUnits(state, 'player').length === 0) {
    state.outcome = 'defeat';
    addLog(state, 'The banner falls...', 'banner');
  }
  return state.outcome;
}

/** Star rating for the victory screen: speed and survivors both count. */
export function victoryStars(state) {
  const survivors = livingUnits(state, 'player').length;
  let stars = 1;
  if (survivors >= 4) stars++;
  if (survivors === 5 && state.round <= 9) stars++;
  return stars;
}
