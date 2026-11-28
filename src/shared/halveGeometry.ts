export interface Point {
  x: number
  y: number
}

export interface CutLine {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface ForbiddenZone {
  cx: number
  cy: number
  r: number
}

const EPS = 1e-6

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export function pointToSegmentDist(p: Point, a: Point, b: Point): { dist: number; closest: Point; t: number } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) {
    return {
      dist: Math.hypot(p.x - a.x, p.y - a.y),
      closest: { x: a.x, y: a.y },
      t: 0,
    }
  }
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1)
  const closest = { x: a.x + t * dx, y: a.y + t * dy }
  return {
    dist: Math.hypot(closest.x - p.x, closest.y - p.y),
    closest,
    t,
  }
}

export function lineIntersectsCircle(cut: CutLine, circle: ForbiddenZone): boolean {
  const dx = cut.x2 - cut.x1
  const dy = cut.y2 - cut.y1
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) {
    return Math.hypot(cut.x1 - circle.cx, cut.y1 - circle.cy) <= circle.r
  }

  const t = clamp(((circle.cx - cut.x1) * dx + (circle.cy - cut.y1) * dy) / lenSq, 0, 1)
  const projX = cut.x1 + t * dx
  const projY = cut.y1 + t * dy
  const dist = Math.hypot(projX - circle.cx, projY - circle.cy)
  return dist <= circle.r
}

export function parseSvgPolygon(polygonSvgPath: string): Point[] {
  const nums = polygonSvgPath.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)
  if (!nums || nums.length < 6) return []

  const points: Point[] = []
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = Number(nums[i])
    const y = Number(nums[i + 1])
    if (Number.isFinite(x) && Number.isFinite(y)) {
      points.push({ x, y })
    }
  }

  if (points.length >= 2) {
    const first = points[0]
    const last = points[points.length - 1]
    if (Math.hypot(first.x - last.x, first.y - last.y) < EPS) {
      points.pop()
    }
  }

  return points
}

export function pointsToSvgPath(points: Point[]): string {
  if (points.length === 0) return ''
  return `M ${points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' L ')} Z`
}

export function polygonArea(points: Point[]): number {
  if (points.length < 3) return 0
  let sum = 0
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length
    sum += points[i].x * points[j].y - points[j].x * points[i].y
  }
  return Math.abs(sum) / 2
}

export function isPointOnPolygonBoundary(p: Point, poly: Point[], tol = 1e-5): boolean {
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    if (pointToSegmentDist(p, a, b).dist <= tol) {
      return true
    }
  }
  return false
}

export function isPointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x
    const yi = poly[i].y
    const xj = poly[j].x
    const yj = poly[j].y

    const intersect =
      yi > p.y !== yj > p.y &&
      p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function cleanPolygonVertices(pts: Point[]): Point[] {
  const out: Point[] = []
  for (const p of pts) {
    if (out.length === 0 || Math.hypot(p.x - out[out.length - 1].x, p.y - out[out.length - 1].y) > EPS) {
      out.push(p)
    }
  }
  if (out.length >= 2 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= EPS) {
    out.pop()
  }
  return out
}

function locateBoundaryPoint(
  p: Point,
  poly: Point[],
): { pos: number; pt: Point } {
  const n = poly.length
  let bestDist = Infinity
  let bestPos = 0
  let bestPt = p

  for (let i = 0; i < n; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % n]
    const { dist, closest, t } = pointToSegmentDist(p, a, b)
    if (dist < bestDist) {
      bestDist = dist
      if (t <= 1e-5) {
        bestPos = i
        bestPt = { x: a.x, y: a.y }
      } else if (t >= 1 - 1e-5) {
        const nextIdx = (i + 1) % n
        bestPos = nextIdx
        bestPt = { x: b.x, y: b.y }
      } else {
        bestPos = i + t
        bestPt = closest
      }
    }
  }

  return { pos: bestPos, pt: bestPt }
}

