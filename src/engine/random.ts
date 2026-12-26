// Random helpers. A seeded generator can be passed in so tests are repeatable.
export type Rng = () => number;

export const defaultRng: Rng = Math.random;

// Mulberry32: small, fast, seedable. For tests and repeatable shuffles only.
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fisher–Yates shuffle; returns a new array.
export function shuffle<T>(items: readonly T[], rng: Rng = defaultRng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Shuffle until `isBad` is false (for "never show already solved").
// Gives up after many tries and falls back to rotating by one, which is never
// the original order when there are at least two different items.
export function shuffleUntil<T>(items: readonly T[], isBad: (a: T[]) => boolean, rng: Rng = defaultRng): T[] {
  for (let i = 0; i < 200; i++) {
    const a = shuffle(items, rng);
    if (!isBad(a)) return a;
  }
  return [...items.slice(1), items[0]];
}

export function pickRandom<T>(items: readonly T[], n: number, rng: Rng = defaultRng): T[] {
  return shuffle(items, rng).slice(0, n);
}
