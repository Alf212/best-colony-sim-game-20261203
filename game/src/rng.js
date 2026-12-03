// A small seeded random number generator (mulberry32): the same seed gives the same valley,
// the same wanderers and the same wind, which is what makes a replayed game identical.
// The game never calls Math.random or reads the wall clock for simulation.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Pick an integer in [0, n) from a seeded stream. */
export function randomInt(random, n) {
  return Math.floor(random() * n);
}
/** Pick one entry from a list with a seeded stream. */
export function randomPick(random, list) {
  return list[randomInt(random, list.length)];
}
