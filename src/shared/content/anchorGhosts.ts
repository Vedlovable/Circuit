// 32x32 binary grid (1024 elements) — 1 = ink, 0 = empty
// Stubbed to zeros; filled in Task 11 with real canonical drawings
export type AnchorGrid = number[]  // length 1024

// Uniform IoU percentile table stub — maps IoU 0.0-1.0 to score 0-100
// Real table computed offline per prompt; stub gives linear mapping
export function stubPercentileTable(): number[] {
  // 101 entries: index i = round(IoU * 100), value = score 0-100
  return Array.from({ length: 101 }, (_, i) => i)
}

export const ANCHOR_GHOSTS: Record<string, { grid: AnchorGrid; percentileTable: number[] }> =
  Object.fromEntries(
    [
      'bicycle', 'umbrella', 'house key', 'octopus', 'ladder', 'anchor', 'cactus',
      'mushroom', 'lightning bolt', 'paper airplane', 'crown', 'flower', 'crescent moon',
      'arrow', 'fish', 'pine tree', 'envelope', 'glasses', 'snowflake', 'hot air balloon',
    ].map(word => [word, { grid: new Array(1024).fill(0), percentileTable: stubPercentileTable() }])
  )
