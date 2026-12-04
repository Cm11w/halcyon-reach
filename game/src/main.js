// Halcyon Reach entry point: canvas setup, the fixed-step loop, screen
// state (title / how-to / play / end), camera, contextual prompts, mouse
// course-setting, sound wiring, and the ?shot= screenshot scenes.
import { STEP, VIEW } from './config.js';
import { createWorld, EV, MODE_ORBIT, MODE_OVER, MODE_REFIT, MODE_ROVER } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render, SCREEN_HOWTO, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW.width * dpr);
  canvas.height = Math.round(VIEW.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const world = createWorld(seed);
const state = world.state;
const input = createInput(canvas, VIEW);
const audio = createAudio();

const ui = {
  screen: SCREEN_TITLE,
  paused: false, chart: false, fullLog: false,
  cam: { x: state.ship.x, y: state.ship.y, zoom: 0.62 },
  prompt: '', project: (x, y) => ({ x, y }),
};

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, world);
  ui.screen = staged.screen;
  ui.cam.x = state.ship.x; ui.cam.y = state.ship.y;
}

function nearestUncharted() {
  let best = null, bd = Infinity;
  for (const w of state.worlds) {
    if (w.charted) continue;
    const d = Math.hypot(w.pos.x - state.ship.x, w.pos.y - state.ship.y) - (w.scanned ? 500 : 0);
    if (d < bd) { bd = d; best = w; }
  }
  return best;
}

function computePrompt() {
  if (state.mode === MODE_ROVER) {
    const w = state.surface.world;
    const r = state.rover;
    const node = state.surface.nodes.find((n) => !n.got && Math.hypot(n.x - r.x, n.y - r.y) < 42);
    if (node) return 'Hold E to gather the ' + node.kind + ' (' + w.samplesGot + '/2 samples).';
    if (w.samplesGot >= 2) return 'Samples complete — drive back to the LANDER and press E to lift off and chart ' + w.name + '.';
    return 'Drive to a glowing sample node (' + w.samplesGot + '/2). Battery ' + Math.round(r.battery) + ' — the lander is marked gold. Q recalls the rover.';
  }
  if (state.mode === MODE_REFIT) return 'Choose a refit: press 1, 2 or 3, or click a card.';
  if (state.charted >= 8) return 'The chart is whole. Fly to HOME DOCK ⌂ and hold E to dock and finish the expedition.';
  const near = world.nearestWorld(260);
  if (near && near.world.scanned && !near.world.charted) return 'At ' + near.world.name + ': press E to land the rover and gather 2 samples.';
  if (state.scanTarget) return 'Hold E to scan ' + state.scanTarget.name + ' (' + state.scanTarget.kind + '). Keep the ship steady in range.';
  const next = nearestUncharted();
  if (state.fuel < 26) return 'Fuel is low. Dock at a depot ⛽ or Home Dock ⌂ (hold E) — press M for the chart.';
  if (next) {
    const d = Math.round(Math.hypot(next.pos.x - state.ship.x, next.pos.y - state.ship.y));
    return (next.scanned ? 'Land on ' : 'Fly to ') + next.name + ' (' + next.kind + ', ' + d + ' px away). Click it to set a course; gold arrows point the way.';
  }
  return 'Explore the Vesper system.';
}

function playEvents(events) {
  if (events & EV.SCAN_DONE) audio.scan();
  if (events & EV.SAMPLE) audio.sample();
  if (events & EV.CHARTED) audio.chart();
  if (events & EV.HIT) audio.hit();
  if (events & EV.SLINGSHOT) audio.slingshot();
  if (events & EV.DOCKED || events & EV.LANDED || events & EV.ROVER_BACK) audio.dock();
  if (events & EV.ANOMALY) audio.sample();
  if (events & EV.LOW_FUEL) audio.alarm();
  if (events & EV.WIN) audio.win();
  if (events & EV.LOSE) audio.lose();
}

