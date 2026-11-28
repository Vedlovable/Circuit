import type { BlinkPart, BlinkScene } from '../../../shared/content/blinkParts'

export type BlinkPublicPart = Omit<
  BlinkPart,
  'isAnomaly' | 'anomalyCategory' | 'anomalyDescription'
>

export interface BlinkPublicPayload {
  sceneId: string
  template: BlinkScene['template']
  parts: BlinkPublicPart[]
}

export interface PartBounds {
  x: number
  y: number
  w: number
  h: number
  cx: number
  cy: number
}

export const MIN_HIT_SVG_UNITS = 16

export function getPartBounds(part: BlinkPublicPart): PartBounds {
  if (part.shape === 'rect') {
    const w = Math.max(1, part.w ?? 10)
    const h = Math.max(1, part.h ?? 10)
    return {
      x: part.x,
      y: part.y,
      w,
      h,
      cx: part.x + w / 2,
      cy: part.y + h / 2,
    }
  }

  if (part.shape === 'circle') {
    const r = Math.max(1, part.r ?? 8)
    return {
      x: part.x - r,
      y: part.y - r,
      w: r * 2,
      h: r * 2,
      cx: part.x,
      cy: part.y,
    }
  }

  if (part.shape === 'poly' && part.points) {
    const coords = part.points
      .trim()
      .split(/\s+/)
      .map((pair) => {
        const [px, py] = pair.split(',').map(Number)
        return {
          x: part.x + (Number.isFinite(px) ? px : 0),
          y: part.y + (Number.isFinite(py) ? py : 0),
        }
      })

    if (coords.length > 0) {
      let minX = coords[0].x
      let maxX = coords[0].x
      let minY = coords[0].y
      let maxY = coords[0].y
      for (const pt of coords) {
        if (pt.x < minX) minX = pt.x
        if (pt.x > maxX) maxX = pt.x
        if (pt.y < minY) minY = pt.y
        if (pt.y > maxY) maxY = pt.y
      }
      const w = Math.max(1, maxX - minX)
      const h = Math.max(1, maxY - minY)
      return {
        x: minX,
        y: minY,
        w,
        h,
        cx: minX + w / 2,
        cy: minY + h / 2,
      }
    }
  }

  return {
    x: part.x,
    y: part.y,
    w: 14,
    h: 14,
    cx: part.x + 7,
    cy: part.y + 7,
  }
}

export function getHitRect(bounds: PartBounds): {
  x: number
  y: number
  w: number
  h: number
} {
  const w = Math.max(bounds.w, MIN_HIT_SVG_UNITS)
  const h = Math.max(bounds.h, MIN_HIT_SVG_UNITS)
  const x = Math.max(0, Math.min(100 - w, bounds.cx - w / 2))
  const y = Math.max(0, Math.min(100 - h, bounds.cy - h / 2))
  return { x, y, w, h }
}

export function distanceToBounds(px: number, py: number, b: PartBounds): number {
  const dx = px < b.x ? b.x - px : px > b.x + b.w ? px - (b.x + b.w) : 0
  const dy = py < b.y ? b.y - py : py > b.y + b.h ? py - (b.y + b.h) : 0
  return Math.hypot(dx, dy)
}

export function sortPartsBackToFront(parts: BlinkPublicPart[]): BlinkPublicPart[] {
  return parts
    .map((part, idx) => {
      const bounds = getPartBounds(part)
      const isFullSpan = part.shape === 'rect' && (part.w ?? 0) >= 90
      return {
        part,
        idx,
        isFullSpan,
        area: bounds.w * bounds.h,
      }
    })
    .sort((a, b) => {
      if (a.isFullSpan !== b.isFullSpan) return a.isFullSpan ? -1 : 1
      if (b.area !== a.area) return b.area - a.area
      return a.idx - b.idx
    })
    .map((entry) => entry.part)
}
