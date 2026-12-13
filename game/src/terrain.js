// terrain.js — what every tile on the board means: how hard it is to cross,
// how well it hides you, and the words the game uses to explain that to the
// player. One table, read by the engine, the renderer and the tooltips.

export const TERRAIN = {
  plain: {
    glyph: '.', name: 'Embergrass Plain', moveCost: 1, cover: 0, defence: 0,
    blurb: 'Open ground. No cover, easy walking.',
  },
  road: {
    glyph: ':', name: 'Old Pilgrim Road', moveCost: 1, cover: 0, defence: 0,
    blurb: 'Worn stones. Fast, but you are easy to see.',
  },
  forest: {
    glyph: 'F', name: 'Ashwood Forest', moveCost: 2, cover: 20, defence: 1,
    blurb: 'Trees break sightlines: attackers suffer -20 hit, +1 defence.',
  },
  hill: {
    glyph: 'H', name: 'Cinder Hill', moveCost: 2, cover: 0, defence: 1,
    blurb: 'High ground: ranged attacks from here gain +1 range, +10 hit, +2 damage.',
  },
  river: {
    glyph: '~', name: 'The Grey River', moveCost: 3, cover: 0, defence: 0,
    blurb: 'Deep, cold water. Slow to cross; ending a turn here leaves you Soaked (-2 move).',
  },
  ford: {
    glyph: '=', name: 'Stone Ford', moveCost: 2, cover: 0, defence: 0,
    blurb: 'Flat stepping stones. The safe way across the river.',
  },
  ruins: {
    glyph: 'R', name: 'Fallen Ruins', moveCost: 2, cover: 25, defence: 2,
    blurb: 'Broken walls: attackers suffer -25 hit, +2 defence. Blocks line of sight beyond.',
  },
  wall: {
    glyph: '#', name: 'Keep Wall', moveCost: Infinity, cover: 0, defence: 0,
    blurb: 'Solid stone. Nobody crosses, nobody shoots through.',
  },
};

const GLYPH_TO_TERRAIN = Object.fromEntries(
  Object.entries(TERRAIN).map(([key, def]) => [def.glyph, key]),
);

/** Turn one map character into a terrain key. Unknown glyphs become plains. */
export function terrainFromGlyph(glyph) {
  return GLYPH_TO_TERRAIN[glyph] ?? 'plain';
}

/** The full definition for a terrain key, with a safe fallback. */
export function terrainDef(key) {
  return TERRAIN[key] ?? TERRAIN.plain;
}

/** True when a unit may stand on this terrain at all. */
export function isWalkable(key) {
  return Number.isFinite(terrainDef(key).moveCost);
}

/** True when this terrain stops a ranged shot passing over it. */
export function blocksSight(key) {
  return key === 'wall' || key === 'ruins';
}

/** Short label used inside damage previews, e.g. "Forest cover -20 hit". */
export function coverLabel(key) {
  const def = terrainDef(key);
  if (def.cover <= 0) return null;
  const short = { forest: 'Forest cover', ruins: 'Ruins cover' }[key] ?? def.name;
  return `${short} -${def.cover} hit`;
}
