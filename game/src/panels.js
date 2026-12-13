// panels.js — everything around the board: the initiative ribbon, the
// objective bar, the selected-unit card, the damage-preview box, the battle
// log, and the title / map-select / victory screens. Buttons drawn here are
// registered into ui.buttons so main.js can hit-test clicks against them.

import { PALETTE, drawUnitFigure, drawEmberBanner, drawTerrainTile } from './art.js';
import { CLASSES, ABILITIES, classSummary } from './units.js';
import { MAPS, BOONS, PLAYER_SQUAD } from './maps.js';
import { terrainDef } from './terrain.js';
import { currentUnit, livingUnits } from './state.js';
import { victoryStars } from './engine.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TILE = 68;
export const BOARD_X = 24;
export const BOARD_Y = 108;
export const PANEL_X = 856;
export const PANEL_W = 400;

export function tileToPixel(x, y) {
  return { px: BOARD_X + x * TILE, py: BOARD_Y + y * TILE };
}

export function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke(); }
}

export function text(ctx, value, x, y, { size = 16, colour = PALETTE.parchment, bold = false, align = 'left', maxWidth = undefined } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? '700 ' : ''}${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y, maxWidth);
}

/** Word-wrap into lines that fit maxWidth at the current font. */
export function wrapLines(ctx, value, maxWidth) {
  const words = String(value).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function wrappedText(ctx, value, x, y, maxWidth, options = {}) {
  const { size = 15, lineHeight = size * 1.32 } = options;
  ctx.font = `${options.bold ? '700 ' : ''}${size}px system-ui, "Segoe UI", sans-serif`;
  const lines = wrapLines(ctx, value, maxWidth);
  lines.forEach((line, i) => text(ctx, line, x, y + i * lineHeight, options));
  return y + lines.length * lineHeight;
}

/** Draw a clickable button and register it for main.js hit-testing. */
export function button(ctx, ui, id, x, y, w, h, label, options = {}) {
  const { primary = false, disabled = false, size = 16, sub = null } = options;
  const hovered = ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  const fill = disabled ? '#26313d' : primary ? (hovered ? '#ff9e57' : PALETTE.ember) : (hovered ? '#22384c' : '#1a2a3a');
  roundRect(ctx, x, y, w, h, 9, fill, disabled ? '#33424f' : primary ? '#ffc38f' : PALETTE.panelEdge);
  text(ctx, label, x + w / 2, y + h / 2 + (sub ? -2 : size * 0.36), {
    size, bold: true, align: 'center',
    colour: disabled ? '#6d8091' : primary ? '#2a1503' : PALETTE.parchment,
  });
  if (sub) {
    text(ctx, sub, x + w / 2, y + h / 2 + 17, {
      size: 12.5, align: 'center', colour: disabled ? '#5a6b7a' : primary ? '#5a2c08' : PALETTE.muted,
    });
  }
  if (!disabled) ui.buttons.push({ id, x, y, w, h });
}

export function hpBar(ctx, x, y, w, unit, height = 9) {
  const frac = Math.max(0, unit.hp / unit.maxHp);
  roundRect(ctx, x, y, w, height, height / 2, '#0d141c', 'rgba(255,255,255,0.18)');
  if (frac > 0) {
    const colour = frac > 0.5 ? PALETTE.good : frac > 0.25 ? PALETTE.gold : PALETTE.bad;
    roundRect(ctx, x + 1, y + 1, Math.max(4, (w - 2) * frac), height - 2, (height - 2) / 2, colour);
  }
}

/** Top strip: every living unit in speed order, current one lit gold. */
export function drawInitiativeRibbon(ctx, ui) {
  const state = ui.battle;
  ctx.fillStyle = '#101a24';
  ctx.fillRect(0, 0, VIEW_W, 64);
  text(ctx, 'EMBERBANNER', 16, 27, { size: 17, bold: true, colour: PALETTE.emberBright });
  text(ctx, `Round ${state.round} · #${state.seed}`, 16, 49, { size: 13.5, colour: PALETTE.muted });

  const order = state.order.filter((u) => u.alive || u.acted);
  const current = currentUnit(state);
  const startX = 168;
  const chipW = Math.min(84, (VIEW_W - startX - 12) / Math.max(1, order.length));
  order.forEach((unit, i) => {
    const x = startX + i * chipW;
    const isCurrent = unit === current;
    const dim = !unit.alive || (unit.acted && !isCurrent);
    roundRect(ctx, x + 2, 5, chipW - 5, 54, 8,
      isCurrent ? '#3d2c14' : unit.side === 'player' ? '#1b2c3d' : '#2a2138',
      isCurrent ? PALETTE.gold : unit.side === 'player' ? '#33506b' : '#4a3a6b');
    ctx.save();
    if (dim) ctx.globalAlpha = 0.38;
    drawUnitFigure(ctx, unit, x + chipW / 2 - 2, 44, 34, { noShadow: true });
    ctx.restore();
    text(ctx, unit.name, x + chipW / 2 - 2, 55, {
      size: 11.5, bold: isCurrent, align: 'center',
      colour: isCurrent ? PALETTE.gold : PALETTE.parchment,
    });
    hpBar(ctx, x + 7, 57.5, chipW - 19, unit, 4);
    if (!unit.alive) {
      text(ctx, '✕', x + chipW / 2 - 2, 36, { size: 24, bold: true, align: 'center', colour: PALETTE.bad });
    } else if (isCurrent) {
      poly2(ctx, x + chipW / 2 - 2, 1);
    }
  });
  text(ctx, 'TURN ORDER →', startX, 63, { size: 0.1, colour: 'rgba(0,0,0,0)' });
}

function poly2(ctx, cx, y) {
  ctx.beginPath();
  ctx.moveTo(cx - 7, y);
  ctx.lineTo(cx + 7, y);
  ctx.lineTo(cx, y + 8);
  ctx.closePath();
  ctx.fillStyle = PALETTE.gold;
  ctx.fill();
}

/** Objective line under the ribbon, plus mute / help buttons. */
export function drawObjectiveBar(ctx, ui) {
  const state = ui.battle;
  ctx.fillStyle = '#14202c';
  ctx.fillRect(0, 64, VIEW_W, 36);
  const foes = livingUnits(state, 'enemy').length;
  const allies = livingUnits(state, 'player').length;
  text(ctx, `⚑ ${state.map.name}`, 16, 88, { size: 16, bold: true, colour: PALETTE.emberBright });
  text(ctx, state.map.objective, 215, 88, { size: 14.5, colour: PALETTE.parchment });
  text(ctx, `Squad ${allies}/5 · Foes ${foes}`, 1010, 88, { size: 14.5, bold: true, colour: PALETTE.muted });
  button(ctx, ui, 'mute', 1148, 69, 52, 27, ui.muted ? '🔇' : '🔊', { size: 14 });
  button(ctx, ui, 'help', 1208, 69, 52, 27, '? Help', { size: 14 });
}

/** Terrain legend + controls reminder along the bottom. */
export function drawBottomBar(ctx, ui) {
  ctx.fillStyle = '#101a24';
  ctx.fillRect(0, 728, VIEW_W, 72);
  const legend = [
    ['forest', 'Forest −20 hit'], ['hill', 'Hill +range'], ['river', 'River slow'],
    ['ford', 'Ford'], ['ruins', 'Ruins −25 hit'], ['road', 'Road'],
  ];
  let x = 16;
  legend.forEach(([terrain, label], i) => {
    drawTerrainTile(ctx, terrain, i, 3, x, 738, 30);
    text(ctx, label, x + 35, 758, { size: 13.5, colour: PALETTE.muted });
    x += 35 + ctx.measureText(label).width + 22;
  });
  text(ctx, 'Click: move / target · Hover foe: damage preview · 1-2 abilities · Space: end turn · U: undo move · Esc: cancel',
    16, 790, { size: 14, colour: PALETTE.muted });
}

/** Right column: unit card, context preview, battle log. */
export function drawSidePanel(ctx, ui) {
  const state = ui.battle;
  const x = PANEL_X;
  roundRect(ctx, x, BOARD_Y, PANEL_W, 612, 12, PALETTE.panel, PALETTE.panelEdge);
  const unit = ui.inspected ?? currentUnit(state);
  if (unit) drawUnitCard(ctx, ui, unit, x + 16, BOARD_Y + 14, PANEL_W - 32);
  drawContextBox(ctx, ui, x + 16, BOARD_Y + 268, PANEL_W - 32, 182);
  drawBattleLog(ctx, ui, x + 16, BOARD_Y + 462, PANEL_W - 32, 138);
}

function drawUnitCard(ctx, ui, unit, x, y, w) {
  const state = ui.battle;
  const current = currentUnit(state);
  const isCurrent = unit === current;
  const teamColour = unit.side === 'player' ? PALETTE.ember : PALETTE.ash;
  // Portrait backdrop
  const grad = ctx.createLinearGradient(x, y, x, y + 118);
  grad.addColorStop(0, unit.side === 'player' ? '#3d2c1c' : '#2c2144');
  grad.addColorStop(1, '#141e29');
  roundRect(ctx, x, y, 104, 118, 10, grad, teamColour);
  drawUnitFigure(ctx, unit, x + 52, y + 108, 96);
  text(ctx, `${unit.name}`, x + 118, y + 26, { size: 24, bold: true });
  text(ctx, `${unit.title}${isCurrent ? ' · ACTING' : ''}`, x + 118, y + 48, {
    size: 15, bold: isCurrent, colour: isCurrent ? PALETTE.gold : teamColour,
  });
  text(ctx, unit.weapon, x + 118, y + 68, { size: 14, colour: PALETTE.muted });
  hpBar(ctx, x + 118, y + 78, w - 118, unit, 13);
  text(ctx, `HP ${unit.hp}/${unit.maxHp}`, x + 118, y + 108, { size: 15, bold: true });
  const rangeText = unit.minRange === unit.maxRange ? `${unit.maxRange}` : `${unit.minRange}–${unit.maxRange}`;
  text(ctx, `Move ${unit.moveLeft}/${unit.movePoints} · Dmg ${unit.damage} · Rng ${rangeText} · Def ${unit.defence}`,
    x + 118, y + 130, { size: 13.5, colour: PALETTE.muted });
  const statusNames = Object.keys(unit.statuses);
  if (statusNames.length > 0) {
    text(ctx, statusNames.map((s) => s[0].toUpperCase() + s.slice(1)).join(' · '),
      x, y + 130, { size: 12.5, bold: true, colour: PALETTE.gold });
  }

  // Ability buttons (only meaningful on your own acting unit)
  const abilityY = y + 142;
  unit.abilities.forEach((ability, i) => {
    const bw = (w - 10) / 2;
    const bx = x + i * (bw + 10);
    const usable = isCurrent && unit.side === 'player' && !unit.actionUsed && ability.readyIn === 0 && !ui.busy;
    const selected = ui.abilityMode === ability;
    roundRect(ctx, bx, abilityY, bw, 52, 9,
      selected ? '#5a3a14' : usable ? '#1e3448' : '#1a2733',
      selected ? PALETTE.gold : usable ? '#3d6a94' : '#2c3e4f');
    text(ctx, `${ability.key} · ${ability.name}`, bx + 10, abilityY + 22, {
      size: 15, bold: true, colour: usable || selected ? PALETTE.parchment : '#7d93a6',
    });
    text(ctx, ability.readyIn > 0 ? `Recharges in ${ability.readyIn} round(s)`
      : unit.actionUsed && isCurrent ? 'Action spent' : `Cooldown ${ability.cooldown}`,
    bx + 10, abilityY + 42, { size: 12.5, colour: PALETTE.muted });
    if (usable) ui.buttons.push({ id: `ability${i}`, x: bx, y: abilityY, w: bw, h: 52 });
  });

  const rowY = abilityY + 62;
  const yourTurn = current && current.side === 'player' && !ui.busy && !state.outcome;
  button(ctx, ui, 'endturn', x, rowY, (w - 10) / 2, 40, '⏭ End Turn', { primary: true, disabled: !yourTurn, size: 16 });
  button(ctx, ui, 'undo', x + (w + 10) / 2, rowY, (w - 10) / 2, 40, '↩ Undo Move', {
    disabled: !yourTurn || !ui.undoSnapshot, size: 16,
  });
}

/** The box that explains what will happen before you commit to it. */
function drawContextBox(ctx, ui, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 10, '#101a24', PALETTE.panelEdge);
  const pad = 14;
  if (ui.preview) {
    const p = ui.preview;
    text(ctx, `⚔ ${p.attacker.name} → ${p.target.name}`, x + pad, y + 30, { size: 19, bold: true, colour: PALETTE.emberBright });
    text(ctx, `${p.hitChance}% to hit`, x + pad, y + 58, { size: 25, bold: true, colour: p.hitChance >= 70 ? PALETTE.good : p.hitChance >= 45 ? PALETTE.gold : PALETTE.bad });
    text(ctx, `Damage ${p.damageLow}–${p.damageHigh} · Crit ${p.critChance}% (${p.critDamage})`,
      x + pad, y + 82, { size: 15.5 });
    let cy = y + 96;
    for (const note of p.notes) {
      text(ctx, `• ${note}`, x + pad, cy, { size: 14, colour: PALETTE.muted });
      cy += 18;
    }
    if (p.lethal) text(ctx, '☠ LETHAL — this kills!', x + pad, cy, { size: 16, bold: true, colour: PALETTE.bad });
    else if (p.counter) text(ctx, `⚠ Counterattack: ${p.counter.damage} dmg at ${p.counter.hitChance}%`, x + pad, cy, { size: 14.5, colour: PALETTE.gold });
    if (ui.lockedTarget) {
      button(ctx, ui, 'confirm', x + pad, y + h - 44, (w - pad * 2 - 10) / 2, 36, '✔ Strike!', { primary: true });
      button(ctx, ui, 'cancel', x + pad + (w - pad * 2 + 10) / 2, y + h - 44, (w - pad * 2 - 10) / 2, 36, 'Cancel');
    }
    return;
  }
  if (ui.abilityMode) {
    const ability = ui.abilityMode;
    text(ctx, `✦ ${ability.name}`, x + pad, y + 32, { size: 20, bold: true, colour: PALETTE.gold });
    let cy = wrappedText(ctx, ability.blurb, x + pad, y + 60, w - pad * 2, { size: 15, colour: PALETTE.parchment });
    cy += 8;
    if (ui.abilityNote) cy = wrappedText(ctx, ui.abilityNote, x + pad, cy, w - pad * 2, { size: 14.5, colour: PALETTE.emberBright });
    text(ctx, 'Click a highlighted tile · Esc to cancel', x + pad, y + h - 18, { size: 13.5, colour: PALETTE.muted });
    return;
  }
  if (ui.hoverTerrain) {
    const def = terrainDef(ui.hoverTerrain);
    text(ctx, def.name, x + pad, y + 32, { size: 19, bold: true, colour: PALETTE.emberBright });
    wrappedText(ctx, def.blurb, x + pad, y + 60, w - pad * 2, { size: 15 });
    const current = currentUnit(ui.battle);
    if (current && current.side === 'player' && !ui.busy) {
      wrappedText(ctx, `${current.name} to act: blue tiles are reachable (number = move cost). Hover a foe in red range to preview damage, click to lock the shot.`,
        x + pad, y + 118, w - pad * 2, { size: 14.5, colour: PALETTE.muted });
    }
    return;
  }
  text(ctx, 'The banner awaits orders.', x + pad, y + 36, { size: 17, bold: true });
  wrappedText(ctx, ui.battle.map.story, x + pad, y + 64, w - pad * 2, { size: 15, colour: PALETTE.muted });
}

