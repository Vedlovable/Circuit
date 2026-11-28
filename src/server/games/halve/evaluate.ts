import {
  computePieceAreas,
  lineIntersectsCircle,
  parseSvgPolygon,
  polygonArea,
  splitPolygonByCut,
  splitPolygonByCuts,
  type CutLine,
  type ForbiddenZone,
  type Point,
} from '../../../shared/halveGeometry'

export type { CutLine, ForbiddenZone, Point }
export {
  computePieceAreas,
  lineIntersectsCircle,
  parseSvgPolygon,
  polygonArea,
  splitPolygonByCut,
  splitPolygonByCuts,
}

export interface HalveEvalResult {
  score: number
  areas: number[]
  targetArea: number
  err: number
}

export function computeHalveScore(
  areas: number[],
  targetArea: number,
): { score: number; err: number } {
  if (areas.length === 0 || targetArea <= 0) return { score: 0, err: 1.0 }

  let maxErr = 0
  for (const a of areas) {
    const e = Math.abs(a - targetArea) / targetArea
    if (e > maxErr) maxErr = e
  }

  let score = 0
  if (maxErr < 0.005) {
    score = 100
  } else if (maxErr >= 0.6) {
    score = 0
  } else {
    score = Math.round(100 * Math.exp(-4 * maxErr))
  }

  return { score, err: maxErr }
}

export function evaluateHalve(
  polygonSvgPath: string,
  cuts: CutLine[],
  targetArea: number,
  forbiddenZones: ForbiddenZone[] = [],
): HalveEvalResult {
  for (const cut of cuts) {
    for (const zone of forbiddenZones) {
      if (lineIntersectsCircle(cut, zone)) {
        throw new Error('FORBIDDEN_ZONE_INTERSECTION')
      }
    }
  }

  const areas = computePieceAreas(polygonSvgPath, cuts)
  const { score, err } = computeHalveScore(areas, targetArea)

  return {
    score,
    areas,
    targetArea,
    err,
  }
}
