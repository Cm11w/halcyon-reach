// Halcyon Reach rendering: the star map, planet surfaces, HUD resource
// bars, the discovery log, banners, and every screen (title, how-to-play,
// chart, full log, refit choice, expedition end). All art is drawn with
// canvas gradients and shapes — no image files, no network.
import { CONTROLS, MISSION, ROVER, SHIP, STAR, VIEW } from './config.js';
import { MODE_OVER, MODE_REFIT, MODE_ROVER } from './world.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const INK = '#eaf2ff';
const DIM = '#9db4d4';
const GOLD = '#ffe9a8';
const CYAN = '#8ae8ff';
const PANEL = 'rgba(8,14,30,0.82)';
const LINE = 'rgba(140,180,240,0.45)';

function stars(seed, n, spread) {
  const r = makeRandom(seed);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ x: (r() - 0.5) * spread, y: (r() - 0.5) * spread, s: r() * 1.8 + 0.4, tw: r() * 6.28 });
  return out;
}
const STARFIELD = stars(4242, 420, 3200);
const NEBULA = stars(99, 26, 2600);

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL; ctx.strokeStyle = LINE; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
}
function bar(ctx, x, y, w, label, value, max, color) {
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = INK; ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 14);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x + 74, y + 2, w, 13);
  ctx.fillStyle = color; ctx.fillRect(x + 74, y + 2, Math.max(0, Math.min(w, (value / max) * w)), 13);
  ctx.fillStyle = INK; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(String(Math.round(value)), x + 82 + w, y + 14);
}
function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lh); lines++; line = word;
      if (lines >= maxLines) return lines;
    } else line = test;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lh); lines++; }
  return lines;
}

function drawPlanet(ctx, w, sx, sy, scale, t) {
  const r = w.radius * scale;
  const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.15, sx, sy, r * 1.15);
  g.addColorStop(0, w.colors[0]); g.addColorStop(0.55, w.colors[1]); g.addColorStop(1, w.colors[2]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.fill();
  // surface detail: bands, spots, polar cap — seeded by name so it is stable
  ctx.save();
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.clip();
  const pr = makeRandom(w.name.length * 131 + w.orbit);
  ctx.globalAlpha = 0.28; ctx.fillStyle = w.colors[2];
  for (let i = 0; i < 4; i++) ctx.fillRect(sx - r, sy - r + (i * 0.5 + pr() * 0.2) * r, r * 2, r * (0.1 + pr() * 0.12));
  ctx.globalAlpha = 0.35; ctx.fillStyle = w.colors[0];
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(sx + (pr() - 0.5) * r * 1.3, sy + (pr() - 0.5) * r * 1.3, r * (0.08 + pr() * 0.16), 0, 6.283); ctx.fill(); }
  ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(sx, sy - r * 0.82, r * 0.5, r * 0.2, 0, 0, 6.283); ctx.fill();
  ctx.restore();
  if (w.name === 'HALO') {
    ctx.strokeStyle = 'rgba(255,233,168,0.75)'; ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath(); ctx.ellipse(sx, sy, r * 1.55, r * 0.42, -0.25, 0, 6.283); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,233,168,0.35)';
    ctx.beginPath(); ctx.ellipse(sx, sy, r * 1.85, r * 0.52, -0.25, 0, 6.283); ctx.stroke();
  }
  // status ring: gold = charted, cyan pulse = scanned, dim = unknown
  ctx.lineWidth = 2.5;
  if (w.charted) { ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.arc(sx, sy, r + 6, 0, 6.283); ctx.stroke(); }
  else if (w.scanned) { ctx.strokeStyle = CYAN; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(sx, sy, r + 6 + Math.sin(t * 3) * 2, 0, 6.283); ctx.stroke(); ctx.setLineDash([]); }
  ctx.font = 'bold ' + Math.max(13, Math.min(19, r * 0.62)) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillStyle = INK;
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 5;
  ctx.fillText(w.name, sx, sy + r + 22);
  ctx.shadowBlur = 0;
  ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = w.charted ? GOLD : DIM;
  ctx.fillText(w.charted ? '✓ CHARTED · ' + w.samplesGot + ' samples' : w.scanned ? 'SCANNED · land with E' : '??? unscanned', sx, sy + r + 38);
}