function drawBattleLog(ctx, ui, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 10, '#0d151f', PALETTE.panelEdge);
  text(ctx, 'BATTLE LOG', x + 14, y + 24, { size: 13, bold: true, colour: PALETTE.muted });
  const colours = {
    info: PALETTE.parchment, hit: '#ffd9b0', crit: PALETTE.emberBright, miss: '#8fb8d8',
    good: PALETTE.good, bad: PALETTE.bad, heal: PALETTE.good, buff: PALETTE.gold,
    banner: PALETTE.gold, counter: '#e8b4ff',
  };
  ctx.font = '13.5px system-ui, sans-serif';
  const lines = [];
  for (const entry of ui.battle.log) {
    for (const line of wrapLines(ctx, entry.text, w - 28)) lines.push({ line, kind: entry.kind });
  }
  const shown = lines.slice(-6);
  shown.forEach((entry, i) => {
    text(ctx, entry.line, x + 14, y + 48 + i * 17.5, { size: 13.5, colour: colours[entry.kind] ?? PALETTE.parchment });
  });
}

/** Dusk sky, hills and embers behind the menu screens. */
export function drawDuskBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#1a2438');
  sky.addColorStop(0.55, '#3a2c44');
  sky.addColorStop(0.82, '#7a3b2e');
  sky.addColorStop(1, '#2a1e24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  disc2(ctx, 1116, 132, 40, '#ffb347');
  disc2(ctx, 1116, 132, 58, 'rgba(255,140,66,0.22)');
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= VIEW_W; x += 80) ctx.lineTo(x, 600 + Math.sin(x * 0.008) * 46);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fillStyle = '#141e29';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 710);
  for (let x = 0; x <= VIEW_W; x += 80) ctx.lineTo(x, 688 + Math.sin(x * 0.011 + 2) * 26);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fillStyle = '#0d141c';
  ctx.fill();
  for (let i = 0; i < 42; i++) {
    const ex = ((i * 173) % VIEW_W) + Math.sin(time * 0.7 + i) * 14;
    const ey = VIEW_H - ((time * 22 + i * 61) % 560);
    disc2(ctx, ex, ey, 1.8, 'rgba(255,179,71,0.75)');
  }
}

