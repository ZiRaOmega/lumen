// Procedural art for the labyrinth: the walls and floors, the lantern-bearer, the sigils, the wisps,
// the sconces and the door. Every shape is drawn from code; nothing is loaded.
import { PALETTE } from './config.js';

const INK = '#0a0910';

function outlined(ctx, size, weight = 0.05) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = size * weight;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

export function drawFlame(ctx, x, y, size, clock, tint = PALETTE.flame) {
  const flicker = 1 + Math.sin(clock * 9 + x) * 0.08 + Math.sin(clock * 23 + y) * 0.04;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 3.2);
  glow.addColorStop(0, 'rgba(255, 196, 107, 0.5)');
  glow.addColorStop(0.4, 'rgba(255, 150, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, size * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y - size * 2.1 * flicker);
  ctx.bezierCurveTo(x + size * 1.1, y - size * 0.6, x + size * 0.9, y + size * 0.5, x, y + size * 0.6);
  ctx.bezierCurveTo(x - size * 0.9, y + size * 0.5, x - size * 1.1, y - size * 0.6, x, y - size * 2.1 * flicker);
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y - size * 1.1 * flicker);
  ctx.bezierCurveTo(x + size * 0.5, y - size * 0.3, x + size * 0.4, y + size * 0.3, x, y + size * 0.35);
  ctx.bezierCurveTo(x - size * 0.4, y + size * 0.3, x - size * 0.5, y - size * 0.3, x, y - size * 1.1 * flicker);
  ctx.fillStyle = '#fff4cf';
  ctx.fill();
}

