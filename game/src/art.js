// art.js — every pixel of Emberbanner Tactics is drawn here with canvas
// paths: dusk-lit terrain tiles and eleven unit classes, each with its own
// silhouette (plumed helm, tall hat, antlered hood, skull mask...) so a
// glance at the board tells you who is who. No images, no icon fonts.

export const PALETTE = {
  ink: '#0d141c',
  panel: '#16222e',
  panelEdge: '#2c4256',
  parchment: '#f2e4c4',
  muted: '#9db4c4',
  ember: '#ff8c42',
  emberBright: '#ffb347',
  ash: '#b388ff',
  ashDeep: '#7e57c2',
  good: '#7ee08a',
  bad: '#ff6b6b',
  gold: '#ffd166',
  moveBlue: 'rgba(80,170,255,0.23)',
  attackRed: 'rgba(255,80,80,0.36)',
};

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = ((h ^ (h >> 13)) * 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function disc(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokeLine(ctx, x1, y1, x2, y2, colour, width) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** One board tile of terrain, drawn at pixel box (px, py, size). */
export function drawTerrainTile(ctx, terrain, gx, gy, px, py, size) {
  const r = (n) => hash2(gx * 7 + n, gy * 13 + n * 3);
  const checker = (gx + gy) % 2 === 0;
  const base = {
    plain: checker ? '#23443c' : '#1f3e37',
    road: checker ? '#4a4234' : '#443c30',
    forest: checker ? '#17382f' : '#143129',
    hill: checker ? '#4d4a3a' : '#474434',
    river: checker ? '#1d4e63' : '#1a465a',
    ford: '#2a5a6b',
    ruins: checker ? '#3d3a4a' : '#373444',
    wall: '#2b2f3a',
  }[terrain] ?? '#23443c';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, size, size);

  if (terrain === 'plain' || terrain === 'forest') {
    ctx.strokeStyle = 'rgba(140,220,170,0.35)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const gxPx = px + 6 + r(i) * (size - 12);
      const gyPx = py + size - 6 - r(i + 20) * (size - 16);
      ctx.beginPath();
      ctx.moveTo(gxPx, gyPx);
      ctx.lineTo(gxPx - 2, gyPx - 6);
      ctx.moveTo(gxPx + 3, gyPx);
      ctx.lineTo(gxPx + 5, gyPx - 7);
      ctx.stroke();
    }
    if (r(40) > 0.72) disc(ctx, px + 10 + r(41) * (size - 20), py + 10 + r(42) * (size - 20), 2.4, '#ffb347');
  }

  if (terrain === 'road') {
    ctx.fillStyle = 'rgba(214,192,150,0.20)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 8 + r(i) * (size - 16), py + 8 + r(i + 9) * (size - 16), 7, 4.4, r(i + 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (terrain === 'forest') {
    const trees = [[0.30, 0.62, 1], [0.68, 0.55, 0.85], [0.5, 0.78, 0.7]];
    for (const [fx, fy, s] of trees) {
      const tx = px + fx * size;
      const ty = py + fy * size;
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(tx - 2.4 * s, ty - 8 * s, 4.8 * s, 10 * s);
      poly(ctx, [[tx, ty - 34 * s], [tx - 13 * s, ty - 10 * s], [tx + 13 * s, ty - 10 * s]], '#1e5c43');
      poly(ctx, [[tx, ty - 42 * s], [tx - 10 * s, ty - 20 * s], [tx + 10 * s, ty - 20 * s]], '#267354');
      poly(ctx, [[tx, ty - 42 * s], [tx - 4 * s, ty - 26 * s], [tx + 3 * s, ty - 26 * s]], 'rgba(255,179,71,0.35)');
    }
  }

  if (terrain === 'hill') {
    ctx.beginPath();
    ctx.ellipse(px + size / 2, py + size * 0.78, size * 0.44, size * 0.30, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#5d5942';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px + size / 2, py + size * 0.66, size * 0.30, size * 0.20, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#6e6a4e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px + size / 2, py + size * 0.66, size * 0.30, size * 0.20, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    disc(ctx, px + size * 0.24, py + size * 0.8, 4, '#7a7660');
    disc(ctx, px + size * 0.78, py + size * 0.84, 3.2, '#7a7660');
  }

  if (terrain === 'river' || terrain === 'ford') {
    ctx.strokeStyle = 'rgba(170,225,255,0.55)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      const wy = py + size * (0.25 + i * 0.26) + r(i) * 5;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 6) {
        const yy = wy + Math.sin((x / size) * Math.PI * 2 + r(i + 5) * 6) * 2.6;
        if (x === 0) ctx.moveTo(px + x, yy);
        else ctx.lineTo(px + x, yy);
      }
      ctx.stroke();
    }
    if (terrain === 'ford') {
      for (let i = 0; i < 5; i++) {
        const sx = px + size * (0.14 + i * 0.18);
        const sy = py + size * (0.42 + (i % 2) * 0.18);
        ctx.beginPath();
        ctx.ellipse(sx, sy, size * 0.11, size * 0.075, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#8b93a0';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(sx - 2, sy - 2, size * 0.07, size * 0.045, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#a9b2bf';
        ctx.fill();
      }
    }
  }

  if (terrain === 'ruins') {
    ctx.fillStyle = 'rgba(180,175,200,0.16)';
    ctx.fillRect(px + 4, py + size - 14, size - 8, 8);
    const pillars = [[0.22, 0.62], [0.78, 0.44]];
    for (const [fx, fh] of pillars) {
      const cx = px + fx * size;
      const top = py + size * (1 - fh);
      ctx.fillStyle = '#6d6880';
      ctx.fillRect(cx - 6, top, 12, size * fh - 8);
      ctx.fillStyle = '#8a84a3';
      ctx.fillRect(cx - 8, top - 4, 16, 6);
      ctx.fillRect(cx - 8, py + size - 12, 16, 6);
      ctx.strokeStyle = 'rgba(20,18,30,0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 2, top + 6);
      ctx.lineTo(cx + 2, top + 18);
      ctx.lineTo(cx - 1, top + 28);
      ctx.stroke();
    }
    disc(ctx, px + size * 0.52, py + size * 0.82, 4.5, '#5c5770');
    disc(ctx, px + size * 0.64, py + size * 0.88, 3.4, '#6d6880');
  }

  if (terrain === 'wall') {
    ctx.fillStyle = '#343a49';
    ctx.fillRect(px + 2, py + 6, size - 4, size - 10);
    ctx.fillStyle = '#454e63';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * (size / 4), py + 2, size / 4 - 7, 9);
    ctx.strokeStyle = 'rgba(10,12,18,0.65)';
    ctx.lineWidth = 1.6;
    for (let row = 0; row < 3; row++) {
      const yy = py + 20 + row * 15;
      ctx.beginPath();
      ctx.moveTo(px + 3, yy);
      ctx.lineTo(px + size - 3, yy);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const xx = px + 12 + i * 20 + (row % 2) * 9;
        ctx.beginPath();
        ctx.moveTo(xx, yy - 13);
        ctx.lineTo(xx, yy);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(179,136,255,0.20)';
    ctx.fillRect(px + 2, py + 6, size - 4, 5);
  }

  ctx.strokeStyle = 'rgba(8,14,18,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
}

