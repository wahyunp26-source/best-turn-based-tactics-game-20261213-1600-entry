// units.js — the cast of Emberbanner Tactics: five banner-bearers you command
// and the ash-raiders who oppose them. Stats, weapons, abilities and the
// silhouette notes the artist code in art.js draws from.

export const ABILITIES = {
  shieldwall: {
    id: 'shieldwall', name: 'Shieldwall', key: '1', cooldown: 3, target: 'self',
    blurb: 'Plant the great shield: +3 defence and enemies must attack you first (taunt), 2 rounds.',
  },
  push: {
    id: 'push', name: 'Shield Push', key: '2', cooldown: 2, target: 'enemy', range: 1,
    blurb: 'Shove an adjacent enemy one tile away for 3 damage. Into the river: +4 damage and Soaked.',
  },
  volley: {
    id: 'volley', name: 'Arrow Volley', key: '1', cooldown: 3, target: 'tile', range: 4, minRange: 2, radius: 1,
    blurb: 'Rain arrows on a 3x3 area at range 2-4: 5 damage to every enemy caught, no miss chance.',
  },
  overwatch: {
    id: 'overwatch', name: 'Overwatch', key: '2', cooldown: 2, target: 'self',
    blurb: 'Hold your shot: the first enemy that moves in your range takes an arrow.',
  },
  fireball: {
    id: 'fireball', name: 'Fireball', key: '1', cooldown: 3, target: 'tile', range: 4, minRange: 1, radius: 1,
    blurb: 'Hurl a fireball at range 1-4: 7 damage in a 3x3 blast and Burning (3 damage a round).',
  },
  cinder: {
    id: 'cinder', name: 'Cinder Mark', key: '2', cooldown: 2, target: 'enemy', range: 4, minRange: 1,
    blurb: 'Mark one enemy at range 1-4: it Burns for 3 damage at the start of its next 2 turns.',
  },
  heal: {
    id: 'heal', name: 'Mending Light', key: '1', cooldown: 2, target: 'ally', range: 3,
    blurb: 'Restore 12 HP to an ally within range 3 (or yourself).',
  },
  bless: {
    id: 'bless', name: 'Ember Blessing', key: '2', cooldown: 3, target: 'ally', range: 3,
    blurb: 'Bless an ally: +15 hit and +3 damage for 2 rounds.',
  },
  smoke: {
    id: 'smoke', name: 'Smoke Bomb', key: '1', cooldown: 3, target: 'tile', range: 3, minRange: 0, radius: 1,
    blurb: 'Fill a 3x3 area with smoke for 2 rounds: shots into it suffer -30 hit.',
  },
  shadowstep: {
    id: 'shadowstep', name: 'Shadowstep', key: '2', cooldown: 3, target: 'tile', range: 4, minRange: 1, radius: 0,
    blurb: 'Slip through the dark to any free tile within range 4. Then strike from behind.',
  },
  slam: {
    id: 'slam', name: 'Maul Slam', key: '1', cooldown: 3, target: 'enemy', range: 1,
    blurb: 'A crushing overhead blow: 6 damage and the target is pushed one tile.',
  },
  pin: {
    id: 'pin', name: 'Pinning Bolt', key: '1', cooldown: 3, target: 'enemy', range: 4, minRange: 2,
    blurb: 'A barbed bolt: 5 damage and the target loses 2 move next turn.',
  },
  hexblast: {
    id: 'hexblast', name: 'Hexblast', key: '1', cooldown: 3, target: 'tile', range: 4, minRange: 1, radius: 1,
    blurb: 'Violet fire in a 3x3 blast: 6 damage. Punishes banner-bearers who bunch together.',
  },
  mend: {
    id: 'mend', name: 'Ash Mend', key: '1', cooldown: 2, target: 'ally', range: 3,
    blurb: 'Restore 10 HP to a wounded raider within range 3.',
  },
  cleave: {
    id: 'cleave', name: 'Banner Cleave', key: '1', cooldown: 3, target: 'self', radius: 1,
    blurb: 'The Ashlord sweeps his great blade: 7 damage to every adjacent enemy.',
  },
};

