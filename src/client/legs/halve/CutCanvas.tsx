import { useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  lineIntersectsCircle,
  parseSvgPolygon,
  pointsToSvgPath,
  snapPointToGeometry,
  type CutLine,
  type ForbiddenZone,
  type Point,
} from '../../../shared/halveGeometry'
import { Button } from '../../ui/Button'

export interface CutCanvasProps {
  polygonSvgPath: string
  forbiddenZones: ForbiddenZone[]
  committedCuts: CutLine[]
  draftCut: CutLine | null
  onDraftChange: (cut: CutLine | null) => void
  onCommitCut: (cut: CutLine) => void
  onForbiddenDrag?: () => void
  disabled?: boolean
  revealed?: boolean
  piecePolygons?: Point[][]
}

const PIECE_FILL_OPACITIES = [0.22, 0.36, 0.16, 0.3, 0.42]

function roundCoord(n: number): number {
  return Math.round(Math.max(0, Math.min(100, n)) * 10) / 10
}

function parseInputCoord(raw: string, fallback: number): number {
  const n = Number(raw)
  if (!Number.isFinite(n)) return fallback
  return Math.max(0, Math.min(100, n))
}

export function CutCanvas({
  polygonSvgPath,
  forbiddenZones,
  committedCuts,
  draftCut,
  onDraftChange,
  onCommitCut,
  onForbiddenDrag,
  disabled = false,
  revealed = false,
  piecePolygons = [],
}: CutCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const dragStartRef = useRef<Point | null>(null)
  const [dragging, setDragging] = useState(false)
  const [snapIndicator, setSnapIndicator] = useState<Point | null>(null)

  const polyPoints = useMemo(() => parseSvgPolygon(polygonSvgPath), [polygonSvgPath])

  const getSvgCoords = (clientX: number, clientY: number): Point | null => {
    const svg = svgRef.current
    if (!svg) return null
    const rect = svg.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const rawX = ((clientX - rect.left) / rect.width) * 100
    const rawY = ((clientY - rect.top) / rect.height) * 100
    const clamped: Point = {
      x: roundCoord(rawX),
      y: roundCoord(rawY),
    }
    const snapped = snapPointToGeometry(clamped, polyPoints, committedCuts, 2.2)
    return {
      x: roundCoord(snapped.point.x),
      y: roundCoord(snapped.point.y),
    }
  }

  const checkSnap = (clientX: number, clientY: number): { pt: Point; snapped: boolean } | null => {
    const svg = svgRef.current
    if (!svg) return null
    const rect = svg.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const clamped: Point = {
      x: roundCoord(((clientX - rect.left) / rect.width) * 100),
      y: roundCoord(((clientY - rect.top) / rect.height) * 100),
    }
    const res = snapPointToGeometry(clamped, polyPoints, committedCuts, 2.2)
    return {
      pt: { x: roundCoord(res.point.x), y: roundCoord(res.point.y) },
      snapped: res.snapped,
    }
  }

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled || revealed) return
    const info = checkSnap(e.clientX, e.clientY)
    if (!info) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStartRef.current = info.pt
    setDragging(true)
    setSnapIndicator(info.snapped ? info.pt : null)
    onDraftChange({ x1: info.pt.x, y1: info.pt.y, x2: info.pt.x, y2: info.pt.y })
  }

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging || !dragStartRef.current || disabled || revealed) return
    const info = checkSnap(e.clientX, e.clientY)
    if (!info) return
    setSnapIndicator(info.snapped ? info.pt : null)
    onDraftChange({
      x1: dragStartRef.current.x,
      y1: dragStartRef.current.y,
      x2: info.pt.x,
      y2: info.pt.y,
    })
  }

  const finishDrag = (e: PointerEvent<SVGSVGElement>, cancelled: boolean) => {
    if (!dragging) return
    const start = dragStartRef.current
    dragStartRef.current = null
    setDragging(false)
    setSnapIndicator(null)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }

    if (cancelled || !start || disabled || revealed) return
    const end = getSvgCoords(e.clientX, e.clientY) ?? start
    const cut: CutLine = { x1: start.x, y1: start.y, x2: end.x, y2: end.y }
    const len = Math.hypot(cut.x2 - cut.x1, cut.y2 - cut.y1)

    if (len < 3) {
      onDraftChange(null)
      return
    }

    const hitsForbidden = forbiddenZones.some((z) => lineIntersectsCircle(cut, z))
    if (hitsForbidden) {
      onDraftChange(cut)
      onForbiddenDrag?.()
      return
    }

    onCommitCut(cut)
  }

  const draftHitsForbidden = useMemo(() => {
    if (!draftCut) return false
    return forbiddenZones.some((z) => lineIntersectsCircle(draftCut, z))
  }, [draftCut, forbiddenZones])

  const draftLengthOk = useMemo(() => {
    if (!draftCut) return false
    return Math.hypot(draftCut.x2 - draftCut.x1, draftCut.y2 - draftCut.y1) >= 1
  }, [draftCut])

  const currentInputs: CutLine = draftCut ?? { x1: 0, y1: 50, x2: 100, y2: 50 }

  const updateCoord = (field: keyof CutLine, value: string) => {
    const nextVal = parseInputCoord(value, currentInputs[field])
    onDraftChange({
      ...currentInputs,
      [field]: nextVal,
    })
  }

  return (
    <div className="halve-canvas-wrap">
      <div className="halve-stage">
        <svg
          ref={svgRef}
          viewBox="0 0 100 100"
          className={`halve-svg${disabled || revealed ? ' halve-svg--locked' : ''}`}
          role="img"
          aria-label="Polygon cutting canvas in 0 to 100 coordinate space"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, true)}
        >
          <defs>
            <pattern
              id="halve-forbidden-hatch"
              width="4"
              height="4"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="4"
                stroke="var(--c-fewer)"
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
            </pattern>
          </defs>

          {/* Subtle coordinate grid */}
          <g className="halve-grid" aria-hidden="true">
            {[25, 50, 75].map((pos) => (
              <g key={pos}>
                <line x1={pos} y1={0} x2={pos} y2={100} />
                <line x1={0} y1={pos} x2={100} y2={pos} />
              </g>
            ))}
            <text x="2" y="6" className="halve-grid-label">0</text>
            <text x="48" y="6" className="halve-grid-label">50</text>
            <text x="90" y="6" className="halve-grid-label">100</text>
            <text x="2" y="51.5" className="halve-grid-label">50</text>
            <text x="2" y="98" className="halve-grid-label">100</text>
          </g>

          {/* Base polygon or revealed partition pieces */}
          {revealed && piecePolygons.length > 0 ? (
            <g className="halve-pieces">
              {piecePolygons.map((pts, idx) => (
                <path
                  key={idx}
                  d={pointsToSvgPath(pts)}
                  className="halve-piece-fill"
                  fill="var(--c-halve)"
                  fillOpacity={PIECE_FILL_OPACITIES[idx % PIECE_FILL_OPACITIES.length]}
                  stroke="var(--c-ink)"
                  strokeWidth="0.8"
                  strokeLinejoin="round"
                />
              ))}
              <path
                d={polygonSvgPath}
                className="halve-poly-outline-reveal"
                fill="none"
                stroke="var(--c-halve)"
                strokeWidth="1.8"
                strokeLinejoin="round"
                pathLength={100}
              />
            </g>
          ) : (
            <path
              d={polygonSvgPath}
              className="halve-poly"
            />
          )}

          {/* Forbidden zones */}
          {forbiddenZones.map((zone, idx) => (
            <g key={idx} className="halve-forbidden">
              <circle
                cx={zone.cx}
                cy={zone.cy}
                r={zone.r}
                fill="url(#halve-forbidden-hatch)"
                stroke="var(--c-fewer)"
                strokeWidth="1.1"
                strokeDasharray="2 1.5"
              />
            </g>
          ))}

          {/* Committed cuts */}
          {committedCuts.map((cut, idx) => (
            <g key={idx} className="halve-cut-locked">
              <line
                x1={cut.x1}
                y1={cut.y1}
                x2={cut.x2}
                y2={cut.y2}
                stroke="var(--c-ink)"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <circle cx={cut.x1} cy={cut.y1} r="1.4" fill="var(--c-halve)" />
              <circle cx={cut.x2} cy={cut.y2} r="1.4" fill="var(--c-halve)" />
            </g>
          ))}

          {/* Active draft / drag line */}
          {!revealed && draftCut && (
            <g className="halve-cut-draft-group">
              <line
                x1={draftCut.x1}
                y1={draftCut.y1}
                x2={draftCut.x2}
                y2={draftCut.y2}
                stroke={draftHitsForbidden ? 'var(--c-fewer)' : 'var(--c-halve)'}
                strokeWidth="1.5"
                strokeDasharray="2.5 1.8"
                strokeLinecap="round"
              />
              <circle
                cx={draftCut.x1}
                cy={draftCut.y1}
                r="1.7"
                fill={draftHitsForbidden ? 'var(--c-fewer)' : 'var(--c-halve)'}
              />
              <circle
                cx={draftCut.x2}
                cy={draftCut.y2}
                r="1.7"
                fill={draftHitsForbidden ? 'var(--c-fewer)' : 'var(--c-halve)'}
              />
            </g>
          )}

          {snapIndicator && (
            <circle
              cx={snapIndicator.x}
              cy={snapIndicator.y}
              r="2.6"
              fill="none"
              stroke="var(--c-halve)"
              strokeWidth="0.9"
            />
          )}
        </svg>
      </div>

      {!revealed && (
        <div className="halve-coords" aria-label="Numeric cut coordinates">
          <div className="halve-coords__grid">
            <label className="halve-coord-field">
              <span className="halve-coord-field__label">x1</span>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={currentInputs.x1}
                disabled={disabled}
                onChange={(e) => updateCoord('x1', e.target.value)}
                className="halve-coord-input"
              />
            </label>
            <label className="halve-coord-field">
              <span className="halve-coord-field__label">y1</span>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={currentInputs.y1}
                disabled={disabled}
                onChange={(e) => updateCoord('y1', e.target.value)}
                className="halve-coord-input"
              />
            </label>
            <label className="halve-coord-field">
              <span className="halve-coord-field__label">x2</span>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={currentInputs.x2}
                disabled={disabled}
                onChange={(e) => updateCoord('x2', e.target.value)}
                className="halve-coord-input"
              />
            </label>
            <label className="halve-coord-field">
              <span className="halve-coord-field__label">y2</span>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={currentInputs.y2}
                disabled={disabled}
                onChange={(e) => updateCoord('y2', e.target.value)}
                className="halve-coord-input"
              />
            </label>
          </div>
          <Button
            onClick={() => onCommitCut(currentInputs)}
            disabled={
              disabled ||
              (draftCut !== null && (!draftLengthOk || draftHitsForbidden))
            }
            fullWidth
          >
            Commit cut
          </Button>
        </div>
      )}
    </div>
  )
}
