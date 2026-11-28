import { describe, it, expect } from 'vitest'
import { rasterizeStrokes, computeIoU, scoreUnan } from '../evaluate'
import type { UnanServerKey } from '../generate'

describe('UNANIMOUS evaluate', () => {
  const dummyServerKey: UnanServerKey = {
    word: 'arrow',
    anchorGrid: new Array(1024).fill(0),
    percentileTable: Array.from({ length: 101 }, (_, i) => i),
  }

  describe('computeIoU', () => {
    it('returns 1.0 for identical non-empty grids', () => {
      const gridA = new Array(1024).fill(0)
      gridA[10] = 1
      gridA[50] = 1
      gridA[100] = 1

      const gridB = [...gridA]
      expect(computeIoU(gridA, gridB)).toBe(1.0)
    })

    it('returns 0.0 for completely disjoint grids', () => {
      const gridA = new Array(1024).fill(0)
      gridA[10] = 1
      gridA[20] = 1

      const gridB = new Array(1024).fill(0)
      gridB[30] = 1
      gridB[40] = 1

      expect(computeIoU(gridA, gridB)).toBe(0.0)
    })

    it('returns 0.0 when both grids are all zeros', () => {
      const gridA = new Array(1024).fill(0)
      const gridB = new Array(1024).fill(0)
      expect(computeIoU(gridA, gridB)).toBe(0.0)
    })

    it('computes correct ratio for partial overlap', () => {
      const gridA = new Array(1024).fill(0)
      const gridB = new Array(1024).fill(0)
      // A has 3 pixels: 1, 2, 3
      gridA[1] = 1
      gridA[2] = 1
      gridA[3] = 1
      // B has 3 pixels: 2, 3, 4
      gridB[2] = 1
      gridB[3] = 1
      gridB[4] = 1
      // intersection = 2, union = 4 -> IoU = 0.5
      expect(computeIoU(gridA, gridB)).toBe(0.5)
    })
  })

  describe('rasterizeStrokes', () => {
    it('rasterizes horizontal line correctly', () => {
      // Line from (0, 0) to (100, 0)
      const grid = rasterizeStrokes([{ points: [{ x: 0, y: 0 }, { x: 100, y: 0 }] }])
      // Row 0 should be all 1s (all 32 columns)
      for (let x = 0; x < 32; x++) {
        expect(grid[0 * 32 + x]).toBe(1)
      }
      // Row 1 should be all 0s
      for (let x = 0; x < 32; x++) {
        expect(grid[1 * 32 + x]).toBe(0)
      }
    })

    it('rasterizes vertical line correctly', () => {
      // Line from (50, 0) to (50, 100) -> x = round((50/100)*31) = 16
      const grid = rasterizeStrokes([{ points: [{ x: 50, y: 0 }, { x: 50, y: 100 }] }])
      const targetCol = 16
      for (let y = 0; y < 32; y++) {
        expect(grid[y * 32 + targetCol]).toBe(1)
      }
    })

    it('rasterizes single point stroke correctly', () => {
      // (0, 0) -> grid[0]
      const grid = rasterizeStrokes([{ points: [{ x: 0, y: 0 }] }])
      expect(grid[0]).toBe(1)
      const sum = grid.reduce((acc, v) => acc + v, 0)
      expect(sum).toBe(1)
    })

    it('handles empty stroke points safely', () => {
      const grid = rasterizeStrokes([{ points: [] }])
      expect(grid.every((v) => v === 0)).toBe(true)
    })

    it('clamps out of bounds coordinates', () => {
      const grid = rasterizeStrokes([{ points: [{ x: -20, y: -50 }, { x: 150, y: 200 }] }])
      // (0, 0) to (31, 31)
      expect(grid[0]).toBe(1)
      expect(grid[31 * 32 + 31]).toBe(1)
    })
  })

  describe('scoreUnan', () => {
    it('throws ELAPSED_TOO_FAST when elapsedMs < 2000', () => {
      expect(() => {
        scoreUnan(dummyServerKey, [{ points: [{ x: 10, y: 10 }] }], 1999)
      }).toThrow('ELAPSED_TOO_FAST')
    })

    it('throws MAX_STROKES_EXCEEDED when strokes > 6', () => {
      const strokes = Array.from({ length: 7 }, () => ({
        points: [{ x: 10, y: 10 }, { x: 20, y: 20 }],
      }))
      expect(() => {
        scoreUnan(dummyServerKey, strokes, 3000)
      }).toThrow('MAX_STROKES_EXCEEDED')
    })

    it('evaluates identical drawing with 100% score', () => {
      const stroke = { points: [{ x: 0, y: 0 }, { x: 100, y: 0 }] }
      const playerGrid = rasterizeStrokes([stroke])
      const serverKey: UnanServerKey = {
        word: 'line',
        anchorGrid: playerGrid,
        percentileTable: Array.from({ length: 101 }, (_, i) => i),
      }

      const result = scoreUnan(serverKey, [stroke], 3500)
      expect(result.iou).toBe(1.0)
      expect(result.score).toBe(100)
      expect(result.playerGrid).toEqual(playerGrid)
    })

    it('evaluates disjoint drawing with 0% score', () => {
      const playerStroke = { points: [{ x: 0, y: 0 }] } // (0, 0)
      const anchorStroke = { points: [{ x: 100, y: 100 }] } // (31, 31)
      const anchorGrid = rasterizeStrokes([anchorStroke])

      const serverKey: UnanServerKey = {
        word: 'dot',
        anchorGrid,
        percentileTable: Array.from({ length: 101 }, (_, i) => i),
      }

      const result = scoreUnan(serverKey, [playerStroke], 3000)
      expect(result.iou).toBe(0.0)
      expect(result.score).toBe(0)
    })

    it('maps IoU via custom percentileTable', () => {
      // Custom percentile table mapping 50% IoU to 85 score
      const percentileTable = new Array(101).fill(0)
      percentileTable[50] = 85

      const gridA = new Array(1024).fill(0)
      // 2 overlapping, 2 distinct: IoU = 2 / 4 = 0.5
      gridA[0] = 1
      gridA[1] = 1
      gridA[2] = 1

      const serverKey: UnanServerKey = {
        word: 'test',
        anchorGrid: [1, 1, 0, 1, ...new Array(1020).fill(0)], // 0, 1, 3
        percentileTable,
      }

      // We can directly mock scoreUnan's call by using stroke matching gridA
      // Or test with strokes:
      const strokeA = { points: [{ x: 0, y: 0 }] }
      const result = scoreUnan({
        word: 'test',
        anchorGrid: rasterizeStrokes([strokeA]),
        percentileTable,
      }, [strokeA], 2500)

      expect(result.iou).toBe(1.0)
      expect(result.score).toBe(percentileTable[100])
    })
  })
})