export const CLASSES = {
  knight: {
    id: 'knight', title: 'Knight', weapon: 'Emberbrand Sword', side: 'player',
    hp: 38, move: 4, speed: 6, damage: 10, hit: 85, crit: 10, defence: 3,
    minRange: 1, maxRange: 1, abilities: ['shieldwall', 'push'],
    silhouette: 'plumed helm, tower shield, orange plume',
    motto: 'The banner does not fall while I stand.',
  },
  archer: {
    id: 'archer', title: 'Archer', weapon: 'Yew Longbow', side: 'player',
    hp: 24, move: 5, speed: 9, damage: 9, hit: 82, crit: 18, defence: 1,
    minRange: 2, maxRange: 4, abilities: ['volley', 'overwatch'],
    silhouette: 'green hood, longbow taller than she is',
    motto: 'Count the arrows. Then count the fallen.',
  },
  pyromancer: {
    id: 'pyromancer', title: 'Pyromancer', weapon: 'Cinder Staff', side: 'player',
    hp: 22, move: 4, speed: 7, damage: 8, hit: 80, crit: 12, defence: 0,
    minRange: 1, maxRange: 3, abilities: ['fireball', 'cinder'],
    silhouette: 'tall pointed hat, staff crowned with a living ember',
    motto: 'Everything burns. I merely choose the order.',
  },
  cleric: {
    id: 'cleric', title: 'Cleric', weapon: 'Dawn Mace', side: 'player',
    hp: 27, move: 4, speed: 5, damage: 7, hit: 80, crit: 8, defence: 2,
    minRange: 1, maxRange: 1, abilities: ['heal', 'bless'],
    silhouette: 'white mitre, sun-disc mace, dawn-gold robe',
    motto: 'Hold the line. The light is coming.',
  },
  rogue: {
    id: 'rogue', title: 'Rogue', weapon: 'Twin Daggers', side: 'player',
    hp: 25, move: 6, speed: 11, damage: 8, hit: 88, crit: 25, defence: 1,
    minRange: 1, maxRange: 1, abilities: ['smoke', 'shadowstep'],
    silhouette: 'deep hood, torn cloak, two curved daggers',
    motto: 'You never saw me. That was the point.',
    passive: 'Backstab: +5 damage and +20 hit when striking from flank or behind.',
  },
  brute: {
    id: 'brute', title: 'Ash Brute', weapon: 'Spiked Maul', side: 'enemy',
    hp: 27, move: 4, speed: 4, damage: 9, hit: 75, crit: 10, defence: 2,
    minRange: 1, maxRange: 1, abilities: ['slam'],
    silhouette: 'horned iron mask, maul dragged through the dirt',
  },
  raider: {
    id: 'raider', title: 'Ash Raider', weapon: 'Notched Axe', side: 'enemy',
    hp: 20, move: 5, speed: 8, damage: 7, hit: 80, crit: 12, defence: 1,
    minRange: 1, maxRange: 1, abilities: ['push'],
    silhouette: 'mohawk helm, round shield, notched axe',
  },
  crossbow: {
    id: 'crossbow', title: 'Crossbow Raider', weapon: 'Heavy Crossbow', side: 'enemy',
    hp: 19, move: 4, speed: 7, damage: 8, hit: 78, crit: 15, defence: 1,
    minRange: 2, maxRange: 4, abilities: ['pin'],
    silhouette: 'wide-brim helm, crossbow braced at the hip',
  },
  hexer: {
    id: 'hexer', title: 'Hexer', weapon: 'Violet Wand', side: 'enemy',
    hp: 17, move: 4, speed: 8, damage: 6, hit: 80, crit: 10, defence: 0,
    minRange: 1, maxRange: 3, abilities: ['hexblast'],
    silhouette: 'antlered hood, wand trailing violet sparks',
  },
  shaman: {
    id: 'shaman', title: 'Ash Shaman', weapon: 'Bone Staff', side: 'enemy',
    hp: 19, move: 4, speed: 6, damage: 5, hit: 75, crit: 8, defence: 1,
    minRange: 1, maxRange: 2, abilities: ['mend'],
    silhouette: 'skull mask, staff hung with little bells',
  },
  ashlord: {
    id: 'ashlord', title: 'The Ashlord', weapon: 'Bannerbreaker', side: 'enemy', boss: true,
    hp: 52, move: 4, speed: 7, damage: 11, hit: 82, crit: 15, defence: 3,
    minRange: 1, maxRange: 1, abilities: ['cleave'],
    silhouette: 'crowned horned helm, cape of stitched banners',
    passive: 'Enrage: below half health, +3 damage and +1 move.',
  },
};

let nextUnitNumber = 1;

/** Build one living unit from its class definition at a board position. */
export function makeUnit(classId, name, side, x, y) {
  const def = CLASSES[classId];
  return {
    uid: nextUnitNumber++,
    classId, name, side, x, y,
    title: def.title, weapon: def.weapon,
    maxHp: def.hp, hp: def.hp,
    movePoints: def.move, speed: def.speed,
    damage: def.damage, hit: def.hit, crit: def.crit, defence: def.defence,
    minRange: def.minRange, maxRange: def.maxRange,
    abilities: def.abilities.map((id) => ({ ...ABILITIES[id], readyIn: 0 })),
    alive: true, acted: false, moveLeft: def.move, actionUsed: false,
    statuses: {}, // burn / bless / guard / taunt / soaked / pinned -> rounds left
    facing: side === 'player' ? 1 : -1,
    kills: 0,
  };
}

/** Reset the uid counter so a fresh battle is fully deterministic. */
export function resetUnitNumbers() {
  nextUnitNumber = 1;
}

/** One-line summary of a class for roster cards and tooltips. */
export function classSummary(classId) {
  const def = CLASSES[classId];
  const range = def.minRange === def.maxRange ? `${def.maxRange}` : `${def.minRange}-${def.maxRange}`;
  return `HP ${def.hp} · Move ${def.move} · Speed ${def.speed} · ${def.weapon} dmg ${def.damage} rng ${range}`;
}
