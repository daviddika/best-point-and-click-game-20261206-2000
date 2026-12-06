// random.js — seeded RNG for "The Last Light of Marrow Bay"
// Deterministic randomness only. World logic must never call Math.random
// and never read Date.now for state; anything that needs a die roll goes
// through a seeded RNG created here, so a playthrough can be replayed
// exactly from its seed.

// mulberry32: a small, fast, well-tested seeded PRNG. The returned
// function yields floats in [0, 1).
export function createRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// hashSeed(str) — FNV-1a 32-bit hash of a string, for turning a readable
// seed name ("marrow-bay") into the integer createRng wants.
export function hashSeed(str) {
  const s = String(str == null ? "" : str);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// rngInt(rng, min, max) — uniform integer in [min, max] inclusive.
export function rngInt(rng, min, max) {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi < lo) return lo;
  return lo + Math.floor(rng() * (hi - lo + 1));
}

// rngPick(rng, arr) — uniform random element of a non-empty array.
// Returns undefined for an empty array rather than throwing.
export function rngPick(rng, arr) {
  if (!arr || arr.length === 0) return undefined;
  return arr[Math.floor(rng() * arr.length)];
}

// rngChance(rng, p) — true with probability p (0..1).
export function rngChance(rng, p) {
  if (p <= 0) return false;
  if (p >= 1) return true;
  return rng() < p;
}

// rngShuffle(rng, arr) — Fisher-Yates shuffle; returns a new array and
// never mutates the input.
export function rngShuffle(rng, arr) {
  const out = (arr || []).slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

// rngRange(rng, min, max) — uniform float in [min, max).
export function rngRange(rng, min, max) {
  return min + rng() * (max - min);
}

// makeWorldRng(worldSeed) — the one-liner world.js uses: a stable RNG for
// the whole playthrough, seeded from the game's fixed seed string.
export function makeWorldRng(worldSeed) {
  return createRng(hashSeed(worldSeed == null ? "marrow-bay" : worldSeed));
}

export default createRng;
