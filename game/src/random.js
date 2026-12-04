// Seeded random helpers: one mulberry32 stream per purpose, so a seed always
// builds the same Vesper system, the same starfield and the same surfaces.
export function makeRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(random, lo, hi) { return lo + random() * (hi - lo); }
export function pick(random, list) { return list[Math.floor(random() * list.length) % list.length]; }
