// Screenshot scenes behind ?shot=start|orbit|rover|end. Each scene plays
// the real rules forward from a fresh world with a simple steering pilot:
// it thrusts toward the nearest uncharted world, brakes into scan range,
// holds E to scan, lands, drives the rover to the sample nodes and lifts
// off — so every frame is a moment a real expedition passes through, and
// the same seed always gives the same frame.
import { MISSION, ROVER, SHIP, STEP } from './config.js';
import { MODE_OVER, MODE_REFIT, MODE_ROVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function steer(state, targetX, targetY, arriveDist) {
  const ship = state.ship;
  const dx = targetX - ship.x, dy = targetY - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  // desired velocity: fast far away, gentle on arrival
  const want = Math.min(300, Math.max(28, (dist - arriveDist) * 0.9));
  const dvx = (dx / dist) * want - ship.vx;
  const dvy = (dy / dist) * want - ship.vy;
  const dm = Math.hypot(dvx, dvy) || 1;
  return {
    tx: dvx / dm, ty: dvy / dm,
    boost: dist > 520, brake: dist < arriveDist + 30 && Math.hypot(ship.vx, ship.vy) > 70,
    action: false, recall: false,
  };
}

function pilotOrbit(state) {
  const ship = state.ship;
  // refuel when low and a depot is the nearer help
  if (state.fuel < 30) {
    let best = state.home, bd = Math.hypot(best.pos.x - ship.x, best.pos.y - ship.y);
    for (const d of state.depots) { const dd = Math.hypot(d.pos.x - ship.x, d.pos.y - ship.y); if (dd < bd) { bd = dd; best = d; } }
    const input = steer(state, best.pos.x, best.pos.y, 40);
    input.action = bd < SHIP.dockRange - 10;
    return input;
  }
  // nearest uncharted world (scanned ones first: land and finish them)
  let target = null, td = Infinity;
  for (const w of state.worlds) {
    if (w.charted) continue;
    const d = Math.hypot(w.pos.x - ship.x, w.pos.y - ship.y) - (w.scanned ? 400 : 0);
    if (d < td) { td = d; target = w; }
  }
  if (!target) {
    const input = steer(state, state.home.pos.x, state.home.pos.y, 40);
    input.action = Math.hypot(state.home.pos.x - ship.x, state.home.pos.y - ship.y) < SHIP.dockRange - 10;
    return input;
  }
  const dist = Math.hypot(target.pos.x - ship.x, target.pos.y - ship.y);
  if (!target.scanned) {
    const input = steer(state, target.pos.x, target.pos.y, target.radius + 70);
    input.action = dist < SHIP.scanRange * state.scanRangeMul - 8;
    if (input.action) { input.tx = 0; input.ty = 0; input.brake = true; }
    return input;
  }
  const input = steer(state, target.pos.x, target.pos.y, target.radius + 30);
  input.action = dist < target.radius + 80;
  if (input.action) { input.tx = 0; input.ty = 0; input.brake = true; }
  return input;
}

function pilotRover(state) {
  const r = state.rover, surf = state.surface;
  const world = surf.world;
  let goal = null;
  if (world.samplesGot < ROVER.needPerWorld) {
    let bd = Infinity;
    for (const n of surf.nodes) {
      if (n.got) continue;
      const d = Math.hypot(n.x - r.x, n.y - r.y);
      if (d < bd) { bd = d; goal = n; }
    }
  }
  if (!goal) goal = surf.lander;
  const dx = goal.x - r.x, dy = goal.y - r.y;
  const dist = Math.hypot(dx, dy) || 1;
  const onNode = goal !== surf.lander && dist < ROVER.collectRange - 6;
  const atLander = goal === surf.lander && dist < 44;
  return {
    tx: onNode || atLander ? 0 : dx / dist,
    ty: onNode || atLander ? 0 : dy / dist,
    boost: false, brake: false,
    action: onNode || atLander, recall: false,
  };
}

function pilot(state) {
  if (state.mode === MODE_REFIT) return { tx: 0, ty: 0, action: false, refit: 0 };
  if (state.mode === MODE_ROVER) return pilotRover(state);
  return pilotOrbit(state);
}

/**
 * Stage `world` into the named scene and return the screen to show.
 * start: the title over the live system. orbit: mid-expedition, three
 * worlds charted, closing on the fourth. rover: on the surface of the
 * second world with one sample banked. end: the completed expedition.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'start') {
    for (let i = 0; i < 4 / STEP; i++) world.step(STEP, { tx: 0, ty: 0, action: false });
    return { screen: SCREEN_TITLE };
  }
  const maxSteps = 60 * 900; // 15 simulated minutes at most
  let steps = 0;
  const runUntil = (done) => {
    while (steps < maxSteps && state.mode !== MODE_OVER && !done()) {
      world.step(STEP, pilot(state));
      steps++;
    }
  };
  if (name === 'rover') {
    // chart the first world, then stop on the surface of the second
    runUntil(() => state.mode === MODE_ROVER && state.charted >= 1 && state.surface && state.surface.world.samplesGot >= 1);
    // a few more seconds of driving toward the next node for a lively frame
    for (let i = 0; i < 1.6 / STEP && state.mode === MODE_ROVER; i++) world.step(STEP, pilot(state));
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    runUntil(() => state.mode === MODE_OVER);
    return { screen: SCREEN_OVER };
  }
  // orbit: three worlds charted, ship caught mid-scan on the fourth world
  runUntil(() => state.charted >= 3);
  runUntil(() => state.scanT > 1.1 && state.scanTarget);
  if (!(state.scanT > 0)) for (let i = 0; i < 2 / STEP && state.mode !== MODE_OVER; i++) world.step(STEP, pilot(state));
  void MISSION;
  return { screen: SCREEN_PLAY };
}
