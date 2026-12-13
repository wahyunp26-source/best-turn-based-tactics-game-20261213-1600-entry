// ai.js — how the ash-raiders (and the test bot that plays your squad)
// choose a turn. Every legal destination is scored: expected damage dealt,
// kills, cover taken, distance closed, and a healthy fear of standing in a
// clump where a fireball or hexblast can punish the whole group.

import { terrainDef } from './terrain.js';
import { unitAt, terrainAt, inSmoke, livingUnits, distanceBetween } from './state.js';
import {
  computeMoveRange, pathToTile, canAttack, previewAttack, blastTiles,
  abilityTargetError, tileKey,
} from './engine.js';

/** How attractive a target is: finish the wounded, fear the dangerous. */
function targetValue(state, attacker, target, preview) {
  let value = preview.expected * 10;
  if (preview.lethal) value += 90;
  value += (1 - target.hp / target.maxHp) * 26; // focus the weakest
  value += target.damage * 0.8; // silence big hitters
  if (target.classId === 'cleric' || target.classId === 'shaman') value += 16;
  if (target.statuses.taunt) value += 60; // the knight demands attention
  value -= preview.counter ? preview.counter.damage * 3.2 : 0;
  return value;
}

/** Score standing on a tile: cover, high ground, smoke, clumping risk. */
function tileSafetyScore(state, unit, x, y) {
  const terrain = terrainAt(state, x, y);
  let score = terrainDef(terrain).cover * 0.35 + terrainDef(terrain).defence * 4;
  if (terrain === 'hill' && unit.maxRange > 1) score += 14;
  if (terrain === 'river') score -= 22;
  if (inSmoke(state, x, y)) score += 12;
  // Do not bunch up where an enemy area attack can catch everyone.
  const neighbours = livingUnits(state, unit.side)
    .filter((ally) => ally !== unit && Math.abs(ally.x - x) <= 1 && Math.abs(ally.y - y) <= 1).length;
  const enemyHasBlast = livingUnits(state, unit.side === 'player' ? 'enemy' : 'player')
    .some((foe) => foe.abilities.some((a) => a.radius === 1 && a.readyIn === 0));
  if (enemyHasBlast) score -= neighbours * 9;
  return score;
}

/** Best area-ability aim point: the tile catching the most enemy value. */
function bestBlastAim(state, unit, ability) {
  const foes = livingUnits(state, unit.side === 'player' ? 'enemy' : 'player');
  let best = null;
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 12; x++) {
      if (abilityTargetError(state, unit, ability, x, y)) continue;
      const caught = blastTiles(x, y, ability.radius ?? 1)
        .map((t) => unitAt(state, t.x, t.y))
        .filter((u) => u && u.side !== unit.side);
      if (caught.length === 0) continue;
      const value = caught.reduce((sum, foe) => sum + 34 + (foe.hp <= 7 ? 46 : 0), 0);
      if (!best || value > best.value) best = { x, y, value, count: caught.length };
    }
  }
  return best;
}

/**
 * Choose one full activation for a unit: where to move, then what to do.
 * Returns { path, action } where action is one of:
 *   { kind: 'attack', target } | { kind: 'ability', ability, x, y } | { kind: 'wait' }
 * The unit is restored to its real position before returning.
 */
