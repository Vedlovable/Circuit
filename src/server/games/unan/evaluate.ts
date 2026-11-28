import type { Stroke } from '../../../shared/types'
import type { UnanServerKey } from './generate'

export function rasterizeStrokes(strokes: Stroke[], size = 32): number[] {
  const grid = new Array(size * size).fill(0)

  // Bresenham's line algorithm on size x size grid
  function drawLine(x0: number, y0: number, x1: number, y1: number) {
    const dx = Math.abs(x1 - x0)
    const dy = Math.abs(y1 - y0)
    const sx = x0 < x1 ? 1 : -1
    const sy = y0 < y1 ? 1 : -1
    let err = dx - dy

    let cx = x0
    let cy = y0

    while (true) {
      if (cx >= 0 && cx < size && cy >= 0 && cy < size) {
        grid[cy * size + cx] = 1
      }
      if (cx === x1 && cy === y1) break
      const e2 = 2 * err
      if (e2 > -dy) {
        err -= dy
        cx += sx
      }
      if (e2 < dx) {
        err += dx
        cy += sy
      }
    }
  }

  for (const stroke of strokes) {
    const pts = stroke?.points
    if (!Array.isArray(pts) || pts.length === 0) continue

    // Map 0-100 coordinates to 0-(size-1)
    const scaled = pts
      .filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y))
      .map((p) => ({
        x: Math.max(0, Math.min(size - 1, Math.round((p.x / 100) * (size - 1)))),
        y: Math.max(0, Math.min(size - 1, Math.round((p.y / 100) * (size - 1)))),
      }))

    if (scaled.length === 0) continue

    if (scaled.length === 1) {
      grid[scaled[0].y * size + scaled[0].x] = 1
      continue
    }

    for (let i = 0; i < scaled.length - 1; i++) {
      drawLine(scaled[i].x, scaled[i].y, scaled[i + 1].x, scaled[i + 1].y)
    }
  }

  return grid
}

export function computeIoU(gridA: number[], gridB: number[]): number {
  let intersection = 0
  let union = 0

  const len = Math.max(gridA.length, gridB.length)
  for (let i = 0; i < len; i++) {
    const a = gridA[i] ? 1 : 0
    const b = gridB[i] ? 1 : 0
    if (a && b) intersection++
    if (a || b) union++
  }

  if (union === 0) return 0
  return intersection / union
}

export function scoreUnan(
  serverKey: UnanServerKey,
  strokes: Stroke[],
  elapsedMs: number,
): { score: number; iou: number; playerGrid: number[] } {
  if (elapsedMs < 2000) {
    throw new Error('ELAPSED_TOO_FAST')
  }

  if (!Array.isArray(strokes) || strokes.length > 6) {
    throw new Error('MAX_STROKES_EXCEEDED')
  }

  const playerGrid = rasterizeStrokes(strokes)
  const iou = computeIoU(playerGrid, serverKey.anchorGrid)

  const pctIndex = Math.min(100, Math.max(0, Math.round(iou * 100)))
  const score = serverKey.percentileTable[pctIndex] ?? Math.round(iou * 100)

  return { score, iou, playerGrid }
}