function handleTaps() {
  for (const tap of input.takeTaps()) {
    audio.unlock();
    if (tap === 'v') { const m = audio.toggleMute(); status.textContent = m ? 'Sound off' : 'Sound on'; continue; }
    if (ui.screen === SCREEN_TITLE) {
      if (tap === 'enter' || tap === 'space') { ui.screen = SCREEN_PLAY; audio.click(); }
      else if (tap === 'h') { ui.screen = SCREEN_HOWTO; audio.click(); }
      continue;
    }
    if (ui.screen === SCREEN_HOWTO) {
      if (tap === 'enter' || tap === 'space' || tap === 'escape') { ui.screen = SCREEN_PLAY; audio.click(); }
      continue;
    }
    if (ui.screen === SCREEN_OVER || state.mode === MODE_OVER) {
      if (tap === 'r' || tap === 'enter') { world.reset(); ui.screen = SCREEN_PLAY; ui.paused = false; audio.click(); }
      continue;
    }
    if (tap === 'p') ui.paused = !ui.paused;
    else if (tap === 'm') { ui.chart = !ui.chart; ui.fullLog = false; }
    else if (tap === 'j') { ui.fullLog = !ui.fullLog; ui.chart = false; }
    else if (tap === 'escape') { ui.chart = false; ui.fullLog = false; }
    else if (tap === 'r') { world.reset(); ui.paused = false; ui.chart = false; ui.fullLog = false; }
    else if (state.mode === MODE_REFIT && ['1', '2', '3'].includes(tap)) {
      playEvents(world.applyRefit(Number(tap) - 1));
    }
  }
}

function handleClick() {
  const click = input.takeClick();
  if (!click) return;
  audio.unlock();
  if (ui.screen === SCREEN_TITLE) {
    if (click.y > 360 && click.y < 422) { ui.screen = SCREEN_PLAY; audio.click(); }
    else if (click.y > 436 && click.y < 498) { ui.screen = SCREEN_HOWTO; audio.click(); }
    return;
  }
  if (ui.screen === SCREEN_HOWTO) { ui.screen = SCREEN_PLAY; audio.click(); return; }
  if (ui.screen === SCREEN_OVER || state.mode === MODE_OVER) { world.reset(); ui.screen = SCREEN_PLAY; audio.click(); return; }
  if (state.mode === MODE_REFIT) {
    for (let i = 0; i < 3; i++) {
      const x = 190 + i * 310;
      if (click.x > x && click.x < x + 280 && click.y > 270 && click.y < 490) { playEvents(world.applyRefit(i)); return; }
    }
    return;
  }
  if (state.mode !== MODE_ORBIT) return;
  // click a world / depot / home to set a course
  const wx = (click.x - VIEW.width / 2) / ui.cam.zoom + ui.cam.x;
  const wy = (click.y - VIEW.height / 2) / ui.cam.zoom + ui.cam.y;
  let best = null, bd = 90 / ui.cam.zoom;
  const consider = (pos, label) => { const d = Math.hypot(pos.x - wx, pos.y - wy); if (d < bd) { bd = d; best = { x: pos.x, y: pos.y, label }; } };
  for (const w of state.worlds) consider(w.pos, w.name);
  for (const d of state.depots) consider(d.pos, d.name);
  consider(state.home.pos, 'HOME DOCK');
  state.target = best || { x: wx, y: wy, label: 'course point' };
  audio.click();
}

function frameInput() {
  const f = input.frame();
  // mouse thrust: hold to burn toward the cursor
  if (input.mouse.down && ui.screen === SCREEN_PLAY && state.mode === MODE_ORBIT) {
    const sx = (state.ship.x - ui.cam.x) * ui.cam.zoom + VIEW.width / 2;
    const sy = (state.ship.y - ui.cam.y) * ui.cam.zoom + VIEW.height / 2;
    const dx = input.mouse.x - sx, dy = input.mouse.y - sy;
    const d = Math.hypot(dx, dy);
    if (d > 24) { f.tx = dx / d; f.ty = dy / d; }
  }
  if (state.mode === MODE_REFIT) return { tx: 0, ty: 0, action: false };
  return f;
}

let last = performance.now(), acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dtMs = Math.min(100, now - last); last = now;
  handleTaps(); handleClick();
  if (ui.screen === SCREEN_PLAY && !ui.paused && !ui.chart && !ui.fullLog) {
    acc += dtMs / 1000;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      playEvents(world.step(STEP, frameInput()));
      acc -= STEP; guard++;
      if (state.mode === MODE_OVER) { ui.screen = SCREEN_OVER; break; }
    }
    if (guard >= 8) acc = 0;
  }
  // camera follows the ship with a little lead
  const lead = 0.35;
  const tx = state.ship.x + state.ship.vx * lead, ty = state.ship.y + state.ship.vy * lead;
  ui.cam.x += (tx - ui.cam.x) * 0.08;
  ui.cam.y += (ty - ui.cam.y) * 0.08;
  ui.prompt = computePrompt();
  render(ctx, state, ui);
  status.textContent = 'Halcyon Reach: ' + state.charted + ' of 8 worlds charted, Sol ' + state.sol + ', fuel ' + Math.round(state.fuel) + ', hull ' + Math.round(state.hull) + '. ' + ui.prompt;
}
requestAnimationFrame(loop);

// QA handle: lets automated checks drive the real simulation headlessly.
window.__halcyon = { world, state, ui, stageShot, STEP };
