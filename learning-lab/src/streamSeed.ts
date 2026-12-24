/**
 * Seed of an independent random stream. The first number of a linear congruential generator
 * is almost the same for neighbouring seeds, so `seed + 1` cannot be used as a new stream.
 * Index 0 returns the base itself; negative indices work too.
 */
export function streamSeed(base: number, index: number): number {
  if (index === 0) return base >>> 0;
  let x = (Math.imul(base, 0x9e3779b9) + index) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  return (x ^ (x >>> 15)) >>> 0;
}
