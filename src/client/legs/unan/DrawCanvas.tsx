import { useCallback, useRef, useState, type PointerEvent } from 'react'
import type { Stroke } from '../../../shared/types'

export interface DrawCanvasProps {
  strokes: Stroke[]
  onChange: (strokes: Stroke[]) => void
  disabled?: boolean
  maxStrokes?: number
}

function formatPoints(pts: Array<{ x: number; y: number }>): string {
  return pts.map((p) => `${p.x},${p.y}`).join(' ')
}

export function DrawCanvas({
  strokes,
  onChange,
  disabled = false,
  maxStrokes = 6,
}: DrawCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [currentStroke, setCurrentStroke] = useState<Array<{ x: number; y: number }> | null>(null)
  const isDrawingRef = useRef(false)
  const activePointerIdRef = useRef<number | null>(null)
  const pointsRef = useRef<Array<{ x: number; y: number }>>([])
  const strokesRef = useRef(strokes)
  strokesRef.current = strokes

  const isMaxStrokes = strokes.length >= maxStrokes
  const canDraw = !disabled && !isMaxStrokes

  const getCoordinates = useCallback(
    (e: PointerEvent<SVGSVGElement>): { x: number; y: number } | null => {
      const svg = svgRef.current
      if (!svg) return null
      const rect = svg.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return null

      const rawX = ((e.clientX - rect.left) / rect.width) * 100
      const rawY = ((e.clientY - rect.top) / rect.height) * 100

      const clampedX = Math.max(0, Math.min(100, rawX))
      const clampedY = Math.max(0, Math.min(100, rawY))

      return {
        x: Math.round(clampedX * 10) / 10,
        y: Math.round(clampedY * 10) / 10,
      }
    },
    [],
  )

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (!canDraw || isDrawingRef.current) return
    const pt = getCoordinates(e)
    if (!pt) return

    try {
      e.currentTarget.setPointerCapture(e.pointerId)
      activePointerIdRef.current = e.pointerId
    } catch {
      // ignore pointer capture error on unsupported environments
    }

    isDrawingRef.current = true
    pointsRef.current = [pt]
    setCurrentStroke([pt])
  }

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!isDrawingRef.current) return
    const pt = getCoordinates(e)
    if (!pt) return

    const pts = pointsRef.current
    if (pts.length === 0) return

    const last = pts[pts.length - 1]
    const distSq = (pt.x - last.x) ** 2 + (pt.y - last.y) ** 2
    // Minimum move threshold (0.5 squared = 0.25)
    if (distSq >= 0.25) {
      pts.push(pt)
      setCurrentStroke([...pts])
    }
  }

  const commitStroke = useCallback(() => {
    if (!isDrawingRef.current) return
    isDrawingRef.current = false

    const pts = pointsRef.current
    if (pts.length > 0) {
      onChange([...strokesRef.current, { points: [...pts] }])
    }
    pointsRef.current = []
    setCurrentStroke(null)

    if (activePointerIdRef.current !== null && svgRef.current) {
      try {
        svgRef.current.releasePointerCapture(activePointerIdRef.current)
      } catch {
        // ignore
      }
      activePointerIdRef.current = null
    }
  }, [onChange])

  const handlePointerUp = () => {
    commitStroke()
  }

  const handlePointerCancel = () => {
    commitStroke()
  }

  return (
    <div className="unan-canvas-container" aria-label="Drawing canvas container">
      <svg
        ref={svgRef}
        viewBox="0 0 100 100"
        className={`unan-canvas-svg ${!canDraw ? 'unan-canvas-svg--disabled' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        role="application"
        aria-label={`Drawing canvas. ${strokes.length} of ${maxStrokes} strokes used.`}
      >
        <title>Drawing Canvas</title>

        {/* Drafting Grid Background */}
        <defs>
          <pattern id="unanGrid" width="12.5" height="12.5" patternUnits="userSpaceOnUse">
            <path
              d="M 12.5 0 L 0 0 0 12.5"
              fill="none"
              stroke="var(--c-border)"
              strokeWidth="0.4"
              opacity="0.6"
            />
          </pattern>
        </defs>

        <rect width="100" height="100" fill="var(--c-surface)" rx="4" />
        <rect width="100" height="100" fill="url(#unanGrid)" rx="4" />

        {/* Completed Strokes */}
        {strokes.map((stroke, index) => {
          if (!stroke.points || stroke.points.length === 0) return null
          if (stroke.points.length === 1) {
            return (
              <circle
                key={index}
                cx={stroke.points[0].x}
                cy={stroke.points[0].y}
                r="1.8"
                fill="var(--c-ink)"
              />
            )
          }
          return (
            <polyline
              key={index}
              points={formatPoints(stroke.points)}
              fill="none"
              stroke="var(--c-ink)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )
        })}

        {/* Current Active Stroke */}
        {currentStroke && currentStroke.length > 0 && (
          currentStroke.length === 1 ? (
            <circle
              cx={currentStroke[0].x}
              cy={currentStroke[0].y}
              r="1.8"
              fill="var(--c-accent-unan)"
            />
          ) : (
            <polyline
              points={formatPoints(currentStroke)}
              fill="none"
              stroke="var(--c-accent-unan)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )
        )}
      </svg>

      {/* Stroke Limit Pill */}
      <div className="unan-stroke-pill" aria-live="polite">
        <span className="unan-stroke-pill__count">
          Strokes: <strong>{strokes.length}</strong> / {maxStrokes}
        </span>
        {isMaxStrokes && (
          <span className="unan-stroke-pill__status">Max strokes reached</span>
        )}
      </div>
    </div>
  )
}
