import { mulberry32 } from '../../../shared/seed'

const K_BY_WEEKDAY = [2, 3, 4, 5, 2, 3, 4] // Sun=2, Mon=3, Tue=4, Wed=5, Thu=2, Fri=3, Sat=4

export interface HalvePublicPayload {
  polygonSvgPath: string
  K: number
  forbiddenZones: Array<{ cx: number; cy: number; r: number }>
  totalArea: number
}

export interface HalveServerKey {
  targetArea: number
  totalArea: number
  K: number
}

function generatePolygon(rng: () => number): {
  path: string
  area: number
  points: Array<[number, number]>
} {
  const cx = 50
  const cy = 50
  const baseR = 25 + rng() * 15 // radius 25-40
  const numPoints = 5 + Math.floor(rng() * 4) // 5-8 points
  const points: Array<[number, number]> = []

  for (let i = 0; i < numPoints; i++) {
    const angle = (2 * Math.PI * i) / numPoints - Math.PI / 2
    const r = Math.min(48, baseR * (0.7 + rng() * 0.6))
    points.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)])
  }

  // Shoelace formula for polygon area
  let area = 0
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length
    area += points[i][0] * points[j][1]
    area -= points[j][0] * points[i][1]
  }
  area = Math.abs(area) / 2

  const path = `M ${points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')} Z`
  return { path, area, points }
}

export function generate(
  seed: number,
  date: string,
): { publicPayload: HalvePublicPayload; serverKey: HalveServerKey } {
  const rng = mulberry32(seed)
  const dow = new Date(date + 'T00:00:00Z').getUTCDay()
  const K = K_BY_WEEKDAY[dow]

  const { path, area } = generatePolygon(rng)

  const numForbidden = Math.floor(rng() * 3) // 0-2 forbidden zones
  const forbiddenZones = Array.from({ length: numForbidden }, () => ({
    cx: 20 + rng() * 60,
    cy: 20 + rng() * 60,
    r: 3 + rng() * 5,
  }))

  return {
    publicPayload: {
      polygonSvgPath: path,
      K,
      forbiddenZones,
      totalArea: Math.round(area),
    },
    serverKey: {
      targetArea: area / K,
      totalArea: area,
      K,
    },
  }
}
