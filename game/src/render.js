// render.js — draws one frame of battle: terrain, range overlays that never
// hide the board, units with HP bars, smoke, projectiles, floating damage,
// miss-reason toasts and the turn banner. Panels live in panels.js.

import { PALETTE, drawTerrainTile, drawUnitFigure } from './art.js';
import {
  BOARD_X, BOARD_Y, TILE, VIEW_W, VIEW_H, tileToPixel, roundRect, text, hpBar,
  drawInitiativeRibbon, drawObjectiveBar, drawBottomBar, drawSidePanel,
  drawTitleScreen, drawMapSelect, drawOutcomeScreen, drawHelpOverlay,
} from './panels.js';
import { BOARD_W, BOARD_H } from './maps.js';
import { currentUnit, unitAt } from './state.js';
import { tileKey } from './engine.js';

function tileCentre(x, y) {
  const { px, py } = tileToPixel(x, y);
  return { cx: px + TILE / 2, cy: py + TILE / 2 };
}

function drawBoard(ctx, ui, time) {
  const state = ui.battle;
  // Board frame with a soft dusk glow
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, BOARD_W * TILE + 16, BOARD_H * TILE + 16, 14, '#0d141c', '#33506b');
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const { px, py } = tileToPixel(x, y);
      drawTerrainTile(ctx, state.tiles[y][x], x, y, px, py, TILE);
    }
  }

  const current = currentUnit(state);
  const yourTurn = current && current.side === 'player' && !ui.busy && !state.outcome;

  // Move range: translucent blue, board and terrain stay readable beneath.
  if (yourTurn && ui.moveRange && !ui.abilityMode) {
    for (const node of ui.moveRange.values()) {
      if (node.cost === 0) continue;
      const { px, py } = tileToPixel(node.x, node.y);
      ctx.fillStyle = PALETTE.moveBlue;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(140,205,255,0.75)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
      text(ctx, `${node.cost}`, px + TILE - 13, py + 17, { size: 13, bold: true, colour: '#cfe9ff' });
    }
  }

  // Attack reach: red wash on tiles the current weapon can strike.
  if (yourTurn && ui.attackTiles && !ui.abilityMode) {
    for (const tile of ui.attackTiles) {
      const { px, py } = tileToPixel(tile.x, tile.y);
      ctx.fillStyle = 'rgba(255,80,80,0.25)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    for (const foe of ui.attackableFoes ?? []) {
      const { px, py } = tileToPixel(foe.x, foe.y);
      ctx.fillStyle = PALETTE.attackRed;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#ff8a8a';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      text(ctx, '⚔', px + 6, py + 20, { size: 16, colour: '#ffd7d7' });
    }
  }

  // Ability targeting: orange blast footprint, green for support.
  if (yourTurn && ui.abilityMode && ui.abilityTiles) {
    const support = ui.abilityMode.target === 'ally' || ui.abilityMode.id === 'smoke';
    for (const tile of ui.abilityTiles) {
      const { px, py } = tileToPixel(tile.x, tile.y);
      ctx.fillStyle = support ? 'rgba(126,224,138,0.26)' : 'rgba(255,140,66,0.30)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    if (ui.blastPreview) {
      for (const tile of ui.blastPreview) {
        const { px, py } = tileToPixel(tile.x, tile.y);
        ctx.fillStyle = support ? 'rgba(126,224,138,0.45)' : 'rgba(255,110,40,0.5)';
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = support ? '#b6ffc0' : '#ffc38f';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      }
    }
  }

  // Path preview to the hovered destination.
  if (yourTurn && ui.pathPreview && ui.pathPreview.length > 1) {
    ctx.beginPath();
    ui.pathPreview.forEach((step, i) => {
      const { cx, cy } = tileCentre(step.x, step.y);
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.strokeStyle = 'rgba(255,227,163,0.95)';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    const end = ui.pathPreview[ui.pathPreview.length - 1];
    const { cx, cy } = tileCentre(end.x, end.y);
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,209,102,0.9)';
    ctx.fill();
  }

  // Smoke clouds drift over their tiles.
  for (const key of state.smoke.keys()) {
    const [sx, sy] = key.split(',').map(Number);
    const { cx, cy } = tileCentre(sx, sy);
    for (let i = 0; i < 4; i++) {
      const ox = Math.sin(time * 0.9 + i * 1.7 + sx) * 9 + (i - 1.5) * 11;
      const oy = Math.cos(time * 0.7 + i * 2.3 + sy) * 6 + (i % 2) * 12 - 6;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, 17 - i * 1.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(190,200,212,0.34)';
      ctx.fill();
    }
  }

  // Hover / keyboard cursor outlines.
  const cursor = ui.cursorTile ?? ui.hoverTile;
  if (cursor && cursor.x >= 0 && cursor.y >= 0 && cursor.x < BOARD_W && cursor.y < BOARD_H) {
    const { px, py } = tileToPixel(cursor.x, cursor.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  if (ui.lockedTarget && ui.lockedTarget.alive) {
    const { px, py } = tileToPixel(ui.lockedTarget.x, ui.lockedTarget.y);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3.4;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
  }

  drawUnits(ctx, ui, time);
  drawProjectiles(ctx, ui, time);
  drawFloaters(ctx, ui, time);
}

function drawUnits(ctx, ui, time) {
  const state = ui.battle;
  const current = currentUnit(state);
  const sorted = [...state.units].sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    if (!unit.alive && !ui.dyingUnits?.has(unit.uid)) continue;
    const visual = ui.visualPos?.get(unit.uid) ?? { x: unit.x, y: unit.y };
    const { px, py } = tileToPixel(visual.x, visual.y);
    const cx = px + TILE / 2;
    const feetY = py + TILE - 7;
    const isCurrent = unit === current && !state.outcome;
    const alpha = ui.dyingUnits?.get(unit.uid) ?? (unit.acted && !isCurrent ? 0.72 : 1);

    // Team ring under every unit; gold pulse under the acting unit.
    ctx.beginPath();
    ctx.ellipse(cx, feetY + 3, 24, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = unit.side === 'player' ? 'rgba(255,140,66,0.30)' : 'rgba(179,136,255,0.30)';
    ctx.fill();
    if (isCurrent) {
      const pulse = 26 + Math.sin(time * 5) * 3.4;
      ctx.beginPath();
      ctx.ellipse(cx, feetY + 3, pulse, 9.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.stroke();
      const bobY = py + 6 + Math.sin(time * 5) * 3;
      ctx.beginPath();
      ctx.moveTo(cx - 9, bobY);
      ctx.lineTo(cx + 9, bobY);
      ctx.lineTo(cx, bobY + 11);
      ctx.closePath();
      ctx.fillStyle = PALETTE.gold;
      ctx.fill();
    }

    const flash = ui.flashUnits?.get(unit.uid);
    const bob = isCurrent ? Math.sin(time * 4.2) * 1.8 : 0;
    drawUnitFigure(ctx, unit, cx + (ui.lungeOffsets?.get(unit.uid)?.x ?? 0),
      feetY + (ui.lungeOffsets?.get(unit.uid)?.y ?? 0), unit.classId === 'ashlord' ? 66 : 58,
      { alpha, bob });
    if (flash) {
      ctx.beginPath();
      ctx.arc(cx, feetY - 28, 27, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,240,220,${flash * 0.55})`;
      ctx.fill();
    }

    if (unit.alive) {
      hpBar(ctx, px + 7, py + TILE - 6, TILE - 14, unit, 7);
      text(ctx, `${unit.hp}`, px + TILE - 4, py + TILE - 10, {
        size: 12, bold: true, align: 'right', colour: '#ffffff',
      });
      if (unit.side === 'enemy' && unit.classId === 'ashlord') {
        text(ctx, '♛ BOSS', cx, py + 14, { size: 12.5, bold: true, align: 'center', colour: PALETTE.ash });
      }
    }
  }
}

function drawProjectiles(ctx, ui, time) {
  for (const shot of ui.projectiles ?? []) {
    const t = Math.min(1, (time - shot.startedAt) / shot.duration);
    const from = tileCentre(shot.fromX, shot.fromY);
    const to = tileCentre(shot.toX, shot.toY);
    const x = from.cx + (to.cx - from.cx) * t;
    const arc = Math.sin(t * Math.PI) * 46;
    const y = (from.cy - 30) + ((to.cy - 30) - (from.cy - 30)) * t - arc;
    if (shot.kind === 'fire' || shot.kind === 'hex') {
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = shot.kind === 'fire' ? 'rgba(255,140,66,0.45)' : 'rgba(179,136,255,0.45)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = shot.kind === 'fire' ? '#ffb347' : '#d1b3ff';
      ctx.fill();
    } else {
      const angle = Math.atan2((to.cy - 30) - (from.cy - 30) - Math.cos(t * Math.PI) * 46, to.cx - from.cx);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = '#e8d9b0';
      ctx.fillRect(-11, -1.4, 20, 2.8);
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(7, -3.6);
      ctx.lineTo(7, 3.6);
      ctx.closePath();
      ctx.fillStyle = '#d7e1ec';
      ctx.fill();
      ctx.fillStyle = PALETTE.ember;
      ctx.fillRect(-13, -4, 5, 8);
      ctx.restore();
    }
  }
  for (const blast of ui.blasts ?? []) {
    const t = Math.min(1, (time - blast.startedAt) / blast.duration);
    const { cx, cy } = tileCentre(blast.x, blast.y);
    const radius = (blast.radius + 0.6) * TILE * (0.4 + t * 0.6);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    const colour = { fire: '255,120,40', hex: '179,136,255', arrows: '220,220,200', smoke: '190,200,212' }[blast.kind] ?? '255,179,71';
    ctx.fillStyle = `rgba(${colour},${0.34 * (1 - t)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${colour},${0.8 * (1 - t)})`;
    ctx.lineWidth = 3.4;
    ctx.stroke();
  }
}

function drawFloaters(ctx, ui, time) {
  for (const floater of ui.floaters ?? []) {
    const age = time - floater.startedAt;
    const t = age / floater.duration;
    if (t < 0 || t > 1) continue;
    const { cx, cy } = tileCentre(floater.x, floater.y);
    const y = cy - 44 - t * 42;
    ctx.save();
    ctx.globalAlpha = 1 - Math.max(0, t - 0.55) / 0.45;
    const size = floater.kind === 'crit' ? 30 : floater.kind === 'text' ? 17 : 24;
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(8,12,18,0.9)';
    ctx.strokeText(floater.label, cx, y);
    ctx.fillStyle = floater.colour;
    ctx.fillText(floater.label, cx, y);
    ctx.restore();
  }
}

function drawToastAndBanner(ctx, ui, time) {
  if (ui.toast && time < ui.toast.until) {
    const label = ui.toast.text;
    ctx.font = '700 19px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 44;
    const x = BOARD_X + (BOARD_W * TILE - w) / 2;
    roundRect(ctx, x, BOARD_Y + 14, w, 42, 11, 'rgba(13,20,28,0.92)', PALETTE.gold);
    text(ctx, label, BOARD_X + BOARD_W * TILE / 2, BOARD_Y + 42, {
      size: 19, bold: true, align: 'center', colour: '#ffe3a3',
    });
  }
  if (ui.turnBanner && time < ui.turnBanner.until) {
    const t = 1 - (ui.turnBanner.until - time) / ui.turnBanner.duration;
    const alpha = t < 0.18 ? t / 0.18 : t > 0.8 ? (1 - t) / 0.2 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const y = BOARD_Y + BOARD_H * TILE / 2 - 44;
    roundRect(ctx, BOARD_X + 90, y, BOARD_W * TILE - 180, 88, 16, 'rgba(13,20,28,0.88)',
      ui.turnBanner.enemy ? PALETTE.ashDeep : PALETTE.ember);
    text(ctx, ui.turnBanner.title, BOARD_X + BOARD_W * TILE / 2, y + 40, {
      size: 30, bold: true, align: 'center',
      colour: ui.turnBanner.enemy ? '#d1b3ff' : PALETTE.emberBright,
    });
    text(ctx, ui.turnBanner.sub, BOARD_X + BOARD_W * TILE / 2, y + 68, {
      size: 16.5, align: 'center', colour: PALETTE.parchment,
    });
    ctx.restore();
  }
  if (ui.vignetteUntil && time < ui.vignetteUntil) {
    const strength = (ui.vignetteUntil - time) / 1.1;
    const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.34, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.78);
    grad.addColorStop(0, 'rgba(200,30,30,0)');
    grad.addColorStop(1, `rgba(200,30,30,${0.5 * strength})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

/** Draw the whole frame for whichever screen the game is on. */
export function drawFrame(ctx, ui, time) {
  ui.buttons = [];
  ctx.fillStyle = '#0d141c';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (ui.screen === 'title') {
    drawTitleScreen(ctx, ui, time);
    return;
  }
  if (ui.screen === 'maps') {
    drawMapSelect(ctx, ui, time);
    return;
  }
  drawInitiativeRibbon(ctx, ui);
  drawObjectiveBar(ctx, ui);
  drawBoard(ctx, ui, time);
  drawSidePanel(ctx, ui);
  drawBottomBar(ctx, ui);
  drawToastAndBanner(ctx, ui, time);
  if (ui.screen === 'outcome') drawOutcomeScreen(ctx, ui, time);
  if (ui.showHelp) drawHelpOverlay(ctx, ui);
}

export { tileKey, unitAt };
