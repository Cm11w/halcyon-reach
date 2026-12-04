// Halcyon Reach: every tuned number and every named place in one file.
// The Vesper system: one star, eight chartable worlds, three anomaly sites,
// two fuel depots and one home dock. Chart all eight worlds (orbital scan +
// two rover samples each), then dock home before Sol 10 ends.

export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;

export const STAR = { name: 'VESPER', x: 0, y: 0, radius: 64, gravity: 26000, windRadius: 300 };

export const SHIP = {
  radius: 13,
  thrust: 150,          // px/s^2 at full burn
  boostMul: 2.1,
  brakeDamp: 2.6,       // 1/s velocity damping while braking
  drag: 0.06,           // 1/s gentle space drag
  maxSpeed: 340,
  fuelMax: 100,
  fuelThrust: 1.55,     // fuel per second at full burn — depots are a real decision
  fuelBoostMul: 2.9,
  hullMax: 100,
  scanRange: 190,       // px from planet centre to start a scan
  scanSeconds: 2.4,     // hold E this long to finish a scan
  dockRange: 120,
};

export const ROVER = {
  radius: 10,
  speed: 150,
  batteryMax: 100,
  batteryDrain: 1.05,   // per second while driving
  collectSeconds: 1.1,  // hold E on a node
  collectRange: 42,
  nodesPerWorld: 3,     // three nodes on the surface, two needed to chart
  needPerWorld: 2,
};

export const MISSION = {
  sols: 10,
  solSeconds: 42,       // one Sol of mission clock
  worldsToChart: 8,
  refitAt: [2, 4, 6],   // charted-world counts that open a refit choice
  dataPerScan: 40,
  dataPerSample: 25,
  dataPerAnomaly: 60,
};

// Each world: orbit radius + start angle (radians), size, palette, surface
// palette, the two-line discovery the log writes, and its sample kinds.
export const WORLDS = [
  { name: 'PELLUCID', orbit: 300, angle: 0.6, speed: 0.016, radius: 30,
    colors: ['#7fd4ff', '#2b7fc4', '#0d3f6e'], surface: ['#9fd8e8', '#5f9db8', '#33566e'],
    kind: 'ocean world', samples: ['brine crystal', 'glass kelp', 'tide pearl'],
    log: ['PELLUCID — charted. A shallow sea rings the whole world; the tide never fully goes out.',
          'Rover cameras caught light moving under the ice shelf, slow as a held breath.'] },
  { name: 'EMBERFALL', orbit: 430, angle: 2.4, speed: 0.012, radius: 34,
    colors: ['#ffb36b', '#d95f2e', '#6e2410'], surface: ['#c97a4a', '#8a4a28', '#4a2412'],
    kind: 'volcanic world', samples: ['obsidian shard', 'sulfur bloom', 'magma glass'],
    log: ['EMBERFALL — charted. Ash falls upward here on warm nights; the crew voted it beautiful.',
          'A lava river changed course while we watched. The chart now carries a warning in red.'] },
  { name: 'VERDANCE', orbit: 560, angle: 4.2, speed: 0.010, radius: 36,
    colors: ['#a8e063', '#3f9e4d', '#14532d'], surface: ['#7fbf6a', '#4a7d3a', '#274a1e'],
    kind: 'garden world', samples: ['singing fern', 'amber seed', 'rain moss'],
    log: ['VERDANCE — charted. The forests answer the ship horn half a second late, in harmony.',
          'Pollen drifted up to orbit on its own. We logged it as weather, and as a greeting.'] },
  { name: 'SABLE', orbit: 690, angle: 1.2, speed: 0.0085, radius: 28,
    colors: ['#c9b8ff', '#6d5bd0', '#241a4d'], surface: ['#8a7fc9', '#554a8a', '#2a2148'],
    kind: 'dusk world', samples: ['night opal', 'echo stone', 'dusk lichen'],
    log: ['SABLE — charted. Twilight lasts nine hours; the rover headlights found footprints, old and small.',
          'Whatever walked here left before the star was named. The log keeps the question open.'] },
  { name: 'CINDER', orbit: 810, angle: 5.3, speed: 0.0075, radius: 26,
    colors: ['#ffd9a0', '#c98a4b', '#5e3a1a'], surface: ['#d9b078', '#a67a44', '#5e4020'],
    kind: 'desert world', samples: ['sun coin', 'fossil shell', 'wind ruby'],
    log: ['CINDER — charted. A dried ocean bed holds shells the size of landing legs.',
          'The wind writes the same spiral in the sand every morning, then erases it by noon.'] },
  { name: 'GLACIER', orbit: 930, angle: 3.1, speed: 0.0065, radius: 32,
    colors: ['#eaf6ff', '#9fd0e8', '#4a7d9e'], surface: ['#eaf6ff', '#b8d9ea', '#6e9db8'],
    kind: 'ice world', samples: ['blue ice core', 'frozen bloom', 'aurora salt'],
    log: ['GLACIER — charted. The ice sings at dawn, one clear note per valley.',
          'Under two metres of ice: a flower, open, waiting out the winter of the world.'] },
  { name: 'HALO', orbit: 1050, angle: 0.1, speed: 0.0055, radius: 38,
    colors: ['#ffe9a8', '#d9b45b', '#7d5a1e'], surface: ['#e8d29a', '#b89a5a', '#6e5626'],
    kind: 'ringed giant', samples: ['ring dust', 'storm pearl', 'sky amber'],
    log: ['HALO — charted. The rings are falling like rain, one grain a year, and the chart says so.',
          'A storm the size of a continent turned to look at us. We waved. It kept turning.'] },
  { name: 'OUTERMOST', orbit: 1180, angle: 5.9, speed: 0.0045, radius: 24,
    colors: ['#ffb8d9', '#c45b8a', '#5e1e3a'], surface: ['#d99ab8', '#a65a7d', '#5e2a40'],
    kind: 'far world', samples: ['far light shard', 'quiet stone', 'last seed'],
    log: ['OUTERMOST — charted. The last world out. From here, home is a rumour the instruments believe.',
          'The crew stood a long time at the window. The chart is finished; the quiet is not.'] },
];