function disc2(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Title screen: logo, the five banner-bearers, how to play, begin. */
export function drawTitleScreen(ctx, ui, time) {
  drawDuskBackdrop(ctx, time);
  drawEmberBanner(ctx, 118, 330, 290, time);
  text(ctx, 'EMBERBANNER', 640, 128, { size: 76, bold: true, align: 'center', colour: PALETTE.emberBright });
  text(ctx, 'T A C T I C S', 640, 172, { size: 34, bold: true, align: 'center', colour: PALETTE.parchment });
  text(ctx, 'Five banner-bearers. Three battles. One banner that must not fall.',
    640, 206, { size: 18, align: 'center', colour: '#e8cfae' });

  // Squad roster cards
  PLAYER_SQUAD.forEach((member, i) => {
    const def = CLASSES[member.classId];
    const x = 196 + i * 184;
    const y = 238;
    roundRect(ctx, x, y, 172, 250, 12, 'rgba(18,28,40,0.92)', '#3d5a74');
    drawUnitFigure(ctx, { classId: member.classId, side: 'player', uid: i + 1, facing: 1, statuses: {} },
      x + 86, y + 118, 104);
    text(ctx, member.name, x + 86, y + 142, { size: 19, bold: true, align: 'center' });
    text(ctx, def.title, x + 86, y + 163, { size: 14, bold: true, align: 'center', colour: PALETTE.ember });
    wrappedText(ctx, classSummary(member.classId), x + 12, y + 182, 148, { size: 12.5, colour: PALETTE.muted });
    text(ctx, def.abilities.map((id) => ABILITIES[id].name).join(' · '), x + 86, y + 238, { size: 11, align: 'center', colour: '#8fa5b8', maxWidth: 162 });
  });

  roundRect(ctx, 196, 496, 888, 148, 12, 'rgba(13,20,28,0.92)', PALETTE.panelEdge);
  text(ctx, 'HOW TO PLAY', 220, 528, { size: 17, bold: true, colour: PALETTE.gold });
  const howTo = [
    'Units act one by one in speed order — watch the ribbon. Move (blue tiles), then attack or use an ability.',
    'Hover an enemy to preview hit %, damage and counterattack. Forest/ruins give cover; hills extend range;',
    'flank with an ally for +15 hit. Fireballs punish clumping — spread out! Rout every foe to win the map.',
  ];
  howTo.forEach((line, i) => text(ctx, line, 220, 556 + i * 25, { size: 15.5, colour: PALETTE.parchment }));
  text(ctx, 'Mouse + keyboard: click move/target · 1-2 abilities · Space end turn · U undo · Esc cancel · M mute',
    220, 632, { size: 14, colour: PALETTE.muted });

  button(ctx, ui, 'begin', 490, 668, 300, 62, '⚑  BEGIN THE CAMPAIGN', { primary: true, size: 20 });
  text(ctx, '3 maps · boons between battles · seeded dice, shown in game', 640, 762,
    { size: 14, align: 'center', colour: PALETTE.muted });
}

/** Campaign map select with a live miniature of each battlefield. */
export function drawMapSelect(ctx, ui, time) {
  drawDuskBackdrop(ctx, time);
  text(ctx, 'CHOOSE YOUR BATTLE', 640, 92, { size: 44, bold: true, align: 'center', colour: PALETTE.emberBright });
  text(ctx, ui.boons.length > 0 ? `Boons carried: ${ui.boons.map((id) => BOONS.find((b) => b.id === id)?.name).join(', ')}`
    : 'Win a map, choose a boon, march on. The Ashlord waits at Ember Keep.',
  640, 126, { size: 17, align: 'center', colour: PALETTE.parchment });
  MAPS.forEach((map, i) => {
    const x = 86 + i * 392;
    const y = 162;
    roundRect(ctx, x, y, 368, 470, 14, 'rgba(16,26,38,0.94)', i === 2 ? PALETTE.ashDeep : '#3d5a74');
    text(ctx, map.name, x + 184, y + 42, { size: 24, bold: true, align: 'center' });
    // Miniature board
    const mini = 26;
    const mx = x + (368 - mini * 12) / 2;
    const my = y + 58;
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx, my, mini * 12, mini * 9);
    ctx.clip();
    map.rows.forEach((row, ry) => {
      [...row].forEach((glyph, rx) => {
        const terrain = { '.': 'plain', ':': 'road', F: 'forest', H: 'hill', '~': 'river', '=': 'ford', R: 'ruins', '#': 'wall' }[glyph];
        drawTerrainTile(ctx, terrain, rx, ry, mx + rx * mini, my + ry * mini, mini);
      });
    });
    for (const [sx, sy] of map.playerStarts) disc2(ctx, mx + sx * mini + mini / 2, my + sy * mini + mini / 2, 6, PALETTE.ember);
    for (const foe of map.enemies) disc2(ctx, mx + foe.x * mini + mini / 2, my + foe.y * mini + mini / 2, 6, PALETTE.ash);
    ctx.restore();
    let cy = wrappedText(ctx, map.objective, x + 20, my + mini * 9 + 30, 328, { size: 15, colour: PALETTE.parchment });
    text(ctx, `Foes: ${map.enemies.length}${i === 2 ? ' · BOSS: The Ashlord' : ''}`, x + 20, cy + 8,
      { size: 14.5, bold: true, colour: i === 2 ? PALETTE.ash : PALETTE.muted });
    button(ctx, ui, `map${i}`, x + 64, y + 404, 240, 50, '⚔ Fight here', { primary: true, size: 18 });
  });
  button(ctx, ui, 'back', 540, 668, 200, 48, '← Title', { size: 16 });
}