/** The lantern-bearer from above: a hooded figure, its cloak trailing, and the lantern it holds out. */
export function drawBearer(ctx, x, y, size, clock, facing, walking) {
  const bob = walking ? Math.sin(clock * 20) * size * 0.04 : 0;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 1.7);
  glow.addColorStop(0, 'rgba(255, 214, 150, 0.6)');
  glow.addColorStop(0.35, 'rgba(255, 196, 107, 0.24)');
  glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, size * 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(facing === 1 ? Math.PI / 2 : facing === 2 ? Math.PI : facing === 3 ? -Math.PI / 2 : 0);
  outlined(ctx, size, 0.08);
  // the cloak: broad at the hem, a hood on top, seen from above
  const cloak = ctx.createLinearGradient(0, -size * 0.6, 0, size * 0.8);
  cloak.addColorStop(0, '#4fc0d6');
  cloak.addColorStop(1, '#0f3d4d');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.72);
  ctx.quadraticCurveTo(size * 0.52, -size * 0.4, size * 0.4, size * 0.5);
  ctx.quadraticCurveTo(0, size * 0.92, -size * 0.4, size * 0.5);
  ctx.quadraticCurveTo(-size * 0.52, -size * 0.4, 0, -size * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // shoulders, then the hood, then its dark opening with two lit eyes
  ctx.fillStyle = '#2f97ac';
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.3, size * 0.42, size * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1a6072';
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.42, size * 0.3, size * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#04141c';
  ctx.beginPath();
  ctx.ellipse(size * 0.06, -size * 0.44, size * 0.17, size * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8feff';
  ctx.beginPath();
  ctx.ellipse(size * 0.02, -size * 0.44, size * 0.035, size * 0.028, 0, 0, Math.PI * 2);
  ctx.ellipse(size * 0.12, -size * 0.44, size * 0.035, size * 0.028, 0, 0, Math.PI * 2);
  ctx.fill();
  // the arm and the lantern it holds out ahead
  ctx.strokeStyle = '#3fa8bd';
  ctx.lineWidth = size * 0.13;
  ctx.beginPath();
  ctx.moveTo(size * 0.2, -size * 0.22);
  ctx.lineTo(size * 0.56, -size * 0.34);
  ctx.stroke();
  ctx.fillStyle = '#241a10';
  ctx.fillRect(size * 0.5, -size * 0.52, size * 0.22, size * 0.24);
  ctx.strokeStyle = '#9b7a45';
  ctx.lineWidth = size * 0.035;
  ctx.strokeRect(size * 0.5, -size * 0.52, size * 0.22, size * 0.24);
  ctx.restore();
  const angle = facing === 1 ? Math.PI / 2 : facing === 2 ? Math.PI : facing === 3 ? -Math.PI / 2 : 0;
  drawFlame(ctx, x + Math.cos(angle) * size * 0.61, y + Math.sin(angle) * size * 0.61 - size * 0.34, size * 0.13, clock);
}

/** A sigil of the door: a warm teal mark on a dark disc, with the rune of the floor in it. */
export function drawSigil(ctx, x, y, size, clock, rune) {
  const pulse = 0.7 + Math.sin(clock * 3 + x) * 0.2;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 2.4);
  glow.addColorStop(0, `rgba(99, 236, 212, ${0.8 * pulse})`);
  glow.addColorStop(0.45, `rgba(99, 236, 212, ${0.22 * pulse})`);
  glow.addColorStop(1, 'rgba(99, 236, 212, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, size * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(clock * 0.35 + rune);
  outlined(ctx, size, 0.09);
  ctx.fillStyle = '#0e3d3f';
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = size * 0.1;
  ctx.stroke();
  // a four-pointed star with a dot: a mark, not a control
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  for (let point = 0; point < 8; point += 1) {
    const angle = (point / 8) * Math.PI * 2;
    const radius = point % 2 === 0 ? size * 0.62 : size * 0.26;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (point === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eafffd';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A wisp: a pale drifting flame with two cold eyes and a tail of smoke. */
export function drawWisp(ctx, x, y, size, clock, drift) {
  const wobble = Math.sin(clock * 2.4 + drift * 3) * size * 0.12;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 2.4);
  glow.addColorStop(0, 'rgba(150, 240, 255, 0.5)');
  glow.addColorStop(0.5, 'rgba(90, 200, 255, 0.18)');
  glow.addColorStop(1, 'rgba(80, 180, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, size * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x + wobble, y);
  outlined(ctx, size, 0.06);
  ctx.fillStyle = '#bfefff';
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.8, -size * 0.4, size * 0.6, size * 0.7, 0, size);
  ctx.bezierCurveTo(-size * 0.6, size * 0.7, -size * 0.8, -size * 0.4, 0, -size);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0a2430';
  ctx.beginPath();
  ctx.ellipse(-size * 0.22, -size * 0.1, size * 0.13, size * 0.19, 0, 0, Math.PI * 2);
  ctx.ellipse(size * 0.22, -size * 0.1, size * 0.13, size * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8ffff';
  ctx.beginPath();
  ctx.arc(-size * 0.22, -size * 0.16, size * 0.05, 0, Math.PI * 2);
  ctx.arc(size * 0.22, -size * 0.16, size * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The door out: a stone arch with the floor's sigil count cut into it, and light behind it. */
export function drawDoor(ctx, x, y, size, clock, sealed) {
  ctx.save();
  ctx.translate(x, y);
  outlined(ctx, size, 0.06);
  const stone = ctx.createLinearGradient(0, -size, 0, size);
  stone.addColorStop(0, '#7d6f82');
  stone.addColorStop(1, '#3a3444');
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(-size * 0.9, size);
  ctx.lineTo(-size * 0.9, -size * 0.2);
  ctx.arc(0, -size * 0.2, size * 0.9, Math.PI, 0);
  ctx.lineTo(size * 0.9, size);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const inner = sealed ? 'rgba(26, 14, 24, 0.96)' : 'rgba(255, 240, 190, 0.9)';
  if (!sealed) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.6);
    glow.addColorStop(0, 'rgba(255, 230, 160, 0.55)');
    glow.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (sealed) {
    // a bar of iron across the arch, and the sigil-glow it is waiting for
    ctx.fillStyle = 'rgba(255, 90, 110, 0.16)';
    ctx.beginPath();
    ctx.arc(0, -size * 0.1, size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.moveTo(-size * 0.62, size * 0.9);
  ctx.lineTo(-size * 0.62, -size * 0.18);
  ctx.arc(0, -size * 0.18, size * 0.62, Math.PI, 0);
  ctx.lineTo(size * 0.62, size * 0.9);
  ctx.closePath();
  ctx.fill();
  if (sealed) {
    ctx.strokeStyle = '#c9c2d6';
    ctx.lineWidth = size * 0.09;
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, size * 0.2);
    ctx.lineTo(size * 0.5, size * 0.2);
    ctx.stroke();
    ctx.fillStyle = '#ff5a6e';
    ctx.beginPath();
    ctx.arc(0, size * 0.2, size * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The compass at the corner of the map: a ring, and a needle that points the way the door lies. */
export function drawCompass(ctx, x, y, radius, bearing, clock) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 9, 16, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 196, 107, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let tick = 0; tick < 8; tick += 1) {
    const angle = (tick / 8) * Math.PI * 2;
    ctx.strokeStyle = tick % 2 ? 'rgba(255, 196, 107, 0.3)' : 'rgba(255, 196, 107, 0.6)';
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * radius * 0.78, Math.sin(angle) * radius * 0.78);
    ctx.lineTo(Math.cos(angle) * radius * 0.9, Math.sin(angle) * radius * 0.9);
    ctx.stroke();
  }
  ctx.rotate(bearing + Math.sin(clock * 2) * 0.04);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(radius * 0.66, 0);
  ctx.lineTo(-radius * 0.24, radius * 0.18);
  ctx.lineTo(-radius * 0.1, 0);
  ctx.lineTo(-radius * 0.24, -radius * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