const SKIN = ['#e8b48c', '#c98a5e', '#8a5a3c', '#f0c8a0'];
const TEAM = {
  player: { main: '#ff8c42', dark: '#c85a1e', cloth: '#7a3b16' },
  enemy: { main: '#b388ff', dark: '#7e57c2', cloth: '#3d2a5e' },
};

/**
 * Draw one unit figure. (cx, feetY) is the ground point; height is the full
 * figure height in pixels. Facing flips the silhouette left/right.
 */
export function drawUnitFigure(ctx, unit, cx, feetY, height, options = {}) {
  const s = height / 60;
  const facing = unit.facing ?? 1;
  const team = TEAM[unit.side];
  const skin = SKIN[unit.uid % SKIN.length];
  ctx.save();
  ctx.translate(cx, feetY);
  if (!options.noShadow) {
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 15 * s, 4.6 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fill();
  }
  ctx.scale(facing * s, s);
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
  const bob = options.bob ?? 0;
  ctx.translate(0, bob);

  const body = (colour, halfWidth = 9, topY = -34) => {
    poly(ctx, [[-halfWidth, 0], [-halfWidth + 2, topY], [halfWidth - 2, topY], [halfWidth, 0],
      [halfWidth - 4, -3], [0, -6], [-halfWidth + 4, -3]], colour);
  };
  const head = (y = -41, r = 6.4) => disc(ctx, 0, y, r, skin);
  const eyes = (y = -41) => {
    disc(ctx, 2.4, y, 1, '#14100c');
    disc(ctx, -2.6, y, 0.9, '#14100c');
  };

  switch (unit.classId) {
    case 'knight': {
      body('#5b6b7d', 10.5);
      poly(ctx, [[-5, -34], [5, -34], [4, -6], [0, -2], [-4, -6]], team.main); // tabard
      disc(ctx, 0, -24, 3.4, PALETTE.gold);
      head(-42, 6.6);
      poly(ctx, [[-7, -43], [-7, -50], [0, -53], [7, -50], [7, -43], [4, -46], [-4, -46]], '#aeb9c6'); // helm
      ctx.fillStyle = '#39434f';
      ctx.fillRect(-5.5, -44.5, 11, 2.6); // visor slit
      poly(ctx, [[-1, -52], [-13, -58], [-16, -50], [-6, -49]], team.main); // plume
      // Tower shield on the front arm
      poly(ctx, [[7, -36], [19, -36], [19, -12], [13, -4], [7, -12]], '#8494a8');
      poly(ctx, [[9.5, -33.5], [16.5, -33.5], [16.5, -14], [13, -8], [9.5, -14]], team.dark);
      disc(ctx, 13, -24, 3.6, PALETTE.gold);
      strokeLine(ctx, -9, -30, -17, -46, '#d7e1ec', 3.4); // sword raised
      strokeLine(ctx, -12, -38, -8, -34, PALETTE.gold, 2.6);
      break;
    }
    case 'archer': {
      body('#2e5d43', 8);
      poly(ctx, [[-8, -34], [8, -34], [6, -18], [-6, -18]], '#3a7354');
      head(-41, 6);
      poly(ctx, [[-7, -38], [-6, -49], [2, -52], [8, -45], [7, -37], [3, -44], [-4, -44]], '#27513a'); // hood
      eyes(-41);
      poly(ctx, [[-9, -36], [-13, -48], [-9, -49], [-6, -37]], '#6b4a2a'); // quiver
      strokeLine(ctx, -11, -48, -12.5, -54, '#d7e1ec', 1.6);
      strokeLine(ctx, -8.6, -48, -9.6, -54, '#d7e1ec', 1.6);
      // Longbow, taller than the archer
      ctx.beginPath();
      ctx.arc(11, -28, 21, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.strokeStyle = '#8a5a30';
      ctx.lineWidth = 3;
      ctx.stroke();
      const tipTop = [11 + 21 * Math.cos(-Math.PI * 0.42), -28 + 21 * Math.sin(-Math.PI * 0.42)];
      const tipBot = [11 + 21 * Math.cos(Math.PI * 0.42), -28 + 21 * Math.sin(Math.PI * 0.42)];
      strokeLine(ctx, tipTop[0], tipTop[1], tipBot[0], tipBot[1], 'rgba(240,240,230,0.85)', 1.1);
      strokeLine(ctx, 4, -28, 15, -28, '#c9a86a', 2); // nocked arrow
      poly(ctx, [[15, -28], [11.5, -30], [11.5, -26]], '#d7e1ec');
      break;
    }
    case 'pyromancer': {
      body('#5e2a4a', 10);
      poly(ctx, [[-10, 0], [-6, -34], [6, -34], [10, 0], [4, -4], [0, -9], [-4, -4]], '#74355c');
      poly(ctx, [[-4, -34], [4, -34], [3, -14], [-3, -14]], team.main);
      head(-41, 6);
      eyes(-41);
      poly(ctx, [[-10, -45], [10, -45], [6, -49], [-6, -49]], '#3c1d33'); // hat brim
      poly(ctx, [[-6, -48], [1, -68], [7, -60], [6, -48]], '#4a2440'); // tall bent hat
      disc(ctx, 1, -68, 2.6, PALETTE.emberBright);
      strokeLine(ctx, 11, 0, 13, -46, '#6b4a2a', 3.2); // staff
      disc(ctx, 13.4, -50, 5.4, 'rgba(255,140,66,0.35)');
      disc(ctx, 13.4, -50, 3.6, PALETTE.ember);
      disc(ctx, 13.4, -51.5, 1.8, '#ffe3a3');
      break;
    }
    case 'cleric': {
      body('#e8dcc0', 9.5);
      poly(ctx, [[-9.5, 0], [-6, -34], [6, -34], [9.5, 0], [4, -4], [0, -8], [-4, -4]], '#f2e8d0');
      poly(ctx, [[-3.5, -34], [3.5, -34], [3, -10], [-3, -10]], PALETTE.gold);
      head(-41, 6);
      eyes(-41);
      poly(ctx, [[-6, -45], [-5, -56], [0, -60], [5, -56], [6, -45]], '#fbf4e2'); // mitre
      strokeLine(ctx, 0, -58, 0, -47, PALETTE.gold, 2.2);
      disc(ctx, 0, -52, 2.2, team.main);
      strokeLine(ctx, 10, -16, 15, -34, '#8a6a3a', 3); // mace haft
      disc(ctx, 15.8, -38, 5, PALETTE.gold); // sun disc
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        strokeLine(ctx, 15.8 + Math.cos(a) * 5, -38 + Math.sin(a) * 5,
          15.8 + Math.cos(a) * 8, -38 + Math.sin(a) * 8, PALETTE.gold, 1.8);
      }
      break;
    }
    case 'rogue': {
      poly(ctx, [[-11, 0], [-9, -36], [0, -40], [9, -36], [12, -2], [6, -6], [2, -1], [-3, -7], [-7, -2]], '#232733'); // torn cloak
      body('#31394a', 7.5, -33);
      head(-41, 5.8);
      poly(ctx, [[-7, -38], [-6, -50], [3, -53], [8, -45], [7, -37], [2, -44], [-4, -44]], '#1a1e28'); // deep hood
      ctx.fillStyle = '#14161e';
      ctx.fillRect(-5, -40, 10, 4.4); // mask
      disc(ctx, 2.6, -41.6, 1.1, '#ffd166');
      disc(ctx, -2.4, -41.6, 1, '#ffd166');
      strokeLine(ctx, 8, -24, 17, -16, '#d7e1ec', 2.8); // dagger forward
      poly(ctx, [[17, -16], [13, -15], [15, -19]], '#eef3f9');
      strokeLine(ctx, -8, -24, -16, -30, '#c3cedb', 2.6); // dagger back
      poly(ctx, [[-16, -30], [-12.5, -31.5], [-14, -27]], '#d7e1ec');
      break;
    }
    case 'brute': {
      body('#4a3a52', 12.5, -32);
      poly(ctx, [[-12, -30], [12, -30], [10, -14], [-10, -14]], '#5a4666');
      disc(ctx, -7, -26, 4.6, '#6d6880'); // pauldrons
      disc(ctx, 7, -26, 4.6, '#6d6880');
      head(-40, 6.8);
      poly(ctx, [[-7, -41], [-7, -50], [7, -50], [7, -41], [3, -45], [-3, -45]], '#3a3f4d'); // iron mask
      poly(ctx, [[-7, -48], [-15, -56], [-12, -44]], '#cfc4a8'); // horns
      poly(ctx, [[7, -48], [15, -56], [12, -44]], '#cfc4a8');
      disc(ctx, 2.6, -43, 1.2, '#ff6b6b');
      disc(ctx, -2.6, -43, 1.2, '#ff6b6b');
      strokeLine(ctx, 10, -22, 19, -6, '#6b4a2a', 3.6); // maul dragged
      poly(ctx, [[15, -12], [24, -8], [21, 1], [13, -3]], '#565e70');
      break;
    }
    case 'raider': {
      body(team.cloth, 9);
      poly(ctx, [[-9, -34], [9, -34], [7, -16], [-7, -16]], '#4c3573');
      head(-41, 6.2);
      eyes(-41);
      poly(ctx, [[-2.4, -47], [0, -58], [3, -47]], team.main); // mohawk
      poly(ctx, [[-7, -44], [7, -44], [6, -47], [-6, -47]], '#565e70');
      disc(ctx, 11, -24, 8.6, '#6d5a8a'); // round shield
      disc(ctx, 11, -24, 6.4, team.dark);
      disc(ctx, 11, -24, 2.6, '#cfc4a8');
      strokeLine(ctx, -9, -26, -16, -40, '#8a6a3a', 3); // axe haft
      poly(ctx, [[-16, -46], [-9, -42], [-13, -34], [-19, -38]], '#aeb9c6');
      break;
    }
    case 'crossbow': {
      body('#3c3450', 9);
      poly(ctx, [[-9, -34], [9, -34], [7, -18], [-7, -18]], '#4a4066');
      head(-41, 6);
      eyes(-41);
      poly(ctx, [[-11, -45], [11, -45], [7, -49], [-7, -49]], '#565e70'); // wide brim
      poly(ctx, [[-5, -48], [-4, -54], [4, -54], [5, -48]], '#6d7690');
      strokeLine(ctx, -2, -26, 18, -26, '#6b4a2a', 4); // crossbow stock
      ctx.beginPath();
      ctx.arc(16, -26, 10, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.strokeStyle = '#8a5a30';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      strokeLine(ctx, 2, -26, 20, -26, '#c9a86a', 1.8); // bolt
      break;
    }
    case 'hexer': {
      body('#33244d', 9.5);
      poly(ctx, [[-9.5, 0], [-6, -34], [6, -34], [9.5, 0], [4, -4], [0, -9], [-4, -4]], '#41305f');
      head(-41, 5.8);
      poly(ctx, [[-7, -38], [-6, -50], [2, -53], [8, -45], [7, -37], [2, -44], [-4, -44]], '#2a1e40');
      disc(ctx, 2.4, -41, 1.1, '#d1b3ff');
      disc(ctx, -2.4, -41, 1, '#d1b3ff');
      // Antlers
      strokeLine(ctx, -5, -50, -11, -60, '#cfc4a8', 2.2);
      strokeLine(ctx, -8, -55, -13, -57, '#cfc4a8', 1.8);
      strokeLine(ctx, 5, -50, 11, -60, '#cfc4a8', 2.2);
      strokeLine(ctx, 8, -55, 13, -57, '#cfc4a8', 1.8);
      strokeLine(ctx, 10, -18, 16, -40, '#4a3566', 2.8); // wand
      disc(ctx, 16.6, -43, 4.6, 'rgba(179,136,255,0.4)');
      disc(ctx, 16.6, -43, 2.6, '#d1b3ff');
      disc(ctx, 21, -36, 1.6, '#b388ff');
      disc(ctx, 12, -34, 1.3, '#b388ff');
      break;
    }
    case 'shaman': {
      body('#4d4034', 9);
      poly(ctx, [[-9, -34], [9, -34], [7, -16], [-7, -16]], '#5d4e3e');
      disc(ctx, 0, -41, 6.6, '#e8e0cc'); // skull mask
      disc(ctx, 2.6, -42, 1.9, '#14100c');
      disc(ctx, -2.6, -42, 1.9, '#14100c');
      disc(ctx, 2.6, -42, 0.8, '#b388ff');
      disc(ctx, -2.6, -42, 0.8, '#b388ff');
      ctx.fillStyle = '#14100c';
      ctx.fillRect(-3, -36.4, 6, 1.8);
      poly(ctx, [[-7, -46], [0, -54], [7, -46], [4, -48], [-4, -48]], '#6b5a44'); // feather crest base
      strokeLine(ctx, 0, -52, -3, -62, team.main, 2.4);
      strokeLine(ctx, 0, -52, 3, -62, PALETTE.gold, 2.4);
      strokeLine(ctx, 11, 0, 13, -48, '#cfc4a8', 3); // bone staff
      disc(ctx, 13.4, -51, 4.4, '#e8e0cc');
      disc(ctx, 10, -40, 2, PALETTE.gold); // bells
      disc(ctx, 16, -36, 2, PALETTE.gold);
      disc(ctx, 10.6, -30, 1.7, PALETTE.gold);
      break;
    }
    case 'ashlord': {
      poly(ctx, [[-15, 0], [-12, -38], [12, -38], [16, 0], [8, -5], [0, -2], [-8, -6]], '#2c1e44'); // banner cape
      poly(ctx, [[-13, -34], [-8, -34], [-9, -8], [-12, -14]], team.dark);
      poly(ctx, [[13, -34], [8, -34], [9, -8], [12, -14]], '#5e35b1');
      body('#3a3f4d', 11.5, -36);
      poly(ctx, [[-6, -36], [6, -36], [5, -12], [0, -7], [-5, -12]], '#565e70');
      disc(ctx, 0, -27, 4, team.main);
      disc(ctx, -9, -33, 5.4, '#6d7690');
      disc(ctx, 9, -33, 5.4, '#6d7690');
      head(-44, 6.6);
      poly(ctx, [[-7.5, -44], [-7.5, -54], [7.5, -54], [7.5, -44], [3.5, -48], [-3.5, -48]], '#2e333f');
      ctx.fillStyle = '#0e0a18';
      ctx.fillRect(-6, -47.5, 12, 3);
      disc(ctx, 2.8, -46, 1.3, '#ff5252');
      disc(ctx, -2.8, -46, 1.3, '#ff5252');
      poly(ctx, [[-7, -52], [-17, -64], [-13, -47]], '#cfc4a8'); // great horns
      poly(ctx, [[7, -52], [17, -64], [13, -47]], '#cfc4a8');
      for (let i = -2; i <= 2; i++) { // crown spikes
        poly(ctx, [[i * 3 - 1.4, -54], [i * 3, -60 - (2 - Math.abs(i)) * 1.6], [i * 3 + 1.4, -54]], PALETTE.gold);
      }
      strokeLine(ctx, 12, -20, 22, -50, '#d7e1ec', 4); // Bannerbreaker
      strokeLine(ctx, 15, -32, 11, -27, PALETTE.gold, 3);
      break;
    }
    default: {
      body(team.cloth, 9);
      head(-41, 6);
      eyes(-41);
    }
  }

  // Status pips above the head: burn, bless, guard, smoke-hidden, soaked.
  const pips = [];
  if (unit.statuses?.burn) pips.push(['#ff8c42', 'B']);
  if (unit.statuses?.bless) pips.push(['#ffd166', '+']);
  if (unit.statuses?.guard) pips.push(['#9db4c4', 'G']);
  if (unit.statuses?.taunt) pips.push(['#ff6b6b', '!']);
  if (unit.statuses?.overwatch) pips.push(['#7ee08a', '◎']);
  if (unit.statuses?.soaked) pips.push(['#6ec6ff', '~']);
  if (unit.statuses?.pinned) pips.push(['#d1b3ff', 'P']);
  ctx.scale(facing, 1); // un-flip so pip letters read correctly
  pips.forEach(([colour, letter], i) => {
    const px = (i - (pips.length - 1) / 2) * 11;
    disc(ctx, px, -64, 5, 'rgba(10,14,20,0.85)');
    ctx.fillStyle = colour;
    ctx.font = 'bold 7.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, px, -63.6);
  });
  ctx.restore();
}

/** A waving ember banner on a pole — title screen and victory emblem. */
export function drawEmberBanner(ctx, x, y, height, time = 0) {
  const w = height * 0.52;
  strokeLine(ctx, x, y, x, y - height, '#6b4a2a', Math.max(3, height * 0.035));
  disc(ctx, x, y - height, height * 0.045, PALETTE.gold);
  const wave = Math.sin(time * 2.2) * height * 0.03;
  ctx.beginPath();
  ctx.moveTo(x, y - height * 0.97);
  ctx.quadraticCurveTo(x + w * 0.55, y - height * 0.97 + wave, x + w, y - height * 0.88 + wave);
  ctx.lineTo(x + w * 0.82, y - height * 0.72 + wave * 0.6);
  ctx.lineTo(x + w, y - height * 0.56 + wave);
  ctx.quadraticCurveTo(x + w * 0.5, y - height * 0.62, x, y - height * 0.58);
  ctx.closePath();
  const gradient = ctx.createLinearGradient(x, y - height, x + w, y - height * 0.55);
  gradient.addColorStop(0, '#ff8c42');
  gradient.addColorStop(1, '#d84315');
  ctx.fillStyle = gradient;
  ctx.fill();
  // Sun-and-flame sigil
  const sx = x + w * 0.42;
  const sy = y - height * 0.78 + wave * 0.5;
  disc(ctx, sx, sy, height * 0.07, '#9c2b06');
  poly(ctx, [[sx, sy - height * 0.16], [sx - height * 0.05, sy - height * 0.05],
    [sx + height * 0.05, sy - height * 0.05]], '#fff3d6');
}