/** Victory (with boon choice) and defeat overlays over the finished board. */
export function drawOutcomeScreen(ctx, ui, time) {
  const state = ui.battle;
  const victory = state.outcome === 'victory';
  ctx.fillStyle = 'rgba(8,12,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 240;
  const y = 92;
  const w = 800;
  const h = 616;
  roundRect(ctx, x, y, w, h, 18, '#14202e', victory ? PALETTE.gold : PALETTE.ashDeep);
  drawEmberBanner(ctx, x + 66, y + 210, 180, time);
  text(ctx, victory ? 'VICTORY!' : 'THE BANNER FALLS', 640, y + 84, {
    size: 58, bold: true, align: 'center', colour: victory ? PALETTE.emberBright : PALETTE.ash,
  });
  text(ctx, victory ? `${state.map.name} is yours. The road onward is open.` : `${state.map.name} is lost — but embers can be rekindled.`,
    640, y + 120, { size: 18, align: 'center', colour: PALETTE.parchment });

  if (victory) {
    const stars = victoryStars(state);
    for (let i = 0; i < 3; i++) {
      text(ctx, i < stars ? '★' : '☆', 580 + i * 60, y + 178, {
        size: 52, bold: true, align: 'center', colour: i < stars ? PALETTE.gold : '#4a5a6a',
      });
    }
  }
  const survivors = livingUnits(state, 'player');
  const accuracy = state.stats.shots > 0 ? Math.round((state.stats.hits / state.stats.shots) * 100) : 100;
  const statRows = [
    ['Rounds fought', `${state.round}`],
    ['Banner-bearers standing', `${survivors.length} / 5`],
    ['Foes routed', `${state.stats.kills}`],
    ['Accuracy', `${accuracy}% (${state.stats.hits}/${state.stats.shots} shots)`],
    ['Damage dealt / taken', `${state.stats.damageDealt} / ${state.stats.damageTaken}`],
  ];
  statRows.forEach(([label, value], i) => {
    const ry = y + 222 + i * 34;
    text(ctx, label, 470, ry, { size: 17, colour: PALETTE.muted });
    text(ctx, value, 810, ry, { size: 17, bold: true, align: 'right' });
  });
  // Survivors parade
  survivors.forEach((unit, i) => {
    drawUnitFigure(ctx, unit, 470 + i * 86, y + 448, 70);
    text(ctx, unit.name, 470 + i * 86, y + 466, { size: 13, align: 'center', colour: PALETTE.muted });
  });

  const isLastMap = state.mapIndex >= MAPS.length - 1;
  if (victory && !isLastMap) {
    text(ctx, 'CHOOSE A BOON FOR THE MARCH AHEAD', 640, y + 496, {
      size: 17, bold: true, align: 'center', colour: PALETTE.gold,
    });
    const offered = ui.offeredBoons ?? BOONS.slice(0, 3);
    offered.forEach((boon, i) => {
      const bx = x + 36 + i * 248;
      const chosen = ui.chosenBoon === boon.id;
      button(ctx, ui, `boon${i}`, bx, y + 508, 232, 56, `${boon.glyph} ${boon.name}`,
        { primary: chosen, size: 15, sub: boon.short });
    });
  } else if (victory && isLastMap) {
    text(ctx, '🏆 THE ASHLORD IS BROKEN — THE CAMPAIGN IS WON!', 640, y + 524, {
      size: 20, bold: true, align: 'center', colour: PALETTE.gold,
    });
  }

  const nextLabel = victory ? (isLastMap ? '⚑ Play Again' : 'March On →') : '↻ Retry Battle';
  const nextId = victory && !isLastMap ? 'next' : victory ? 'maps' : 'retry';
  button(ctx, ui, nextId, 430, y + h - 48, 220, 42, nextLabel, {
    primary: true, size: 18,
    disabled: victory && !isLastMap && !ui.chosenBoon,
  });
  button(ctx, ui, 'title', 670, y + h - 48, 180, 42, 'Title', { size: 17 });
}