function drawShip(ctx, x, y, angle, t, invuln) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  if (invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#ffb36b';
  ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, 9); ctx.lineTo(-5, 0); ctx.lineTo(-10, -9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(5, 0, 4.5, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#d95f2e';
  ctx.beginPath(); ctx.moveTo(-6, 7); ctx.lineTo(-14, 14); ctx.lineTo(-9, 3); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(-14, -14); ctx.lineTo(-9, -3); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawOrbit(ctx, state, cam, backdrop) {
  const W = VIEW.width, H = VIEW.height;
  const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 900);
  g.addColorStop(0, '#0a1230'); g.addColorStop(0.5, '#060a1c'); g.addColorStop(1, '#03050f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const toX = (wx) => (wx - cam.x) * cam.zoom + W / 2;
  const toY = (wy) => (wy - cam.y) * cam.zoom + H / 2;
  // nebula wash
  for (const n of NEBULA) {
    const x = toX(n.x * 0.4), y = toY(n.y * 0.4);
    const ng = ctx.createRadialGradient(x, y, 4, x, y, 130 * cam.zoom + 40);
    ng.addColorStop(0, 'rgba(90,70,180,0.10)'); ng.addColorStop(1, 'rgba(90,70,180,0)');
    ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(x, y, 130 * cam.zoom + 40, 0, 6.283); ctx.fill();
  }
  ctx.fillStyle = '#cfe2ff';
  for (const s of STARFIELD) {
    const x = toX(s.x), y = toY(s.y);
    if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(state.t * 1.7 + s.tw);
    ctx.fillRect(x, y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
  // orbit rings
  ctx.strokeStyle = 'rgba(140,180,240,0.16)'; ctx.lineWidth = 1;
  for (const w of state.worlds) { ctx.beginPath(); ctx.arc(toX(0), toY(0), w.orbit * cam.zoom, 0, 6.283); ctx.stroke(); }
  // star
  const sx = toX(STAR.x), sy = toY(STAR.y), sr = STAR.radius * cam.zoom;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, sr * 3.4);
  sg.addColorStop(0, 'rgba(255,240,190,0.95)'); sg.addColorStop(0.25, 'rgba(255,190,90,0.55)'); sg.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, sr * 3.4, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.283); ctx.fill();
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText('★ ' + STAR.name, sx, sy + sr + 22);
  // rocks
  for (const rock of state.rocks) {
    const x = toX(rock.x), y = toY(rock.y);
    if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rock.rot);
    ctx.fillStyle = '#8a7a68'; ctx.strokeStyle = '#5e5040'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    const rr = makeRandom(Math.floor(rock.seed * 1e6));
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, d = rock.radius * cam.zoom * (0.7 + rr() * 0.5); const px = Math.cos(a) * d, py = Math.sin(a) * d; i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  // anomalies + depots + home
  ctx.textAlign = 'center';
  for (const a of state.anomalies) {
    const x = toX(a.pos.x), y = toY(a.pos.y);
    ctx.save(); ctx.translate(x, y); ctx.rotate(state.t * 0.8);
    ctx.strokeStyle = a.done ? 'rgba(160,160,180,0.4)' : '#d9b8ff'; ctx.lineWidth = 2;
    ctx.strokeRect(-9, -9, 18, 18); ctx.restore();
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = a.done ? DIM : '#d9b8ff';
    ctx.fillText(a.done ? '✓ ' + a.name : '◆ ' + a.name, x, y + 26);
  }
  for (const d of state.depots) {
    const x = toX(d.pos.x), y = toY(d.pos.y);
    ctx.fillStyle = '#2b7fc4'; ctx.strokeStyle = CYAN; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x - 13, y - 13, 26, 26, 5); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 14px system-ui, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('⛽', x, y + 5);
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = CYAN; ctx.fillText(d.name, x, y + 28);
  }
  {
    const x = toX(state.home.pos.x), y = toY(state.home.pos.y);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 20, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 30 + Math.sin(state.t * 2.4) * 3, 0, 6.283); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillText('⌂', x, y + 6);
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillText('HOME DOCK', x, y + 48);
  }
  // course line to clicked target
  if (state.target) {
    ctx.strokeStyle = 'rgba(138,232,255,0.6)'; ctx.setLineDash([7, 6]); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(toX(state.ship.x), toY(state.ship.y)); ctx.lineTo(toX(state.target.x), toY(state.target.y)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = CYAN; ctx.beginPath(); ctx.arc(toX(state.target.x), toY(state.target.y), 9, 0, 6.283); ctx.stroke();
  }
  for (const w of state.worlds) drawPlanet(ctx, w, toX(w.pos.x), toY(w.pos.y), cam.zoom, state.t);
  // scan ring
  if (state.scanTarget && state.scanT > 0) {
    const w = state.scanTarget;
    ctx.strokeStyle = CYAN; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(toX(w.pos.x), toY(w.pos.y), w.radius * cam.zoom + 14, -Math.PI / 2, -Math.PI / 2 + (state.scanT / SHIP.scanSeconds) * 6.283); ctx.stroke();
    ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = CYAN; ctx.textAlign = 'center';
    ctx.fillText('SCANNING ' + w.name + '…', toX(w.pos.x), toY(w.pos.y) - w.radius * cam.zoom - 22);
  }
  // particles + ship (skipped on the title backdrop, where text owns the centre)
  if (!backdrop) {
    for (const p of state.particles) { if (p.surf) continue; ctx.globalAlpha = Math.min(1, p.t * 2); ctx.fillStyle = p.color; ctx.fillRect(toX(p.x) - 2, toY(p.y) - 2, 4, 4); }
    ctx.globalAlpha = 1;
    drawShip(ctx, toX(state.ship.x), toY(state.ship.y), state.ship.angle, state.t, state.ship.invuln);
  }
  // off-screen arrows to uncharted worlds
  ctx.font = 'bold 12px system-ui, sans-serif';
  for (const w of state.worlds) {
    if (backdrop || w.charted) continue;
    const x = toX(w.pos.x), y = toY(w.pos.y);
    if (x > 30 && x < W - 30 && y > 90 && y < H - 130) continue;
    const cx = Math.max(40, Math.min(W - 40, x));
    let cy = Math.max(152, Math.min(H - 168, y));
    if (cy < 168 && (cx < 400 || cx > W - 370)) cy = 168; // keep arrows clear of the HUD panels
    const ang = Math.atan2(y - cy, x - cx);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.fillStyle = w.scanned ? CYAN : GOLD;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, 6); ctx.lineTo(-7, -6); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = w.scanned ? CYAN : GOLD; ctx.textAlign = 'center';
    ctx.fillText(w.name, cx, cy + 22);
  }
  return { toX, toY };
}