// Optional deep-space sites: fly close and scan for bonus data and a log line.
export const ANOMALIES = [
  { name: 'THE LISTENING ARRAY', orbit: 500, angle: 3.6, log: 'THE LISTENING ARRAY — a derelict dish still turning, listening to a star that went out.' },
  { name: 'WRECK OF THE MERIDIAN', orbit: 760, angle: 2.0, log: 'WRECK OF THE MERIDIAN — her log ends mid-sentence, kindly. We finished it for her: "—and the view was worth it."' },
  { name: 'THE SLOW COMET', orbit: 990, angle: 4.8, log: 'THE SLOW COMET — it crosses the system once a century and keeps perfect time.' },
];

// Fuel depots: dock to refuel and patch hull (takes a few seconds, costs time).
export const DEPOTS = [
  { name: 'DEPOT KITE', orbit: 380, angle: 5.0 },
  { name: 'DEPOT ANVIL', orbit: 880, angle: 1.7 },
];

export const HOME = { name: 'HOME DOCK — HALCYON STATION', orbit: 210, angle: 3.9 };

// Refit pool: pick 1 of 3 after charting worlds 2, 4 and 6.
export const REFITS = [
  { id: 'tank', name: 'AUXILIARY TANK', text: '+45 max fuel, refilled now', apply: 'tank' },
  { id: 'scanner', name: 'LONG-EYE SCANNER', text: 'Scan 60% faster, from 40% farther', apply: 'scanner' },
  { id: 'plating', name: 'KEVLAR PLATING', text: '+35 max hull, patched now', apply: 'plating' },
  { id: 'rover', name: 'ROVER OVERDRIVE', text: 'Rover 45% faster, battery lasts longer', apply: 'rover' },
  { id: 'sails', name: 'SLINGSHOT SAILS', text: 'Gravity slingshots refund fuel', apply: 'sails' },
  { id: 'scoop', name: 'COMET SCOOP', text: 'Skim anomalies for +30 fuel each', apply: 'scoop' },
];

export const CONTROLS = [
  'WASD / Arrows — thrust      Shift — boost      Space — brake',
  'Mouse hold — thrust to cursor      Click a world — set course',
  'E (hold) — scan / land / dock / collect      Q — launch or recall rover',
  'M — star chart      J — full log      P — pause      R — restart      V — sound',
];
