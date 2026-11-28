import { describe, it, expect } from 'vitest'
import {
  computeHalveScore,
  computePieceAreas,
  evaluateHalve,
  lineIntersectsCircle,
  parseSvgPolygon,
  polygonArea,
  splitPolygonByCuts,
} from '../evaluate'
import { generate } from '../generate'

describe('lineIntersectsCircle', () => {
  const circle = { cx: 50, cy: 50, r: 10 }

  it('returns true when cut passes straight through circle center', () => {
    expect(lineIntersectsCircle({ x1: 10, y1: 50, x2: 90, y2: 50 }, circle)).toBe(true)
  })

  it('returns true when cut is tangent to circle boundary', () => {
    expect(lineIntersectsCircle({ x1: 10, y1: 60, x2: 90, y2: 60 }, circle)).toBe(true)
  })

  it('returns true when an endpoint lies inside the circle', () => {
    expect(lineIntersectsCircle({ x1: 52, y1: 52, x2: 90, y2: 90 }, circle)).toBe(true)
  })

  it('returns true for zero-length cut inside circle', () => {
    expect(lineIntersectsCircle({ x1: 50, y1: 55, x2: 50, y2: 55 }, circle)).toBe(true)
  })

  it('returns false when cut misses circle completely', () => {
    expect(lineIntersectsCircle({ x1: 10, y1: 20, x2: 90, y2: 20 }, circle)).toBe(false)
  })

  it('returns false when segment stops before circle even though infinite line would hit', () => {
    expect(lineIntersectsCircle({ x1: 0, y1: 50, x2: 35, y2: 50 }, circle)).toBe(false)
  })
})

describe('computeHalveScore', () => {
  it('returns score = 100 for perfect division (err < 0.005)', () => {
    const perfect = computeHalveScore([50, 50], 50)
    expect(perfect.score).toBe(100)
    expect(perfect.err).toBe(0)

    const nearPerfect = computeHalveScore([50.2, 49.8], 50)
    expect(nearPerfect.err).toBeCloseTo(0.004, 5)
    expect(nearPerfect.score).toBe(100)
  })

  it('returns score = 67 when err = 0.1', () => {
    // round(100 * exp(-0.4)) = 67
    const res = computeHalveScore([55, 45], 50)
    expect(res.err).toBeCloseTo(0.1, 6)
    expect(res.score).toBe(67)
  })

  it('returns score = 0 when err >= 0.6', () => {
    expect(computeHalveScore([80, 20], 50).score).toBe(0)
    expect(computeHalveScore([90, 10], 50).score).toBe(0)
  })

  it('returns score = 0 for empty areas or invalid targetArea', () => {
    expect(computeHalveScore([], 50)).toEqual({ score: 0, err: 1 })
    expect(computeHalveScore([50, 50], 0)).toEqual({ score: 0, err: 1 })
  })
})

describe('polygon parsing & splitting geometry', () => {
  const squarePath = 'M 0,0 L 100,0 L 100,100 L 0,100 Z'

  it('parses SVG polygon path and computes Shoelace area', () => {
    const pts = parseSvgPolygon(squarePath)
    expect(pts).toHaveLength(4)
    expect(polygonArea(pts)).toBeCloseTo(10000, 6)
  })

  it('splits a square in half with a single vertical cut', () => {
    const areas = computePieceAreas(squarePath, [{ x1: 50, y1: 0, x2: 50, y2: 100 }])
    expect(areas).toHaveLength(2)
    expect(areas[0]).toBeCloseTo(5000, 4)
    expect(areas[1]).toBeCloseTo(5000, 4)

    const evalRes = evaluateHalve(squarePath, [{ x1: 50, y1: 0, x2: 50, y2: 100 }], 5000)
    expect(evalRes.score).toBe(100)
  })

  it('splits a square into 3 equal thirds using parallel cuts', () => {
    const cuts = [
      { x1: 100 / 3, y1: 0, x2: 100 / 3, y2: 100 },
      { x1: 200 / 3, y1: 0, x2: 200 / 3, y2: 100 },
    ]
    const areas = computePieceAreas(squarePath, cuts)
    expect(areas).toHaveLength(3)
    for (const a of areas) {
      expect(a).toBeCloseTo(10000 / 3, 2)
    }
    expect(evaluateHalve(squarePath, cuts, 10000 / 3).score).toBe(100)
  })

  it('supports T-junction cuts for K=3 without splitting the first third', () => {
    const cuts = [
      { x1: 100 / 3, y1: 0, x2: 100 / 3, y2: 100 },
      { x1: 100 / 3, y1: 50, x2: 100, y2: 50 },
    ]
    const areas = computePieceAreas(squarePath, cuts)
    expect(areas).toHaveLength(3)
    for (const a of areas) {
      expect(a).toBeCloseTo(10000 / 3, 2)
    }
    expect(evaluateHalve(squarePath, cuts, 10000 / 3).score).toBe(100)
  })

  it('supports T-junction cuts for K=4 (quarters)', () => {
    const cuts = [
      { x1: 50, y1: 0, x2: 50, y2: 100 },
      { x1: 0, y1: 50, x2: 50, y2: 50 },
      { x1: 50, y1: 50, x2: 100, y2: 50 },
    ]
    const areas = computePieceAreas(squarePath, cuts)
    expect(areas).toHaveLength(4)
    for (const a of areas) {
      expect(a).toBeCloseTo(2500, 2)
    }
    expect(evaluateHalve(squarePath, cuts, 2500).score).toBe(100)
  })

  it('splits a non-convex star-like generated polygon cleanly and conserves total area', () => {
    const { publicPayload, serverKey } = generate(12345, '2026-11-28')
    const poly = parseSvgPolygon(publicPayload.polygonSvgPath)
    const polyArea = polygonArea(poly)

    const pieces = splitPolygonByCuts(poly, [{ x1: 0, y1: 50, x2: 100, y2: 50 }])
    expect(pieces.length).toBeGreaterThanOrEqual(2)
    const sumAreas = pieces.reduce((acc, p) => acc + polygonArea(p), 0)
    expect(sumAreas).toBeCloseTo(polyArea, 2)
    expect(sumAreas).toBeCloseTo(serverKey.totalArea, -1)
  })

  it('handles non-convex U-shape cut across two prongs into 3 pieces', () => {
    const uShape = 'M 10,10 L 30,10 L 30,60 L 70,60 L 70,10 L 90,10 L 90,90 L 10,90 Z'
    const areas = computePieceAreas(uShape, [{ x1: 0, y1: 30, x2: 100, y2: 30 }])
    // Left prong top: 20*20 = 400; Right prong top: 20*20 = 400; Bottom U base: 4400 - 800 = 3600
    expect(areas).toHaveLength(3)
    const sorted = [...areas].sort((a, b) => a - b)
    expect(sorted[0]).toBeCloseTo(400, 2)
    expect(sorted[1]).toBeCloseTo(400, 2)
    expect(sorted[2]).toBeCloseTo(3600, 2)
  })

  it('does not split when a segment ends strictly inside the polygon (dangling cut)', () => {
    const areas = computePieceAreas(squarePath, [{ x1: 0, y1: 50, x2: 50, y2: 50 }])
    expect(areas).toHaveLength(1)
    expect(areas[0]).toBeCloseTo(10000, 4)
  })
})