export function chooseActionForUnit(state, unit) {
  const foes = livingUnits(state, unit.side === 'player' ? 'enemy' : 'player');
  const allies = livingUnits(state, unit.side);
  const origin = { x: unit.x, y: unit.y };
  const moveRange = computeMoveRange(state, unit);
  const destinations = [...moveRange.values()];

  // Healers first: a badly wounded ally in reach outranks any attack.
  const healAbility = unit.abilities.find((a) => (a.id === 'heal' || a.id === 'mend') && a.readyIn === 0);
  if (healAbility) {
    const wounded = allies
      .filter((ally) => ally.hp <= ally.maxHp - 7)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      for (const dest of destinations) {
        unit.x = dest.x; unit.y = dest.y;
        if (!abilityTargetError(state, unit, healAbility, wounded.x, wounded.y)) {
          unit.x = origin.x; unit.y = origin.y;
          return {
            path: pathToTile(moveRange, dest.x, dest.y),
            action: { kind: 'ability', ability: healAbility, x: wounded.x, y: wounded.y },
          };
        }
      }
    }
  }

  let bestPlan = null;
  const consider = (score, dest, action) => {
    if (!bestPlan || score > bestPlan.score) {
      bestPlan = { score, path: pathToTile(moveRange, dest.x, dest.y), action };
    }
  };

  for (const dest of destinations) {
    unit.x = dest.x;
    unit.y = dest.y;
    const safety = tileSafetyScore(state, unit, dest.x, dest.y);
    const nearestFoe = Math.min(...foes.map((foe) => distanceBetween(dest, foe)), 99);
    const approach = -nearestFoe * 4.5 - dest.cost * 0.4;
    // Ranged units keep their distance; melee units close in.
    const spacing = unit.maxRange > 1 && nearestFoe <= 1 ? -34 : 0;

    consider(safety + approach + spacing, dest, { kind: 'wait' });

    for (const foe of foes) {
      if (canAttack(state, unit, foe)) {
        const preview = previewAttack(state, unit, foe);
        consider(safety * 0.6 + targetValue(state, unit, foe, preview), dest,
          { kind: 'attack', target: foe });
      }
    }

    for (const ability of unit.abilities) {
      if (ability.readyIn > 0) continue;
      if (ability.target === 'tile' && ability.radius === 1 && ability.id !== 'smoke') {
        const aim = bestBlastAim(state, unit, ability);
        // Only spend a blast on a cluster, or to finish someone.
        if (aim && (aim.count >= 2 || aim.value >= 80)) {
          consider(safety * 0.6 + aim.value * 0.92, dest,
            { kind: 'ability', ability, x: aim.x, y: aim.y });
        }
      } else if (ability.target === 'enemy') {
        for (const foe of foes) {
          if (!abilityTargetError(state, unit, ability, foe.x, foe.y)) {
            const riverBonus = ability.id === 'push' || ability.id === 'slam' ? 10 : 0;
            consider(safety * 0.6 + 44 + riverBonus + (foe.hp <= 8 ? 40 : 0), dest,
              { kind: 'ability', ability, x: foe.x, y: foe.y });
          }
        }
      } else if (ability.id === 'shieldwall' && nearestFoe <= 4) {
        consider(safety + approach + 30, dest, { kind: 'ability', ability, x: dest.x, y: dest.y });
      } else if (ability.id === 'overwatch' && nearestFoe <= 6 && nearestFoe > 2) {
        consider(safety + 26, dest, { kind: 'ability', ability, x: dest.x, y: dest.y });
      } else if (ability.id === 'bless') {
        const striker = allies.find((ally) => ally !== unit && ally.damage >= 8 && !ally.statuses.bless);
        if (striker && !abilityTargetError(state, unit, ability, striker.x, striker.y)) {
          consider(safety + approach + 34, dest,
            { kind: 'ability', ability, x: striker.x, y: striker.y });
        }
      } else if (ability.id === 'cleave') {
        const adjacent = foes.filter((foe) => distanceBetween(unit, foe) === 1).length;
        if (adjacent >= 2) {
          consider(safety + adjacent * 52, dest, { kind: 'ability', ability, x: dest.x, y: dest.y });
        }
      } else if (ability.id === 'smoke' && unit.hp <= unit.maxHp / 2) {
        consider(safety + approach + 24, dest, { kind: 'ability', ability, x: dest.x, y: dest.y });
      }
    }
  }

  unit.x = origin.x;
  unit.y = origin.y;
  return bestPlan ?? { path: [origin], action: { kind: 'wait' } };
}

/** The raiders use exactly the same brain — no hidden cheats. */
export function enemyChooseAction(state, unit) {
  return chooseActionForUnit(state, unit);
}

export { tileKey };