function drawSurface(ctx, state) {
  const W = VIEW.width, H = VIEW.height;
  const surf = state.surface, w = surf.world, r = state.rover;
  const camX = Math.max(-260, Math.min(260, r.x)), camY = Math.max(-120, Math.min(120, r.y));
  const toX = (x) => x - camX + W / 2, toY = (y) => y - camY + H / 2;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, w.surface[0]); g.addColorStop(0.55, w.surface[1]); g.addColorStop(1, w.surface[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // ground texture: speckles + craters
  const gr = makeRandom(w.surfaceSeed % 100000);
  ctx.globalAlpha = 0.16; ctx.fillStyle = '#000';
  for (let i = 0; i < 130; i++) ctx.fillRect(toX((gr() - 0.5) * 1150), toY((gr() - 0.5) * 700), 3 + gr() * 8, 2 + gr() * 4);
  ctx.globalAlpha = 1;
  // rock clusters and terrain patches so the surface never reads as flat
  const rk = makeRandom((w.surfaceSeed % 77777) + 5);
  for (let i = 0; i < 26; i++) {
    const x = toX((rk() - 0.5) * 1120), y = toY((rk() - 0.5) * 680);
    const s = 5 + rk() * 13;
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath(); ctx.ellipse(x + 3, y + s * 0.5, s * 1.2, s * 0.4, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = w.surface[2];
    ctx.beginPath(); ctx.moveTo(x - s, y + s * 0.4); ctx.lineTo(x - s * 0.3, y - s * 0.7); ctx.lineTo(x + s * 0.5, y - s * 0.4); ctx.lineTo(x + s, y + s * 0.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.moveTo(x - s * 0.3, y - s * 0.7); ctx.lineTo(x + s * 0.5, y - s * 0.4); ctx.lineTo(x + s * 0.1, y); ctx.closePath(); ctx.fill();
  }
  for (const c of surf.craters) {
    const x = toX(c.x), y = toY(c.y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y, c.r, c.r * 0.62, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 3, c.r, c.r * 0.62, 0, Math.PI, 6.283); ctx.stroke();
  }
  // horizon sky band with the star and the ship in orbit
  ctx.fillStyle = 'rgba(5,8,20,0.92)'; ctx.fillRect(0, 0, W, 86);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(W - 150, 40, 17, 0, 6.283); ctx.fill();
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = GOLD; ctx.textAlign = 'center';
  ctx.fillText('★ VESPER', W - 150, 74);
  drawShip(ctx, 170, 40, 0.3, state.t, 0);
  ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = CYAN;
  ctx.fillText('SSV HALCYON IN ORBIT', 170, 74);
  ctx.font = 'bold 24px system-ui, sans-serif'; ctx.fillStyle = INK;
  ctx.fillText('SURFACE — ' + w.name + ' · ' + w.kind.toUpperCase(), W / 2, 38);
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('Samples ' + w.samplesGot + '/' + ROVER.needPerWorld + ' needed · hold E on a glowing node · return to the lander', W / 2, 64);
  // lander
  const lx = toX(surf.lander.x), ly = toY(surf.lander.y);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(lx, ly, 34 + Math.sin(state.t * 2.6) * 3, 0, 6.283); ctx.stroke();
  ctx.fillStyle = '#eaf2ff';
  ctx.beginPath(); ctx.moveTo(lx, ly - 22); ctx.lineTo(lx + 16, ly + 12); ctx.lineTo(lx - 16, ly + 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d95f2e'; ctx.fillRect(lx - 4, ly - 4, 8, 10);
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillStyle = GOLD; ctx.fillText('LANDER — E / Q TO LIFT OFF', lx, ly + 52);
  // nodes
  for (const n of surf.nodes) {
    const x = toX(n.x), y = toY(n.y);
    if (n.got) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 13, 0, 6.283); ctx.stroke();
      ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillText('✓ ' + n.kind, x, y + 28);
      continue;
    }
    const pulse = 1 + Math.sin(state.t * 3.4 + n.seed * 9) * 0.14;
    const ng = ctx.createRadialGradient(x, y, 2, x, y, 34 * pulse);
    ng.addColorStop(0, 'rgba(255,240,180,0.95)'); ng.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(x, y, 34 * pulse, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.save(); ctx.translate(x, y); ctx.rotate(state.t * 1.2 + n.seed * 6);
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 0); ctx.lineTo(0, 13); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 4;
    ctx.fillText(n.kind.toUpperCase() + ' — HOLD E', x, y + 32);
    ctx.shadowBlur = 0;
    if (r.collectT > 0 && Math.hypot(n.x - r.x, n.y - r.y) < ROVER.collectRange) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + (r.collectT / ROVER.collectSeconds) * 6.283); ctx.stroke();
    }
  }
  // dust devils
  for (const d of surf.devils) {
    const x = toX(d.x), y = toY(d.y);
    ctx.strokeStyle = 'rgba(255,190,120,0.85)'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y - i * 9, 16 - i * 3.5, state.t * 5 + i, state.t * 5 + i + 4.2); ctx.stroke(); }
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#ffd9a0'; ctx.fillText('DUST DEVIL', x, y + 24);
  }
  for (const p of state.particles) { if (!p.surf) continue; ctx.globalAlpha = Math.min(1, p.t * 2); ctx.fillStyle = p.color; ctx.fillRect(toX(p.x) - 2, toY(p.y) - 2, 4, 4); }
  ctx.globalAlpha = 1;
  // rover — drawn large and bright so it reads at a glance in screenshots
  const rx = toX(r.x), ry = toY(r.y);
  ctx.save(); ctx.translate(rx, ry);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 20, 30, 9, 0, 0, 6.283); ctx.fill();
  ctx.rotate(r.angle); ctx.scale(1.55, 1.55);
  if (r.invuln > 0 && Math.floor(state.t * 14) % 2 === 0) ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#2e4a7d'; ctx.beginPath(); ctx.roundRect(-15, -10, 30, 20, 5); ctx.fill();
  ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#0a0f1e';
  ctx.beginPath(); ctx.arc(-10, 11, 5.5, 0, 6.283); ctx.arc(10, 11, 5.5, 0, 6.283); ctx.arc(-10, -11, 5.5, 0, 6.283); ctx.arc(10, -11, 5.5, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#8ae8ff'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(-10, 11, 5.5, 0, 6.283); ctx.arc(10, 11, 5.5, 0, 6.283); ctx.arc(-10, -11, 5.5, 0, 6.283); ctx.arc(10, -11, 5.5, 0, 6.283); ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(4, -3, 10, 6);
  ctx.fillStyle = '#ffb36b'; ctx.fillRect(-13, -6, 7, 12);
  ctx.strokeStyle = '#eaf2ff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -16); ctx.stroke();
  ctx.fillStyle = '#ff8a7a'; ctx.beginPath(); ctx.arc(-6, -18, 3, 0, 6.283); ctx.fill();
  ctx.restore();
  ctx.font = 'bold 14px system-ui, sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 5;
  ctx.fillText('ROVER “PATIENCE”', rx, ry - 34);
  ctx.shadowBlur = 0;
  return { toX, toY };
}