/** Help overlay: controls, terrain and the systems that reward planning. */
export function drawHelpOverlay(ctx, ui) {
  ctx.fillStyle = 'rgba(8,12,18,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 290;
  const y = 96;
  roundRect(ctx, x, y, 700, 608, 16, '#14202e', PALETTE.panelEdge);
  text(ctx, 'FIELD MANUAL', 640, y + 52, { size: 34, bold: true, align: 'center', colour: PALETTE.emberBright });
  const lines = [
    ['Turn order', 'Units act one at a time by Speed (ribbon, top). Move + one action, any order.'],
    ['Move', 'Click a blue tile. Numbers are terrain cost. U undoes a move before you act.'],
    ['Attack', 'Hover a foe for the damage preview; click to lock, Strike! to confirm.'],
    ['Abilities', 'Keys 1-2 or the buttons. Volley/fireball/hexblast hit 3x3 — do not clump!'],
    ['Cover', 'Forest -20 hit, ruins -25 hit, smoke -30 hit. Misses always tell you why.'],
    ['High ground', 'Ranged units on hills: +1 range, +10 hit, +2 damage.'],
    ['Flanking', 'An ally on the far side of your target: +15 hit, +2 damage.'],
    ['Backstab', 'Wren the Rogue: +20 hit, +5 damage from flank or behind.'],
    ['River', 'Deep water costs 3 move and Soaks (-2 move). Push foes in for +4 damage!'],
    ['Counterattack', 'A surviving defender in range strikes back at half damage.'],
    ['Keys', 'Arrows/WASD cursor · Enter confirm · Tab inspect · Space end turn · Esc cancel · M mute'],
  ];
  lines.forEach(([label, body], i) => {
    const ry = y + 96 + i * 40;
    text(ctx, label, x + 36, ry, { size: 16, bold: true, colour: PALETTE.gold });
    text(ctx, body, x + 190, ry, { size: 15, colour: PALETTE.parchment });
  });
  button(ctx, ui, 'closehelp', 540, y + 552, 200, 44, 'Close', { primary: true });
}
