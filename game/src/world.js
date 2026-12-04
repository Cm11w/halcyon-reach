// Halcyon Reach simulation: ship flight with gravity slingshots, orbital
// scans, rover landings on seeded surfaces, resources, the discovery log,
// refits, and the win/lose rules. Pure state + step(dt, input); rendering
// and sound read the events each step returns.
import { ANOMALIES, DEPOTS, HOME, MISSION, REFITS, ROVER, SHIP, STAR, WORLDS } from './config.js';
import { makeRandom, range } from './random.js';

export const MODE_ORBIT = 'orbit';
export const MODE_ROVER = 'rover';
export const MODE_REFIT = 'refit';
export const MODE_OVER = 'over';

export const EV = {
  SCAN_DONE: 1, LANDED: 2, SAMPLE: 4, CHARTED: 8, HIT: 16, SLINGSHOT: 32,
  DOCKED: 64, REFIT: 128, WIN: 256, LOSE: 512, ANOMALY: 1024, ROVER_BACK: 2048,
  LOW_FUEL: 4096, SOL: 8192,
};

function orbitPos(body, t) {
  const a = body.angle + body.speed * t;
  return { x: Math.cos(a) * body.orbit, y: Math.sin(a) * body.orbit };
}

export function createWorld(seed = 7) {
  const rng = makeRandom(seed * 7919 + 13);
  const state = {
    t: 0, sol: 1, solT: 0, mode: MODE_ORBIT,
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, invuln: 0 },
    fuel: SHIP.fuelMax, fuelMax: SHIP.fuelMax,
    hull: SHIP.hullMax, hullMax: SHIP.hullMax,
    data: 0, samples: 0, charted: 0,
    scanTarget: null, scanT: 0,
    target: null, // clicked course target {x,y,label}
    worlds: [], anomalies: [], depots: [], home: null, rocks: [],
    rover: null, surface: null,
    log: [], banner: null, floaters: [], particles: [],
    refitChoices: null, refitsTaken: [], refitPending: false,
    scanMul: 1, scanRangeMul: 1, roverMul: 1, sails: false, scoop: false,
    over: null, // {win, reason, grade}
    stats: { scans: 0, landings: 0, slingshots: 0, hits: 0, docks: 0, anomalies: 0, distance: 0 },
    shake: 0, lowFuelWarned: false, dockT: 0,
  };

  function build() {
    state.worlds = WORLDS.map((w, i) => ({
      ...w, index: i, scanned: false, samplesGot: 0, charted: false,
      pos: orbitPos(w, 0), surfaceSeed: Math.floor(rng() * 1e9),
    }));
    state.anomalies = ANOMALIES.map((a) => ({ ...a, speed: 0.006, done: false, pos: orbitPos({ ...a, speed: 0.006 }, 0) }));
    state.depots = DEPOTS.map((d) => ({ ...d, speed: 0.009, pos: orbitPos({ ...d, speed: 0.009 }, 0) }));
    state.home = { ...HOME, speed: 0.02, pos: orbitPos({ ...HOME, speed: 0.02 }, 0) };
    state.rocks = [];
    for (let i = 0; i < 46; i++) {
      const belt = i < 26 ? 640 : 1020;
      const a = rng() * Math.PI * 2;
      const r = belt + range(rng, -70, 70);
      state.rocks.push({
        x: Math.cos(a) * r, y: Math.sin(a) * r,
        vx: range(rng, -9, 9), vy: range(rng, -9, 9),
        radius: range(rng, 7, 17), spin: range(rng, -1, 1), rot: rng() * 6.28, seed: rng(),
      });
    }
    const hp = state.home.pos;
    state.ship.x = hp.x + 90; state.ship.y = hp.y;
    state.ship.vx = 0; state.ship.vy = 0;
    addLog('HALCYON REACH — the survey ship SSV Halcyon leaves Home Dock. Eight worlds to chart, ten Sols to do it in.');
    addLog('Captain Mira Solen: "We chart them properly, we bring everyone home. That is the whole order."');
  }

  function addLog(text) { state.log.push({ sol: state.sol, text }); }
  function banner(text, sub) { state.banner = { text, sub: sub || '', t: 3.2 }; }
  function floater(x, y, text, color) { state.floaters.push({ x, y, text, color: color || '#ffe9a8', t: 1.6 }); }
  function burst(x, y, color, n) {
    for (let i = 0; i < (n || 14); i++) {
      const a = rng() * Math.PI * 2, s = range(rng, 20, 130);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: range(rng, 0.4, 1.0), color });
    }
  }

  function nearestWorld(maxDist) {
    let best = null, bd = maxDist;
    for (const w of state.worlds) {
      const d = Math.hypot(w.pos.x - state.ship.x, w.pos.y - state.ship.y);
      if (d < bd) { bd = d; best = w; }
    }
    return best ? { world: best, dist: bd } : null;
  }
  function nearBody(pos, rangePx) {
    return Math.hypot(pos.x - state.ship.x, pos.y - state.ship.y) < rangePx;
  }

  function makeSurface(world) {
    const srng = makeRandom(world.surfaceSeed);
    const nodes = [];
    for (let i = 0; i < ROVER.nodesPerWorld; i++) {
      nodes.push({
        x: range(srng, -430, 430), y: range(srng, -260, 260),
        kind: world.samples[i % world.samples.length], got: false, seed: srng(),
      });
    }
    const craters = [];
    for (let i = 0; i < 16; i++) craters.push({ x: range(srng, -520, 520), y: range(srng, -320, 320), r: range(srng, 18, 64), seed: srng() });
    const devils = [];
    for (let i = 0; i < 3; i++) devils.push({ x: range(srng, -400, 400), y: range(srng, -240, 240), a: srng() * 6.28, seed: srng() });
    return { world, nodes, craters, devils, lander: { x: 0, y: 180 } };
  }

  function chartWorld(world, events) {
    world.charted = true;
    state.charted += 1;
    addLog(world.log[0]);
    addLog(world.log[1]);
    banner('WORLD CHARTED — ' + world.name, state.charted + ' of ' + MISSION.worldsToChart + ' worlds · +' + MISSION.dataPerScan + ' data banked');
    burst(world.pos.x, world.pos.y, '#ffe9a8', 26);
    if (MISSION.refitAt.includes(state.charted)) state.refitPending = true;
    if (state.charted >= MISSION.worldsToChart) {
      addLog('All eight worlds charted. The chart is whole. Bring the crew home: dock at ' + HOME.name + '.');
      banner('THE CHART IS WHOLE', 'Dock at Home Dock to finish the expedition');
    }
    return events | EV.CHARTED;
  }

  function openRefit() {
    const pool = REFITS.filter((r) => !state.refitsTaken.includes(r.id));
    const choices = [];
    const copy = [...pool];
    while (choices.length < 3 && copy.length) {
      choices.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
    }
    state.refitChoices = choices;
    state.mode = MODE_REFIT;
  }

  function applyRefit(index) {
    const choice = state.refitChoices && state.refitChoices[index];
    if (!choice) return 0;
    state.refitsTaken.push(choice.id);
    if (choice.apply === 'tank') { state.fuelMax += 45; state.fuel = state.fuelMax; }
    if (choice.apply === 'scanner') { state.scanMul = 1.6; state.scanRangeMul = 1.4; }
    if (choice.apply === 'plating') { state.hullMax += 35; state.hull = state.hullMax; }
    if (choice.apply === 'rover') { state.roverMul = 1.45; }
    if (choice.apply === 'sails') { state.sails = true; }
    if (choice.apply === 'scoop') { state.scoop = true; }
    addLog('Refit installed: ' + choice.name + ' — ' + choice.text + '. The engineers signed the bulkhead.');
    banner('REFIT — ' + choice.name, choice.text);
    state.refitChoices = null;
    state.mode = MODE_ORBIT;
    return EV.REFIT;
  }

  function endRun(win, reason) {
    const grade = !win ? '—'
      : state.hull > 70 && state.sol <= 7 ? 'S' : state.hull > 45 ? 'A' : state.hull > 20 ? 'B' : 'C';
    state.over = { win, reason, grade };
    state.mode = MODE_OVER;
    if (win) addLog('HOME DOCK — the Halcyon comes in slow, lights first. Eight worlds charted, every crew member home. The chart goes up in the station hall tonight.');
    return win ? EV.WIN : EV.LOSE;
  }

  function stepOrbit(dt, input) {
    let events = 0;
    const ship = state.ship;
    // thrust (keyboard vector, or mouse course thrust handled by input layer)
    let tx = input.tx || 0, ty = input.ty || 0;
    const mag = Math.hypot(tx, ty);
    if (mag > 1) { tx /= mag; ty /= mag; }
    const burning = mag > 0.05 && state.fuel > 0;
    if (burning) {
      const boost = input.boost ? SHIP.boostMul : 1;
      ship.vx += tx * SHIP.thrust * boost * dt;
      ship.vy += ty * SHIP.thrust * boost * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelThrust * (input.boost ? SHIP.fuelBoostMul : 1) * Math.min(1, mag) * dt);
      ship.angle = Math.atan2(ty, tx);
      if (rng() < 0.6) state.particles.push({ x: ship.x - tx * 14, y: ship.y - ty * 14, vx: -tx * 60 + range(rng, -14, 14), vy: -ty * 60 + range(rng, -14, 14), t: 0.35, color: input.boost ? '#8ae8ff' : '#ffb36b' });
    }
    if (input.brake) { const d = Math.exp(-SHIP.brakeDamp * dt); ship.vx *= d; ship.vy *= d; }
    const drag = Math.exp(-SHIP.drag * dt); ship.vx *= drag; ship.vy *= drag;

    // gravity: star + nearest planet pull; a fast close pass = slingshot
    const bodies = [{ x: STAR.x, y: STAR.y, g: STAR.gravity, name: STAR.name, r: STAR.radius },
      ...state.worlds.map((w) => ({ x: w.pos.x, y: w.pos.y, g: 9000, name: w.name, r: w.radius }))];
    for (const b of bodies) {
      const dx = b.x - ship.x, dy = b.y - ship.y;
      const d2 = dx * dx + dy * dy;
      const d = Math.sqrt(d2) || 1;
      if (d < 420 && d > b.r + 4) {
        const pull = Math.min(120, b.g / Math.max(900, d2)) ;
        ship.vx += (dx / d) * pull * dt; ship.vy += (dy / d) * pull * dt;
      }
      if (d < b.r + 26 && d > b.r - 6 && Math.hypot(ship.vx, ship.vy) > 120 && ship.invuln <= 0) {
        // slingshot: tangential boost, no damage
        const sp = Math.hypot(ship.vx, ship.vy);
        ship.vx *= 1.22; ship.vy *= 1.22;
        ship.invuln = 1.2;
        state.stats.slingshots += 1;
        if (state.sails) state.fuel = Math.min(state.fuelMax, state.fuel + 4);
        floater(ship.x, ship.y - 30, 'SLINGSHOT ' + b.name + (state.sails ? ' +4 FUEL' : ''), '#8ae8ff');
        if (state.stats.slingshots === 1) addLog('First slingshot past ' + b.name + '. The navigator whooped once, professionally.');
        events |= EV.SLINGSHOT;
        void sp;
      }
      if (d < b.r + SHIP.radius - 4 && ship.invuln <= 0) {
        // scrape: bounce off with hull damage
        ship.x = b.x - (dx / d) * (b.r + SHIP.radius);
        ship.y = b.y - (dy / d) * (b.r + SHIP.radius);
        ship.vx = -(dx / d) * 60; ship.vy = -(dy / d) * 60;
        state.hull -= 7; state.stats.hits += 1; ship.invuln = 1.0; state.shake = 0.5;
        floater(ship.x, ship.y - 30, 'HULL -7 · ' + b.name, '#ff8a7a');
        burst(ship.x, ship.y, '#ff8a7a', 10);
        events |= EV.HIT;
      }
    }
    // solar wind near the star pushes outward in gusts
    const sd = Math.hypot(ship.x, ship.y);
    if (sd < STAR.windRadius && sd > 1) {
      const gust = 26 + 18 * Math.sin(state.t * 0.7);
      ship.vx += (ship.x / sd) * gust * dt; ship.vy += (ship.y / sd) * gust * dt;
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
    ship.x += ship.vx * dt; ship.y += ship.vy * dt;
    state.stats.distance += Math.hypot(ship.vx, ship.vy) * dt;
    if (ship.invuln > 0) ship.invuln -= dt;

    // rocks drift and bite
    for (const rock of state.rocks) {
      rock.x += rock.vx * dt; rock.y += rock.vy * dt; rock.rot += rock.spin * dt;
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.radius + SHIP.radius && ship.invuln <= 0) {
        state.hull -= 9; state.stats.hits += 1; ship.invuln = 1.1; state.shake = 0.6;
        ship.vx += (ship.x - rock.x) * 1.4; ship.vy += (ship.y - rock.y) * 1.4;
        floater(ship.x, ship.y - 30, 'ASTEROID STRIKE · HULL -9', '#ff8a7a');
        burst(ship.x, ship.y, '#ffb36b', 14);
        addLog('Asteroid strike on the belt crossing. Hull patched from inside; the dent stays as a souvenir.');
        events |= EV.HIT;
      }
    }

    // scan / land / dock with held E
    const near = nearestWorld(SHIP.scanRange * state.scanRangeMul + 60);
    state.scanTarget = near && !near.world.charted ? near.world : null;
    if (input.action) {
      // home dock wins?
      if (nearBody(state.home.pos, SHIP.dockRange)) {
        state.dockT += dt;
        if (state.dockT > 1.2) {
          state.dockT = 0;
          if (state.charted >= MISSION.worldsToChart) return events | endRun(true, 'All eight worlds charted and the crew brought home.');
          state.fuel = state.fuelMax; state.hull = Math.min(state.hullMax, state.hull + 30);
          state.stats.docks += 1;
          addLog('Docked at Home Dock: tanks full, hull patched +30. ' + (MISSION.worldsToChart - state.charted) + ' worlds still uncharted.');
          banner('HOME DOCK', 'Refuelled and patched · ' + state.charted + '/' + MISSION.worldsToChart + ' worlds charted');
          events |= EV.DOCKED;
        }
      } else if (state.depots.some((d) => nearBody(d.pos, SHIP.dockRange))) {
        state.dockT += dt;
        if (state.dockT > 1.2) {
          state.dockT = 0;
          state.fuel = state.fuelMax; state.hull = Math.min(state.hullMax, state.hull + 18);
          state.stats.docks += 1;
          const depot = state.depots.find((d) => nearBody(d.pos, SHIP.dockRange));
          addLog('Docked at ' + depot.name + ': tanks full, hull patched +18. The depot keeper asked about the weather on Verdance.');
          banner(depot.name, 'Refuelled · hull +18');
          events |= EV.DOCKED;
        }
      } else if (near) {
        const w = near.world;
        if (!w.scanned && near.dist < SHIP.scanRange * state.scanRangeMul) {
          state.scanT += dt * state.scanMul;
          if (state.scanT >= SHIP.scanSeconds) {
            state.scanT = 0; w.scanned = true; state.stats.scans += 1;
            state.data += MISSION.dataPerScan;
            floater(w.pos.x, w.pos.y - w.radius - 24, '+' + MISSION.dataPerScan + ' DATA', '#8ae8ff');
            addLog(w.name + ' scanned from orbit: ' + w.kind + ', ' + ROVER.nodesPerWorld + ' sample sites marked. Land the rover (E) and gather ' + ROVER.needPerWorld + ' samples.');
            banner(w.name + ' SCANNED', 'Press E again to land the rover');
            burst(w.pos.x, w.pos.y, '#8ae8ff', 18);
            events |= EV.SCAN_DONE;
          }
        } else if (w.scanned && !w.charted && near.dist < w.radius + 90) {
          // land
          state.surface = makeSurface(w);
          state.rover = { x: state.surface.lander.x, y: state.surface.lander.y, vx: 0, vy: 0, angle: -Math.PI / 2, battery: ROVER.batteryMax, collectT: 0, invuln: 0 };
          state.mode = MODE_ROVER;
          state.stats.landings += 1;
          addLog('Rover down on ' + w.name + '. Gather ' + ROVER.needPerWorld + ' samples, then return to the lander. Battery is the clock now.');
          banner('ROVER DOWN — ' + w.name, 'Gather ' + ROVER.needPerWorld + ' samples · return to the lander');
          events |= EV.LANDED;
        }
      }
      // anomalies: skim-scan
      for (const a of state.anomalies) {
        if (!a.done && nearBody(a.pos, 150)) {
          a.done = true; state.stats.anomalies += 1;
          state.data += MISSION.dataPerAnomaly;
          if (state.scoop) state.fuel = Math.min(state.fuelMax, state.fuel + 30);
          addLog(a.log + ' (+' + MISSION.dataPerAnomaly + ' data' + (state.scoop ? ', +30 fuel scooped' : '') + ')');
          banner('ANOMALY LOGGED', a.name + ' · +' + MISSION.dataPerAnomaly + ' data');
          floater(a.pos.x, a.pos.y - 30, '+' + MISSION.dataPerAnomaly + ' DATA', '#d9b8ff');
          events |= EV.ANOMALY;
        }
      }
    } else {
      state.scanT = Math.max(0, state.scanT - dt * 2);
      state.dockT = 0;
    }

    if (state.refitPending && state.mode === MODE_ORBIT) { state.refitPending = false; openRefit(); events |= EV.REFIT; }
    return events;
  }

  function stepRover(dt, input) {
    let events = 0;
    const r = state.rover, surf = state.surface;
    if (!r || !surf) { state.mode = MODE_ORBIT; return 0; }
    let tx = input.tx || 0, ty = input.ty || 0;
    const mag = Math.hypot(tx, ty);
    if (mag > 1) { tx /= mag; ty /= mag; }
    const speed = ROVER.speed * state.roverMul;
    r.vx = tx * speed; r.vy = ty * speed;
    if (mag > 0.05) { r.angle = Math.atan2(ty, tx); r.battery -= ROVER.batteryDrain * (state.roverMul > 1 ? 0.8 : 1) * dt; }
    r.x = Math.max(-560, Math.min(560, r.x + r.vx * dt));
    r.y = Math.max(-340, Math.min(340, r.y + r.vy * dt));
    if (r.invuln > 0) r.invuln -= dt;
    if (mag > 0.05 && rng() < 0.35) state.particles.push({ x: r.x, y: r.y + 8, vx: range(rng, -16, 16), vy: range(rng, -6, 20), t: 0.5, color: surf.world.surface[0], surf: true });
    // dust devils wander and drain battery on contact
    for (const d of surf.devils) {
      d.a += dt * 0.4;
      d.x += Math.cos(d.a) * 26 * dt; d.y += Math.sin(d.a * 1.3) * 20 * dt;
      d.x = Math.max(-540, Math.min(540, d.x)); d.y = Math.max(-320, Math.min(320, d.y));
      if (Math.hypot(d.x - r.x, d.y - r.y) < 34 && r.invuln <= 0) {
        r.battery -= 9; r.invuln = 1.0; state.shake = 0.4;
        floater(r.x, r.y - 26, 'DUST DEVIL · BATTERY -9', '#ff8a7a');
        burst(r.x, r.y, '#ffb36b', 10);
        events |= EV.HIT;
      }
    }
    // collect nodes with held E
    let onNode = null;
    for (const n of surf.nodes) if (!n.got && Math.hypot(n.x - r.x, n.y - r.y) < ROVER.collectRange) onNode = n;
    if (input.action && onNode) {
      r.collectT += dt;
      if (r.collectT >= ROVER.collectSeconds) {
        r.collectT = 0; onNode.got = true;
        surf.world.samplesGot += 1; state.samples += 1;
        state.data += MISSION.dataPerSample;
        floater(onNode.x, onNode.y - 26, onNode.kind.toUpperCase() + ' +' + MISSION.dataPerSample + ' DATA', '#ffe9a8');
        addLog('Sample secured on ' + surf.world.name + ': ' + onNode.kind + ' (' + surf.world.samplesGot + '/' + ROVER.needPerWorld + ' needed).');
        burst(onNode.x, onNode.y, '#ffe9a8', 16);
        events |= EV.SAMPLE;
        if (surf.world.samplesGot >= ROVER.needPerWorld) {
          addLog('Enough samples from ' + surf.world.name + '. Bring the rover back to the lander (E at the lander, or Q).');
          banner('SAMPLES COMPLETE', 'Return the rover to the lander');
        }
      }
    } else r.collectT = Math.max(0, r.collectT - dt * 2);

    const atLander = Math.hypot(surf.lander.x - r.x, surf.lander.y - r.y) < 52;
    if ((input.recall || (input.action && atLander)) && (surf.world.samplesGot >= ROVER.needPerWorld || input.recall)) {
      const w = surf.world;
      state.rover = null; state.surface = null; state.mode = MODE_ORBIT;
      addLog('Rover recovered from ' + w.name + ' with ' + w.samplesGot + ' sample' + (w.samplesGot === 1 ? '' : 's') + ' aboard.');
      events |= EV.ROVER_BACK;
      if (w.samplesGot >= ROVER.needPerWorld && !w.charted) events |= chartWorld(w, 0);
      else if (!w.charted) addLog(w.name + ' stays uncharted: it still needs ' + (ROVER.needPerWorld - w.samplesGot) + ' more sample(s). Land again when ready.');
    }
    if (r.battery <= 0) {
      // rover stranded: crew winches it back at a hull/time cost, samples kept
      const w = surf.world;
      state.hull -= 6; state.stats.hits += 1;
      addLog('Rover battery died on ' + w.name + '. The crew winched it home by cable; hull -6 for the strain. Samples kept: ' + w.samplesGot + '.');
      banner('ROVER RECOVERED BY CABLE', 'Hull -6 · samples kept');
      state.rover = null; state.surface = null; state.mode = MODE_ORBIT;
      events |= EV.ROVER_BACK | EV.HIT;
      if (w.samplesGot >= ROVER.needPerWorld && !w.charted) events |= chartWorld(w, 0);
    }
    return events;
  }

  function step(dt, input) {
    if (state.mode === MODE_OVER) return 0;
    state.t += dt;
    let events = 0;
    for (const w of state.worlds) w.pos = orbitPos(w, state.t);
    for (const a of state.anomalies) a.pos = orbitPos(a, state.t);
    for (const d of state.depots) d.pos = orbitPos(d, state.t);
    state.home.pos = orbitPos(state.home, state.t);
    if (state.banner) { state.banner.t -= dt; if (state.banner.t <= 0) state.banner = null; }
    for (const f of state.floaters) { f.t -= dt; f.y -= 22 * dt; }
    state.floaters = state.floaters.filter((f) => f.t > 0);
    for (const p of state.particles) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    state.particles = state.particles.filter((p) => p.t > 0);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.4);

    if (state.mode === MODE_REFIT) {
      if (input.refit !== undefined && input.refit !== null) events |= applyRefit(input.refit);
      return events;
    }
    // mission clock runs in orbit and on the surface alike
    state.solT += dt;
    if (state.solT >= MISSION.solSeconds) {
      state.solT -= MISSION.solSeconds; state.sol += 1; events |= EV.SOL;
      if (state.sol > MISSION.sols) return events | endRun(false, 'Sol 10 ended with ' + state.charted + ' of 8 worlds charted. The Halcyon turns for home with an unfinished chart.');
      addLog('Sol ' + state.sol + ' of ' + MISSION.sols + ' begins. ' + state.charted + '/' + MISSION.worldsToChart + ' worlds charted, fuel ' + Math.round(state.fuel) + ', hull ' + Math.round(state.hull) + '.');
      if (state.sol === MISSION.sols) banner('LAST SOL', 'Chart what you can, then dock home');
    }
    if (state.mode === MODE_ORBIT) events |= stepOrbit(dt, input);
    else if (state.mode === MODE_ROVER) events |= stepRover(dt, input);

    if (state.fuel < 22 && !state.lowFuelWarned && state.mode === MODE_ORBIT) {
      state.lowFuelWarned = true; events |= EV.LOW_FUEL;
      addLog('Fuel low (' + Math.round(state.fuel) + '). Nearest help: a depot or Home Dock — both are marked on the chart (M).');
      banner('FUEL LOW', 'Dock at a depot or Home Dock');
    }
    if (state.fuel > 30) state.lowFuelWarned = false;
    if (state.hull <= 0) return events | endRun(false, 'The hull gave out over ' + (state.scanTarget ? state.scanTarget.name : 'the Vesper system') + '. The crew escaped in pods; the chart went with the ship.');
    if (state.mode === MODE_ORBIT && state.fuel <= 0) {
      const drift = Math.hypot(state.ship.vx, state.ship.vy);
      const canDock = nearBody(state.home.pos, SHIP.dockRange + 40) || state.depots.some((d) => nearBody(d.pos, SHIP.dockRange + 40));
      if (drift < 26 && !canDock) return events | endRun(false, 'Stranded: tanks dry, no depot in reach, ' + state.charted + ' of 8 worlds charted. A rescue tug is already on its way — the expedition is over.');
    }
    return events;
  }

  function reset() {
    state.t = 0; state.sol = 1; state.solT = 0; state.mode = MODE_ORBIT;
    state.fuel = SHIP.fuelMax; state.fuelMax = SHIP.fuelMax;
    state.hull = SHIP.hullMax; state.hullMax = SHIP.hullMax;
    state.data = 0; state.samples = 0; state.charted = 0;
    state.scanTarget = null; state.scanT = 0; state.target = null;
    state.rover = null; state.surface = null;
    state.log = []; state.banner = null; state.floaters = []; state.particles = [];
    state.refitChoices = null; state.refitsTaken = []; state.refitPending = false;
    state.scanMul = 1; state.scanRangeMul = 1; state.roverMul = 1; state.sails = false; state.scoop = false;
    state.over = null; state.shake = 0; state.lowFuelWarned = false; state.dockT = 0;
    state.stats = { scans: 0, landings: 0, slingshots: 0, hits: 0, docks: 0, anomalies: 0, distance: 0 };
    state.ship.invuln = 0;
    build();
  }

  build();
  return { state, step, reset, nearestWorld, applyRefit, addLog, banner };
}
