// Mulberry32 — fast, seedable, deterministic
export function mulberry32(seed: number): () => number {
  let s = seed >>> 0
  return function() {
    s += 0x6D2B79F5
    let z = s
    z = Math.imul(z ^ (z >>> 15), z | 1)
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

// djb2 hash of "YYYY-MM-DD" → stable uint32 day seed
export function dateSeed(dateStr: string): number {
  let hash = 5381
  for (let i = 0; i < dateStr.length; i++) {
    hash = ((hash << 5) + hash + dateStr.charCodeAt(i)) >>> 0
  }
  return hash
}