function drawHud(ctx, state, ui) {
  const W = VIEW.width, H = VIEW.height;
  // top-left resources
  panel(ctx, 14, 12, 352, 118);
  ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillStyle = GOLD; ctx.textAlign = 'left';
  ctx.fillText('SSV HALCYON', 26, 36);
  ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = DIM;
  ctx.fillText(state.mode === MODE_ROVER ? 'rover on ' + state.surface.world.name : 'in the Vesper system', 26, 53);
  if (state.mode === MODE_ROVER) {
    bar(ctx, 26, 62, 190, 'BATTERY', state.rover.battery, ROVER.batteryMax, state.rover.battery < 25 ? '#ff8a7a' : '#a8e063');
    bar(ctx, 26, 88, 190, 'SAMPLES', state.surface.world.samplesGot, ROVER.needPerWorld, GOLD);
  } else {
    bar(ctx, 26, 62, 190, 'FUEL', state.fuel, state.fuelMax, state.fuel < 22 ? '#ff8a7a' : '#54c8ff');
    bar(ctx, 26, 88, 190, 'HULL', state.hull, state.hullMax, state.hull < 30 ? '#ff8a7a' : '#7ee8a2');
  }
  // top-right objective + clock
  panel(ctx, W - 330, 12, 316, 118);
  ctx.textAlign = 'right';
  ctx.font = 'bold 22px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('WORLDS ' + state.charted + '/' + MISSION.worldsToChart, W - 30, 42);
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = INK;
  const solLeft = Math.max(0, (MISSION.sols - state.sol) * MISSION.solSeconds + (MISSION.solSeconds - state.solT));
  ctx.fillText('SOL ' + Math.min(state.sol, MISSION.sols) + '/' + MISSION.sols + ' · ' + Math.floor(solLeft / 60) + ':' + String(Math.floor(solLeft % 60)).padStart(2, '0') + ' LEFT', W - 30, 66);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = CYAN;
  ctx.fillText('DATA ' + state.data + ' · SAMPLES ' + state.samples + ' · ANOMALIES ' + state.stats.anomalies + '/3', W - 30, 88);
  ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = DIM;
  ctx.fillText(state.charted >= MISSION.worldsToChart ? 'Objective: dock at HOME DOCK ⌂' : 'Objective: scan a world, land, gather 2 samples', W - 30, 110);
  ctx.textAlign = 'left';
  // sol progress ticks
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(W - 314, 116, 284, 5);
  ctx.fillStyle = GOLD; ctx.fillRect(W - 314, 116, 284 * Math.min(1, ((state.sol - 1) * MISSION.solSeconds + state.solT) / (MISSION.sols * MISSION.solSeconds)), 5);
  // discovery log, bottom-left
  panel(ctx, 14, H - 148, 640, 134);
  ctx.font = 'bold 14px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('DISCOVERY LOG — press J for the full log', 26, H - 124);
  ctx.font = '13.5px system-ui, sans-serif'; ctx.fillStyle = INK;
  const recent = state.log.slice(-3);
  let y = H - 102;
  for (const entry of recent) {
    ctx.fillStyle = CYAN; ctx.fillText('Sol ' + entry.sol, 26, y);
    ctx.fillStyle = INK;
    const used = wrapText(ctx, entry.text, 78, y, 556, 17, 2);
    y += Math.max(1, used) * 17 + 4;
    if (y > H - 24) break;
  }
  // contextual prompt, bottom centre-right
  panel(ctx, W - 430, H - 148, 416, 134);
  ctx.font = 'bold 14px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('NEXT ACTION', W - 414, H - 124);
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = INK;
  wrapText(ctx, ui.prompt, W - 414, H - 100, 384, 20, 3);
  ctx.font = '12.5px system-ui, sans-serif'; ctx.fillStyle = DIM;
  ctx.fillText('WASD thrust · Shift boost · Space brake · E action', W - 414, H - 38);
  ctx.fillText('Mouse: hold = thrust to cursor · click world = course', W - 414, H - 20);
  // banner
  if (state.banner) {
    const a = Math.min(1, state.banner.t / 0.5);
    ctx.globalAlpha = a;
    panel(ctx, W / 2 - 320, 150, 640, 86);
    ctx.textAlign = 'center';
    ctx.font = 'bold 27px system-ui, sans-serif'; ctx.fillStyle = GOLD;
    ctx.fillText(state.banner.text, W / 2, 190);
    ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = INK;
    ctx.fillText(state.banner.sub, W / 2, 216);
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }
  // floaters
  ctx.textAlign = 'center'; ctx.font = 'bold 16px system-ui, sans-serif';
  for (const f of state.floaters) {
    const p = ui.project(f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.t);
    ctx.fillStyle = f.color;
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4;
    ctx.fillText(f.text, p.x, p.y);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
  if (ui.paused) {
    ctx.fillStyle = 'rgba(3,5,15,0.72)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.font = 'bold 44px system-ui, sans-serif'; ctx.fillStyle = INK;
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '17px system-ui, sans-serif'; ctx.fillStyle = DIM;
    ctx.fillText('P to resume · R to restart the expedition', W / 2, H / 2 + 36);
    ctx.textAlign = 'left';
  }
}

function drawChart(ctx, state) {
  const W = VIEW.width, H = VIEW.height;
  ctx.fillStyle = 'rgba(3,5,15,0.88)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 190, 60, 900, 680);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('STAR CHART — THE VESPER SYSTEM', W / 2, 108);
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = DIM;
  ctx.fillText('Gold ring = charted · dashed cyan = scanned, ready to land · M or Esc to close', W / 2, 134);
  const cx = W / 2, cy = 420, scale = 0.21;
  ctx.strokeStyle = 'rgba(140,180,240,0.25)';
  for (const w of state.worlds) { ctx.beginPath(); ctx.arc(cx, cy, w.orbit * scale, 0, 6.283); ctx.stroke(); }
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 6.283); ctx.fill();
  ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillStyle = GOLD; ctx.fillText('VESPER', cx, cy + 30);
  for (const w of state.worlds) {
    const x = cx + w.pos.x * scale, y = cy + w.pos.y * scale;
    ctx.fillStyle = w.colors[1]; ctx.beginPath(); ctx.arc(x, y, 10, 0, 6.283); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = w.charted ? GOLD : w.scanned ? CYAN : 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(x, y, 14, 0, 6.283); ctx.stroke();
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillStyle = INK; ctx.fillText(w.name, x, y + 28);
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = w.charted ? GOLD : DIM;
    ctx.fillText(w.charted ? '✓ charted' : w.scanned ? 'scanned · ' + w.samplesGot + '/2 samples' : 'unscanned', x, y + 42);
  }
  ctx.fillStyle = GOLD; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('⌂', cx + state.home.pos.x * scale, cy + state.home.pos.y * scale + 5);
  ctx.font = '11px system-ui, sans-serif'; ctx.fillText('HOME', cx + state.home.pos.x * scale, cy + state.home.pos.y * scale + 20);
  ctx.fillStyle = CYAN; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('▲ YOU', cx + state.ship.x * scale, cy + state.ship.y * scale - 10);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + state.ship.x * scale, cy + state.ship.y * scale, 4, 0, 6.283); ctx.fill();
  ctx.textAlign = 'left';
}

