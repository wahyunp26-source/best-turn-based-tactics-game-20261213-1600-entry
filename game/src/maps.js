// maps.js — the three battles of the campaign. Each map is a 12x9 grid of
// terrain glyphs (see terrain.js) plus where the two forces start.
// Every map ends: rout the enemy force before your banner falls.

export const BOARD_W = 12;
export const BOARD_H = 9;

export const PLAYER_SQUAD = [
  { classId: 'knight', name: 'Bram' },
  { classId: 'archer', name: 'Mira' },
  { classId: 'pyromancer', name: 'Sable' },
  { classId: 'cleric', name: 'Odric' },
  { classId: 'rogue', name: 'Wren' },
];

export const MAPS = [
  {
    id: 'ford',
    name: 'I. The Grey Ford',
    objective: 'Rout the raiders holding the far bank. Cross at the ford — or brave the deep water.',
    story: 'Ash-raiders have seized the only ford for twenty miles. The banner must cross before dusk.',
    rows: [
      '..F..~~.F...',
      '.F...~~..H..',
      '....H~~.F...',
      '..:..==..:F.',
      '...:F==.R...',
      '.F..:~~....F',
      '....:~~.H...',
      '..H.:~~..F..',
      '....:~~.....',
    ],
    playerStarts: [[1, 3], [0, 2], [0, 5], [1, 5], [2, 4]],
    enemies: [
      { classId: 'brute', name: 'Ghor', x: 8, y: 4 },
      { classId: 'raider', name: 'Vesk', x: 7, y: 3 },
      { classId: 'raider', name: 'Tamm', x: 7, y: 6 },
      { classId: 'crossbow', name: 'Ilya', x: 9, y: 2 },
      { classId: 'crossbow', name: 'Petr', x: 10, y: 6 },
      { classId: 'hexer', name: 'Morvain', x: 9, y: 4 },
      { classId: 'shaman', name: 'Old Sef', x: 10, y: 4 },
    ],
  },
  {
    id: 'chapel',
    name: 'II. The Ruined Chapel',
    objective: 'Drive the hex-cult from the chapel ruins. Ruins give cover — use them, or burn them out.',
    story: 'The old dawn-chapel is a nest of hexers now. Its broken walls favour whoever holds them first.',
    rows: [
      '.F...RR...F.',
      '....R..R....',
      '..F.R##R.F..',
      '....R..R....',
      '.:...RR...:.',
      '.:..F..F..:.',
      '..H......H..',
      '.F..R..R..F.',
      '.....:......',
    ],
    playerStarts: [[5, 8], [4, 8], [6, 8], [5, 7], [7, 8]],
    enemies: [
      { classId: 'hexer', name: 'Morvain', x: 5, y: 1 },
      { classId: 'hexer', name: 'Sister Vex', x: 7, y: 1 },
      { classId: 'brute', name: 'Ghor', x: 6, y: 3 },
      { classId: 'raider', name: 'Vesk', x: 4, y: 3 },
      { classId: 'raider', name: 'Tamm', x: 8, y: 4 },
      { classId: 'crossbow', name: 'Ilya', x: 3, y: 0 },
      { classId: 'crossbow', name: 'Petr', x: 9, y: 0 },
      { classId: 'shaman', name: 'Old Sef', x: 6, y: 0 },
    ],
  },
  {
    id: 'keep',
    name: 'III. Ember Keep',
    objective: 'Slay the Ashlord and break his banner. He enrages below half health — finish him together.',
    story: 'Beyond the gate waits the Ashlord himself, wearing the banners of every company he has broken.',
    rows: [
      'F...####...F',
      '....#..#....',
      '.H..#..#..H.',
      '....R..R....',
      '..F......F..',
      '....:..:....',
      '.R..:..:..R.',
      '....:..:....',
      '..F.:..:.F..',
    ],
    playerStarts: [[5, 8], [4, 8], [7, 8], [6, 8], [3, 7]],
    enemies: [
      { classId: 'ashlord', name: 'The Ashlord', x: 6, y: 1 },
      { classId: 'brute', name: 'Ghor', x: 5, y: 3 },
      { classId: 'brute', name: 'Hask', x: 7, y: 3 },
      { classId: 'hexer', name: 'Sister Vex', x: 4, y: 1 },
      { classId: 'crossbow', name: 'Ilya', x: 2, y: 2 },
      { classId: 'crossbow', name: 'Petr', x: 9, y: 2 },
      { classId: 'raider', name: 'Vesk', x: 3, y: 4 },
      { classId: 'raider', name: 'Tamm', x: 8, y: 4 },
      { classId: 'shaman', name: 'Old Sef', x: 7, y: 1 },
    ],
  },
];

/** Boons offered between maps: pick one, it lasts the rest of the campaign. */
export const BOONS = [
  { id: 'hearts', name: 'Banner of Hearts', blurb: 'Every banner-bearer gains +6 max HP and heals fully.', glyph: '♥', short: '+6 max HP, heal fully' },
  { id: 'boots', name: 'Swiftmarch Boots', blurb: 'Every banner-bearer gains +1 move.', glyph: '»', short: '+1 move for everyone' },
  { id: 'edges', name: 'Whetstone of Dawn', blurb: 'Every banner-bearer gains +2 damage and +5 hit.', glyph: '✦', short: '+2 damage, +5 hit' },
  { id: 'wards', name: 'Ward of Embers', blurb: 'Every banner-bearer gains +1 defence.', glyph: '⬢', short: '+1 defence for everyone' },
];