export function splitPolygonByCut(poly: Point[], cut: CutLine, depth = 0): Point[][] {
  if (depth > 24 || poly.length < 3 || polygonArea(poly) < 1e-4) {
    return [poly]
  }

  const ax = cut.x1
  const ay = cut.y1
  const dx = cut.x2 - ax
  const dy = cut.y2 - ay
  const len = Math.hypot(dx, dy)
  if (len < EPS) {
    return [poly]
  }

  const ts: number[] = [0, 1]
  const n = poly.length

  for (let i = 0; i < n; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % n]
    const ex = q.x - p.x
    const ey = q.y - p.y
    const denom = dx * ey - dy * ex

    if (Math.abs(denom) > 1e-9) {
      const t = ((p.x - ax) * ey - (p.y - ay) * ex) / denom
      const u = ((p.x - ax) * dy - (p.y - ay) * dx) / denom
      if (t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
        ts.push(clamp(t, 0, 1))
      }
    } else {
      const distToLine = Math.abs((p.x - ax) * dy - (p.y - ay) * dx) / len
      if (distToLine <= 1e-5) {
        const lenSq = dx * dx + dy * dy
        const tP = ((p.x - ax) * dx + (p.y - ay) * dy) / lenSq
        const tQ = ((q.x - ax) * dx + (q.y - ay) * dy) / lenSq
        const tStart = Math.max(0, Math.min(tP, tQ))
        const tEnd = Math.min(1, Math.max(tP, tQ))
        if (tStart <= tEnd + 1e-6) {
          ts.push(clamp(tStart, 0, 1), clamp(tEnd, 0, 1))
        }
      }
    }
  }

  ts.sort((a, b) => a - b)
  const uniqueTs: number[] = []
  for (const t of ts) {
    if (uniqueTs.length === 0 || t - uniqueTs[uniqueTs.length - 1] > 1e-6) {
      uniqueTs.push(t)
    }
  }

  if (uniqueTs.length < 2) {
    return [poly]
  }

  for (let k = 0; k < uniqueTs.length - 1; k++) {
    const tA = uniqueTs[k]
    const tB = uniqueTs[k + 1]
    if (tB - tA <= 1e-5) continue

    const tMid = (tA + tB) / 2
    const mid: Point = { x: ax + tMid * dx, y: ay + tMid * dy }

    if (isPointOnPolygonBoundary(mid, poly, 1e-5) || !isPointInPolygon(mid, poly)) {
      continue
    }

    const ptA: Point = { x: ax + tA * dx, y: ay + tA * dy }
    const ptB: Point = { x: ax + tB * dx, y: ay + tB * dy }

    if (
      !isPointOnPolygonBoundary(ptA, poly, 1e-4) ||
      !isPointOnPolygonBoundary(ptB, poly, 1e-4) ||
      Math.hypot(ptA.x - ptB.x, ptA.y - ptB.y) <= 1e-4
    ) {
      continue
    }

    const locA = locateBoundaryPoint(ptA, poly)
    const locB = locateBoundaryPoint(ptB, poly)

    const diff = Math.abs(locA.pos - locB.pos)
    if (diff < 1e-5 || Math.abs(n - diff) < 1e-5) {
      continue
    }

    const first = locA.pos < locB.pos ? locA : locB
    const second = locA.pos < locB.pos ? locB : locA

    const rawPoly1: Point[] = [first.pt]
    for (let v = 0; v < n; v++) {
      if (v > first.pos + 1e-5 && v < second.pos - 1e-5) {
        rawPoly1.push(poly[v])
      }
    }
    rawPoly1.push(second.pt)

    const rawPoly2: Point[] = [second.pt]
    for (let v = 0; v < n; v++) {
      if (v > second.pos + 1e-5) {
        rawPoly2.push(poly[v])
      }
    }
    for (let v = 0; v < n; v++) {
      if (v < first.pos - 1e-5) {
        rawPoly2.push(poly[v])
      }
    }
    rawPoly2.push(first.pt)

    const poly1 = cleanPolygonVertices(rawPoly1)
    const poly2 = cleanPolygonVertices(rawPoly2)

    if (
      poly1.length >= 3 &&
      poly2.length >= 3 &&
      polygonArea(poly1) > 1e-3 &&
      polygonArea(poly2) > 1e-3
    ) {
      return [
        ...splitPolygonByCut(poly1, cut, depth + 1),
        ...splitPolygonByCut(poly2, cut, depth + 1),
      ]
    }
  }

  return [poly]
}

export function splitPolygonByCuts(poly: Point[], cuts: CutLine[]): Point[][] {
  let pieces: Point[][] = poly.length >= 3 ? [poly] : []
  for (const cut of cuts) {
    const nextPieces: Point[][] = []
    for (const piece of pieces) {
      nextPieces.push(...splitPolygonByCut(piece, cut))
    }
    pieces = nextPieces
  }
  return pieces
}

export function computePieceAreas(polygonSvgPath: string, cuts: CutLine[]): number[] {
  const poly = parseSvgPolygon(polygonSvgPath)
  if (poly.length < 3) return []
  const pieces = splitPolygonByCuts(poly, cuts)
  return pieces.map(polygonArea)
}

export function snapPointToGeometry(
  pt: Point,
  poly: Point[],
  committedCuts: CutLine[],
  tolerance = 2.0,
): { point: Point; snapped: boolean } {
  let bestDist = tolerance
  let bestPoint = pt
  let snapped = false

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const { dist, closest } = pointToSegmentDist(pt, a, b)
    if (dist < bestDist) {
      bestDist = dist
      bestPoint = closest
      snapped = true
    }
  }

  for (const cut of committedCuts) {
    const { dist, closest } = pointToSegmentDist(
      pt,
      { x: cut.x1, y: cut.y1 },
      { x: cut.x2, y: cut.y2 },
    )
    if (dist < bestDist) {
      bestDist = dist
      bestPoint = closest
      snapped = true
    }
  }

  return { point: bestPoint, snapped }
}