function drawFullLog(ctx, state) {
  const W = VIEW.width, H = VIEW.height;
  ctx.fillStyle = 'rgba(3,5,15,0.9)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 150, 50, 980, 700);
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('DISCOVERY LOG — SSV HALCYON', W / 2, 96);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = DIM;
  ctx.fillText('Every find of the expedition, in order · J or Esc to close', W / 2, 120);
  ctx.textAlign = 'left'; ctx.font = '14px system-ui, sans-serif';
  let y = 152;
  for (const entry of state.log.slice(-16)) {
    ctx.fillStyle = CYAN; ctx.fillText('Sol ' + entry.sol, 180, y);
    ctx.fillStyle = INK;
    const used = wrapText(ctx, entry.text, 236, y, 860, 18, 2);
    y += Math.max(1, used) * 18 + 7;
    if (y > 720) break;
  }
}

function drawRefit(ctx, state) {
  const W = VIEW.width, H = VIEW.height;
  ctx.fillStyle = 'rgba(3,5,15,0.78)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('REFIT BAY — CHOOSE ONE UPGRADE', W / 2, 190);
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = INK;
  ctx.fillText(state.charted + ' worlds charted. The engineers can fit one system before the next leg. Press 1, 2 or 3 — or click.', W / 2, 222);
  state.refitChoices.forEach((c, i) => {
    const x = 190 + i * 310, y = 270, w = 280, h = 220;
    panel(ctx, x, y, w, h);
    ctx.font = 'bold 40px system-ui, sans-serif'; ctx.fillStyle = CYAN;
    ctx.fillText(String(i + 1), x + w / 2, y + 58);
    ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillStyle = GOLD;
    wrapText(ctx, c.name, x + 20, y + 102, w - 40, 24, 2);
    ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = INK;
    // centre the wrapped text manually by re-drawing with centre align
    ctx.textAlign = 'center';
    wrapText(ctx, c.text, x + w / 2, y + 160, w - 44, 20, 3);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center'; ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = DIM;
  ctx.fillText('Fuel ' + Math.round(state.fuel) + '/' + state.fuelMax + ' · Hull ' + Math.round(state.hull) + '/' + state.hullMax + ' · Sol ' + state.sol + '/' + MISSION.sols, W / 2, 540);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state, howto) {
  const W = VIEW.width, H = VIEW.height;
  drawOrbit(ctx, state, { x: 0, y: 0, zoom: 0.42 }, true);
  ctx.fillStyle = 'rgba(3,5,15,0.70)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillStyle = CYAN;
  ctx.fillText('A  S P A C E  E X P L O R A T I O N  G A M E', W / 2, 118);
  ctx.font = 'bold 84px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(80,160,255,0.6)'; ctx.shadowBlur = 26;
  ctx.fillText('HALCYON REACH', W / 2, 196);
  ctx.shadowBlur = 0;
  ctx.font = '21px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('Chart 8 worlds · land the rover · bring the crew home before Sol 10', W / 2, 234);
  ctx.font = '16.5px system-ui, sans-serif'; ctx.fillStyle = INK;
  wrapText(ctx, 'Fly the survey ship SSV Halcyon across the Vesper system. Scan each world from orbit, land the rover “Patience” to gather samples, refit as you go — and dock home with a finished chart.', W / 2, 268, 820, 23, 3);
  if (!howto) {
    // buttons
    const btn = (y, label, sub) => {
      panel(ctx, W / 2 - 210, y, 420, 62);
      ctx.font = 'bold 22px system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(label, W / 2, y + 30);
      ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = DIM;
      ctx.fillText(sub, W / 2, y + 50);
    };
    btn(360, '▶  LAUNCH EXPEDITION', 'Enter or click — the chart starts empty');
    btn(436, 'HOW TO PLAY', 'H or click — controls, resources, win & lose');
    ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = DIM;
    ctx.fillText('Keyboard + mouse · works fully offline · sound: WebAudio synth (V to mute)', W / 2, 548);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Fuel and hull are decisions. Asteroid belts bite. Gravity slingshots are free speed.', W / 2, 572);
  } else {
    panel(ctx, W / 2 - 440, 330, 880, 330);
    ctx.textAlign = 'left';
    ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillStyle = GOLD;
    ctx.fillText('HOW TO PLAY', W / 2 - 410, 368);
    ctx.font = '15.5px system-ui, sans-serif'; ctx.fillStyle = INK;
    const lines = [
      '1 · FLY — WASD/arrows thrust, Shift boost, Space brake. Hold the mouse to thrust toward the cursor; click a world to set a course line.',
      '2 · SCAN — fly close to a world and hold E until the ring fills (+40 data). Scanned worlds glow dashed cyan.',
      '3 · LAND — press E again at a scanned world. Drive the rover with WASD, hold E on glowing sample nodes. Two samples chart the world.',
      '4 · RETURN — drive back to the lander and press E (or Q anywhere). Watch the rover battery; dust devils drain it.',
      '5 · REFIT — after worlds 2, 4 and 6, pick 1 of 3 upgrades. Dock at depots or Home Dock (hold E) to refuel and patch hull.',
      'WIN — chart all 8 worlds and dock at Home Dock before Sol 10 ends.  LOSE — hull reaches 0, you strand with dry tanks, or Sol 10 runs out.',
      'Extras: skim the 3 anomaly sites for bonus data · slingshot past planets for free speed · M chart · J full log · P pause · R restart.',
    ];
    let y = 398;
    for (const line of lines) { const used = wrapText(ctx, line, W / 2 - 410, y, 820, 20, 2); y += Math.max(1, used) * 20 + 8; }
    ctx.textAlign = 'center'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillStyle = CYAN;
    ctx.fillText('▶  LAUNCH EXPEDITION — Enter or click here', W / 2, 636);
  }
  ctx.textAlign = 'left';
}

function drawOver(ctx, state) {
  const W = VIEW.width, H = VIEW.height;
  drawOrbit(ctx, state, { x: state.ship.x, y: state.ship.y, zoom: 0.5 });
  ctx.fillStyle = 'rgba(3,5,15,0.72)'; ctx.fillRect(0, 0, W, H);
  const win = state.over.win;
  panel(ctx, W / 2 - 460, 90, 920, 620);
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillStyle = CYAN;
  ctx.fillText(win ? 'EXPEDITION COMPLETE' : 'EXPEDITION ENDED', W / 2, 142);
  ctx.font = 'bold 52px system-ui, sans-serif'; ctx.fillStyle = win ? GOLD : '#ff8a7a';
  ctx.fillText(win ? 'THE CHART IS WHOLE' : 'THE CHART STAYS OPEN', W / 2, 196);
  ctx.font = '16.5px system-ui, sans-serif'; ctx.fillStyle = INK;
  wrapText(ctx, state.over.reason, W / 2, 230, 820, 22, 3);
  // stats grid
  const stats = [
    ['WORLDS CHARTED', state.charted + ' / ' + MISSION.worldsToChart],
    ['EXPEDITION GRADE', win ? state.over.grade : '—'],
    ['DATA BANKED', String(state.data)],
    ['SAMPLES GATHERED', String(state.samples)],
    ['ANOMALIES LOGGED', state.stats.anomalies + ' / 3'],
    ['SLINGSHOTS FLOWN', String(state.stats.slingshots)],
    ['LANDINGS', String(state.stats.landings)],
    ['FINISHED ON', 'Sol ' + Math.min(state.sol, MISSION.sols) + ' of ' + MISSION.sols],
    ['HULL REMAINING', Math.max(0, Math.round(state.hull)) + ' / ' + state.hullMax],
  ];
  ctx.font = 'bold 15px system-ui, sans-serif';
  stats.forEach(([label, value], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = W / 2 - 300 + col * 300, y = 318 + row * 64;
    ctx.fillStyle = DIM; ctx.font = '12px system-ui, sans-serif'; ctx.fillText(label, x, y);
    ctx.fillStyle = GOLD; ctx.font = 'bold 26px system-ui, sans-serif'; ctx.fillText(value, x, y + 30);
  });
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('FROM THE DISCOVERY LOG', W / 2, 532);
  ctx.font = '13.5px system-ui, sans-serif'; ctx.fillStyle = INK; ctx.textAlign = 'left';
  let y = 556;
  for (const entry of state.log.slice(-3)) {
    ctx.fillStyle = CYAN; ctx.fillText('Sol ' + entry.sol, W / 2 - 410, y);
    ctx.fillStyle = INK;
    const used = wrapText(ctx, entry.text, W / 2 - 356, y, 780, 17, 2);
    y += Math.max(1, used) * 17 + 4;
    if (y > 660) break;
  }
  ctx.textAlign = 'center'; ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillStyle = CYAN;
  ctx.fillText('↻  FLY A NEW EXPEDITION — R or click', W / 2, 688);
  ctx.textAlign = 'left';
}

export function render(ctx, state, ui) {
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake * 9;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  if (ui.screen === SCREEN_TITLE || ui.screen === SCREEN_HOWTO) {
    drawTitle(ctx, state, ui.screen === SCREEN_HOWTO);
    ctx.restore(); return;
  }
  if (ui.screen === SCREEN_OVER || state.mode === MODE_OVER) {
    drawOver(ctx, state);
    ctx.restore(); return;
  }
  let proj;
  if (state.mode === MODE_ROVER) proj = drawSurface(ctx, state);
  else proj = drawOrbit(ctx, state, ui.cam);
  ui.project = (x, y) => ({ x: proj.toX(x), y: proj.toY(y) });
  drawHud(ctx, state, ui);
  if (state.mode === MODE_REFIT) drawRefit(ctx, state);
  if (ui.chart) drawChart(ctx, state);
  if (ui.fullLog) drawFullLog(ctx, state);
  ctx.restore();
}
