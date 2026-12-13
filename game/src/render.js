// Everything the screen shows: the floor plan in the dark, the map that fills as it is walked, the
// sigils and the door, the compass, the clock and the floor's count. It paints; it never plays.
import { CELL, FONT, LEVELS, PALETTE, VIEW } from './config.js';
import { distanceField } from './maze.js';
import { brightness, totalTime } from './level.js';
import { drawBearer, drawCompass, drawDoor, drawFlame, drawSigil, drawWisp } from './art.js';

const regions = [];
const hit = (id, x, y, w, h) => regions.push({ id, x, y, w, h });

function label(ctx, text, x, y, size, color, { weight = 700, align = 'left', baseline = 'alphabetic', family = FONT.ui } = {}) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
}

function panel(ctx, x, y, w, h, fill = 'rgba(10, 9, 16, 0.84)') {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 196, 107, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function clockText(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Where the floor plan sits on the screen: its centre and cell size, chosen to fit the window. */
function layout(level) {
  const room = { left: 34, right: VIEW.width - 306, top: 82, bottom: VIEW.height - 22 };
  const size = Math.min((room.right - room.left) / level.cols, (room.bottom - room.top) / level.rows, CELL * 1.35);
  return {
    size,
    x: (room.left + room.right) / 2 - (level.cols * size) / 2,
    y: room.top + (room.bottom - room.top) / 2 - (level.rows * size) / 2,
  };
}

/** One cell: its floor, its four walls, and how lit it is. Unlit cells stay faint, so the plan reads. */
function drawCell(ctx, level, view, cell, lit, clock) {
  const { size, x: originX, y: originY } = view;
  const col = cell % level.cols;
  const row = Math.floor(cell / level.cols);
  const x = originX + col * size;
  const y = originY + row * size;
  const walls = level.maze.walls[cell];
  const walked = level.trail.includes(cell);
  const shade = Math.max(walked ? 0.3 : 0.075, lit);
  ctx.globalAlpha = Math.min(1, shade);
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(x, y, size, size);
  if (walked) {
    ctx.fillStyle = 'rgba(255, 196, 107, 0.17)';
    ctx.fillRect(x + 1.5, y + 1.5, size - 3, size - 3);
  }
  if (lit > 0.5) {
    ctx.fillStyle = `rgba(255, 196, 107, ${0.05 * lit})`;
    ctx.fillRect(x, y, size, size);
  }
  ctx.fillStyle = PALETTE.wall;
  const band = size * 0.11;
  if (walls & 1) ctx.fillRect(x - band / 2, y - band / 2, size + band, band);
  if (walls & 4) ctx.fillRect(x - band / 2, y + size - band / 2, size + band, band);
  if (walls & 8) ctx.fillRect(x - band / 2, y - band / 2, band, size + band);
  if (walls & 2) ctx.fillRect(x + size - band / 2, y - band / 2, band, size + band);
  // the top of each wall catches the light, so a wall is a solid thing and not a line
  if (lit > 0.35) {
    ctx.fillStyle = `rgba(190, 178, 200, ${0.35 * lit})`;
    if (walls & 1) ctx.fillRect(x - band / 2, y - band / 2, size + band, band * 0.35);
    if (walls & 8) ctx.fillRect(x - band / 2, y - band / 2, band * 0.35, size + band);
  }
  ctx.globalAlpha = 1;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, dpr: 1 };

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const pixels = [Math.round(width * dpr), Math.round(height * dpr)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) [canvas.width, canvas.height] = pixels;
    view.dpr = dpr;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * canvas.width / view.dpr;
    const py = ((clientY - rect.top) / rect.height) * canvas.height / view.dpr;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function drawWorld(app) {
    const run = app.run;
    if (!run) return;
    const level = run.level;
    const plan = layout(level);
    const lit = brightness(level);
    const now = app.clock;

    // the floor beneath everything
    ctx.fillStyle = '#0b0a12';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    for (let cell = 0; cell < level.maze.walls.length; cell += 1) drawCell(ctx, level, plan, cell, lit[cell], now);
    // the outer wall of the whole floor, so the plan reads as a room
    ctx.strokeStyle = '#57506a';
    ctx.lineWidth = 5;
    ctx.strokeRect(plan.x, plan.y, level.cols * plan.size, level.rows * plan.size);

    const at = (cell) => ({ x: plan.x + (cell % level.cols) * plan.size + plan.size / 2, y: plan.y + Math.floor(cell / level.cols) * plan.size + plan.size / 2 });

    // the door, then the sigils, then the sconces, then the wisps, all only where they can be seen
    const door = at(level.exit);
    const sealed = level.shards.length > 0;
    ctx.globalAlpha = Math.min(1, lit[level.exit] + 0.35);
    drawDoor(ctx, door.x, door.y, plan.size * 0.46, now, sealed);
    ctx.globalAlpha = 1;
    if (sealed) {
      ctx.strokeStyle = 'rgba(255, 90, 110, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(door.x, door.y, plan.size * 0.42, 0, Math.PI * 2);
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -now * 18;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // the door says what it is and what it still wants, so the way out never reads as a prop
    {
      const room = plan.size * 0.95;
      const text = sealed ? `THE DOOR · ${level.shards.length} SIGIL${level.shards.length === 1 ? '' : 'S'} LEFT` : 'THE DOOR · OPEN';
      ctx.font = `800 ${Math.round(Math.max(9, plan.size * 0.2))}px ${FONT.ui}`;
      const width = ctx.measureText(text).width + plan.size * 0.34;
      const bx = Math.min(Math.max(door.x - width / 2, plan.x + 2), plan.x + level.cols * plan.size - width - 2);
      const by = door.y - room * 0.62 - plan.size * 0.42;
      ctx.fillStyle = 'rgba(6, 5, 11, 0.82)';
      ctx.beginPath();
      ctx.roundRect(bx, by, width, Math.max(14, plan.size * 0.3), 4);
      ctx.fill();
      ctx.strokeStyle = sealed ? 'rgba(255, 90, 110, 0.5)' : 'rgba(255, 196, 107, 0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
      label(ctx, text, bx + width / 2, by + Math.max(10, plan.size * 0.21), Math.max(9, plan.size * 0.2), sealed ? 'rgba(255, 160, 172, 0.95)' : PALETTE.gold, { align: 'center', weight: 800 });
    }
    level.shards.forEach((cell, index) => {
      const point = at(cell);
      drawSigil(ctx, point.x, point.y, plan.size * 0.26, now, index * 1.7 + level.number);
    });
    for (const cell of level.sconces) {
      const point = at(cell);
      drawFlame(ctx, point.x, point.y, plan.size * 0.06, now, level.litSconces.includes(cell) ? PALETTE.flame : 'rgba(255, 140, 60, 0.35)');
    }
    level.wisps.forEach((wisp, index) => {
      if (lit[wisp.cell] < 0.2 && !wisp.trail.some((cell) => lit[cell] > 0.5)) return;
      for (const cell of wisp.trail.slice(0, -1)) {
        const trail = at(cell);
        ctx.fillStyle = 'rgba(150, 230, 255, 0.12)';
        ctx.beginPath();
        ctx.arc(trail.x, trail.y, plan.size * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      const point = at(wisp.cell);
      drawWisp(ctx, point.x, point.y, plan.size * 0.2, now, index);
    });

    // the walker, drawn between the two cells it is crossing
    const from = at(level.player.from);
    const to = at(level.player.cell);
    const t = Math.min(1, level.player.progress);
    const px = from.x + (to.x - from.x) * t;
    const py = from.y + (to.y - from.y) * t;
    ctx.strokeStyle = 'rgba(255, 196, 107, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, plan.size * 0.46, 0, Math.PI * 2);
    ctx.stroke();
    drawBearer(ctx, px, py, plan.size * 0.98, now, level.player.facing, level.player.progress < 1);
  }

  function drawMap(app) {
    const level = app.run.level;
    const size = 16;
    const width = level.cols * size;
    const height = level.rows * size;
    const x = VIEW.width - width - 58;
    const y = 150;
    panel(ctx, x - 16, y - 40, width + 32, height + 72);
    label(ctx, 'THE FLOOR SO FAR', x, y - 20, 15, PALETTE.amber, { weight: 800 });
    for (let cell = 0; cell < level.maze.walls.length; cell += 1) {
      if (!level.explored[cell]) continue;
      const col = cell % level.cols;
      const row = Math.floor(cell / level.cols);
      const cx = x + col * size;
      const cy = y + row * size;
      const onTrail = level.trail.includes(cell);
      ctx.fillStyle = onTrail ? 'rgba(255, 196, 107, 0.5)' : 'rgba(246, 236, 219, 0.26)';
      ctx.fillRect(cx, cy, size, size);
      ctx.fillStyle = 'rgba(120, 108, 132, 0.9)';
      const walls = level.maze.walls[cell];
      if (walls & 1) ctx.fillRect(cx, cy, size, 2);
      if (walls & 2) ctx.fillRect(cx + size - 2, cy, 2, size);
      if (walls & 4) ctx.fillRect(cx, cy + size - 2, size, 2);
      if (walls & 8) ctx.fillRect(cx, cy, 2, size);
    }
    // the door and its bearing, once it has been seen
    if (level.explored[level.exit]) {
      const cx = x + (level.exit % level.cols) * size;
      const cy = y + Math.floor(level.exit / level.cols) * size;
      ctx.fillStyle = level.shards.length ? 'rgba(255, 90, 110, 0.9)' : 'rgba(255, 220, 140, 0.95)';
      ctx.beginPath();
      ctx.arc(cx + size / 2, cy + size / 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const cell of level.shards) {
      if (!level.explored[cell]) continue;
      ctx.fillStyle = PALETTE.teal;
      ctx.beginPath();
      ctx.arc(x + (cell % level.cols) * size + size / 2, y + Math.floor(cell / level.cols) * size + size / 2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    const here = level.player.cell;
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.arc(x + (here % level.cols) * size + size / 2, y + Math.floor(here / level.cols) * size + size / 2, 3.6, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, level.trail.length > 1 ? `${level.trail.length} cells walked` : 'not a step yet', x, y + height + 24, 16, PALETTE.dim, { weight: 700 });
  }

  function drawHud(app) {
    const run = app.run;
    const level = run.level;
    ctx.fillStyle = 'rgba(6, 6, 12, 0.86)';
    ctx.fillRect(0, 0, VIEW.width, 58);
    ctx.fillStyle = 'rgba(255, 196, 107, 0.25)';
    ctx.fillRect(0, 58, VIEW.width, 1);

    label(ctx, `FLOOR ${level.number} OF ${LEVELS}  ·  ${level.cols}×${level.rows}`, 28, 26, 16, PALETTE.amber, { weight: 800 });
    label(ctx, `Clock  ${clockText(totalTime(level))}`, 28, 46, 20, PALETTE.ink, { weight: 800 });
    label(ctx, `Steps  ${level.steps}`, 240, 46, 18, PALETTE.dim);
    label(ctx, 'Sigils', 372, 46, 18, PALETTE.dim, { weight: 700 });
    const held = level.shardsHeld;
    const lost = level.shards.length;
    for (let mark = 0; mark < held + lost; mark += 1) {
      const cx = 442 + mark * 26;
      ctx.beginPath();
      ctx.moveTo(cx, 32);
      ctx.lineTo(cx + 8, 38);
      ctx.lineTo(cx, 50);
      ctx.lineTo(cx - 8, 38);
      ctx.closePath();
      ctx.fillStyle = mark < held ? PALETTE.teal : 'rgba(99, 236, 212, 0.15)';
      ctx.fill();
      ctx.strokeStyle = mark < held ? '#b8fff2' : 'rgba(99, 236, 212, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (level.penalty > 0) label(ctx, `Wisps cost you ${Math.round(level.penalty)}s`, 590, 46, 19, PALETTE.blood, { weight: 700 });

    const total = run.levels.reduce((sum, entry) => sum + entry.time + entry.penalty, 0);
    label(ctx, `Run  ${clockText(total + (run.level.solved ? 0 : totalTime(level)))}`, VIEW.width - 28, 46, 20, PALETTE.ink, { weight: 800, align: 'right' });
    label(ctx, 'LUMEN', VIEW.width - 28, 26, 15, PALETTE.amber, { weight: 800, align: 'right' });
    if (app.muted) label(ctx, 'muted (M)', VIEW.width - 28, 72, 12, PALETTE.dim, { align: 'right' });

    drawCompass(ctx, VIEW.width - 96, VIEW.height - 118, 34, app.bearing ?? 0, app.clock);
    label(ctx, 'THE DOOR', VIEW.width - 96, VIEW.height - 58, 17, 'rgba(255, 196, 107, 0.9)', { align: 'center', weight: 800 });
    if (level.sealedNotice > 0) {
      panel(ctx, VIEW.width / 2 - 220, 92, 440, 44, 'rgba(60, 12, 20, 0.9)');
      label(ctx, `The door is sealed: ${level.shards.length} sigil${level.shards.length > 1 ? 's' : ''} still lost`, VIEW.width / 2, 120, 16, '#ffb3b3', { align: 'center', weight: 700 });
    }
  }

  function drawTitle(app) {
    const drift = Math.sin(app.clock * 0.6) * 8;
    ctx.fillStyle = '#07070d';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (let mote = 0; mote < 40; mote += 1) {
      const x = ((mote * 137.7) % VIEW.width) + drift;
      const y = (mote * 53.3 + app.clock * (8 + (mote % 4) * 5)) % VIEW.height;
      ctx.fillStyle = `rgba(255, 196, 107, ${0.12 + (mote % 3) * 0.08})`;
      ctx.beginPath();
      ctx.arc(x, y, 1 + (mote % 3) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.font = `700 104px ${FONT.title}`;
    ctx.textAlign = 'center';
    const glow = ctx.createLinearGradient(0, 210, 0, 320);
    glow.addColorStop(0, '#fff6dd');
    glow.addColorStop(1, '#ffb347');
    ctx.shadowColor = 'rgba(255, 180, 80, 0.8)';
    ctx.shadowBlur = 40;
    ctx.fillStyle = glow;
    ctx.fillText('LUMEN', 640, 300);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#1a1208';
    ctx.lineWidth = 2;
    ctx.strokeText('LUMEN', 640, 300);
    ctx.restore();
    label(ctx, 'A lantern, five sealed floors, and a door that counts what you carry', 640, 348, 21, PALETTE.dim, { align: 'center', weight: 600 });
    drawFlame(ctx, 640, 410, 13, app.clock);
    label(ctx, 'Arrow keys or WASD to walk.  M mutes.  Enter starts.', 640, 470, 15, PALETTE.dim, { align: 'center' });
    label(ctx, 'Find every sigil on the floor, then step through its door. A wisp costs you five seconds.', 640, 496, 15, PALETTE.dim, { align: 'center' });
    const pulse = 0.7 + Math.sin(app.clock * 3) * 0.3;
    ctx.globalAlpha = pulse;
    label(ctx, 'Press Enter to light the lantern', 640, 566, 23, PALETTE.amber, { align: 'center', weight: 800 });
    ctx.globalAlpha = 1;
    hit('start', 0, 0, VIEW.width, VIEW.height);
  }

  function drawFloorClear(app) {
    const level = app.run.level;
    ctx.fillStyle = 'rgba(4, 4, 8, 0.9)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const next = level.number + 1;
    const size = Math.min(40, 320 / level.rows);
    const width = level.cols * size;
    const height = level.rows * size;
    panel(ctx, VIEW.width / 2 - 360, 108, 720, 548);
    label(ctx, `FLOOR ${level.number} LIT`, VIEW.width / 2, 168, 18, PALETTE.amber, { align: 'center', weight: 800 });
    label(ctx, next <= LEVELS ? 'The stair continues down' : 'The last door opens on the sky', VIEW.width / 2, 212, 42, PALETTE.ink, { align: 'center', family: FONT.title, weight: 700 });
    label(ctx, `${clockText(totalTime(level))} on this floor   ·   ${level.steps} steps   ·   ${level.penalty > 0 ? `${Math.round(level.penalty)}s lost to wisps` : 'no wisp found you'}`, VIEW.width / 2, 250, 20, PALETTE.ink, { align: 'center', weight: 600 });
    // the floor, drawn small and complete: the plan as it was walked
    const x = VIEW.width / 2 - width / 2;
    const y = 274;
    for (let cell = 0; cell < level.maze.walls.length; cell += 1) {
      const cx = x + (cell % level.cols) * size;
      const cy = y + Math.floor(cell / level.cols) * size;
      ctx.fillStyle = level.trail.includes(cell) ? 'rgba(255, 196, 107, 0.62)' : 'rgba(246, 236, 219, 0.26)';
      ctx.fillRect(cx + 1, cy + 1, size - 2, size - 2);
      ctx.fillStyle = 'rgba(120, 108, 134, 0.95)';
      if ((level.maze.walls[cell] & 1) !== 0) ctx.fillRect(cx, cy, size, 2);
      if ((level.maze.walls[cell] & 2) !== 0) ctx.fillRect(cx + size - 2, cy, 2, size);
      if ((level.maze.walls[cell] & 4) !== 0) ctx.fillRect(cx, cy + size - 2, size, 2);
      if ((level.maze.walls[cell] & 8) !== 0) ctx.fillRect(cx, cy, 2, size);
    }
    const doorX = x + (level.exit % level.cols) * size + size / 2;
    const doorY = y + Math.floor(level.exit / level.cols) * size + size / 2;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(doorX, doorY, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(4, 4, 8, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const below = y + height + 40;
    if (app.clock > (app.clearAt ?? 0) + 0.4) label(ctx, next <= LEVELS ? 'Press Enter to go down' : 'Press Enter for the ledger', VIEW.width / 2, below, 28, PALETTE.amber, { align: 'center', weight: 800 });
    label(ctx, `Run clock  ${clockText(app.run.levels.reduce((sum, entry) => sum + entry.time + entry.penalty, 0))}`, VIEW.width / 2, below + 34, 20, PALETTE.ink, { align: 'center', weight: 600 });
    hit('next', 0, 0, VIEW.width, VIEW.height);
  }

  function drawLedger(app) {
    const run = app.run;
    ctx.fillStyle = '#07070d';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    label(ctx, 'THE LANTERN LEDGER', 640, 120, 46, PALETTE.gold, { align: 'center', family: FONT.title, weight: 700 });
    label(ctx, `All ${LEVELS} floors lit in ${clockText(run.levels.reduce((sum, entry) => sum + entry.time + entry.penalty, 0))}`, 640, 176, 28, PALETTE.ink, { align: 'center', weight: 700 });
    // Each floor is a row a glance can read: the floor, its shape, the clock, the steps, and what the
    // wisps cost. The numbers are the widest type on the screen, so they survive a shrunk contact sheet.
    run.levels.forEach((level, index) => {
      const y = 240 + index * 70;
      label(ctx, `Floor ${index + 1}`, 300, y, 26, PALETTE.dim, { weight: 800 });
      label(ctx, level.shape ?? '', 430, y, 17, 'rgba(190, 179, 158, 0.85)');
      label(ctx, clockText(level.time + level.penalty), 690, y + 2, 34, PALETTE.ink, { weight: 800 });
      label(ctx, `${level.steps} steps`, 806, y, 23, PALETTE.dim, { weight: 700 });
      label(ctx, level.penalty > 0 ? `${Math.round(level.penalty)}s lost` : 'unharmed', 936, y, 21, level.penalty > 0 ? PALETTE.blood : PALETTE.teal, { weight: 700 });
      ctx.strokeStyle = 'rgba(255, 196, 107, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(300, y + 22);
      ctx.lineTo(1000, y + 22);
      ctx.stroke();
    });
    const fastest = run.levels.reduce((best, level, index) => (level.time + level.penalty < run.levels[best].time + run.levels[best].penalty ? index : best), 0);
    label(ctx, `Quickest floor: ${fastest + 1}, in ${clockText(run.levels[fastest].time + run.levels[fastest].penalty)}   ·   ${run.levels.reduce((sum, level) => sum + level.steps, 0)} steps in all`, 640, 608, 21, PALETTE.dim, { align: 'center', weight: 600 });
    label(ctx, 'Enter runs it again from a new seed', 640, 652, 24, PALETTE.amber, { align: 'center', weight: 800 });
    hit('again', 0, 0, VIEW.width, VIEW.height);
  }

  function draw(app) {
    fit();
    regions.length = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#050409';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.x, view.dpr * view.y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, VIEW.height);
    ctx.clip();
    if (app.screen === 'title') drawTitle(app);
    else if (!app.run) drawTitle(app);
    else {
      drawWorld(app);
      drawMap(app);
      drawHud(app);
      if (app.screen === 'floorclear') drawFloorClear(app);
      else if (app.screen === 'ledger') drawLedger(app);
    }
    // the lantern's warm veil over everything, so the dark reads as dark
    const dark = ctx.createRadialGradient(640, 380, 220, 640, 420, 900);
    dark.addColorStop(0, 'rgba(0, 0, 0, 0)');
    dark.addColorStop(1, 'rgba(2, 2, 6, 0.55)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();
    return regions;
  }

  return { draw, toWorld, hits: regions };
}
