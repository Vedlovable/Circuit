import { useMemo, useRef, type KeyboardEvent, type MouseEvent } from 'react'
import {
  distanceToBounds,
  getHitRect,
  getPartBounds,
  sortPartsBackToFront,
  type BlinkPublicPart,
  type PartBounds,
} from './geometry'

export interface BlinkSceneProps {
  parts: BlinkPublicPart[]
  sceneDescription?: string
  wrongPartIds: string[]
  revealedPartId?: string
  disabled?: boolean
  onTapPart: (partId: string) => void
}

function renderAnomalyDetails(part: BlinkPublicPart, bounds: PartBounds) {
  if (part.anomalyParam?.key === 'tineCount') {
    const count = Math.max(1, part.anomalyParam.value)
    const cx = bounds.cx
    const topY = bounds.y
    const headY = bounds.y + 4
    const spread = Math.max(2.6, count * 0.9)
    const startX = cx - spread / 2
    const step = count > 1 ? spread / (count - 1) : 0
    return (
      <g className="blink-part__detail" aria-hidden="true">
        <line
          x1={cx}
          y1={headY}
          x2={cx}
          y2={bounds.y + bounds.h + 10}
          stroke="var(--c-ink)"
          strokeWidth={0.9}
          strokeLinecap="round"
        />
        <line
          x1={startX}
          y1={headY}
          x2={startX + spread}
          y2={headY}
          stroke="var(--c-ink)"
          strokeWidth={0.8}
          strokeLinecap="round"
        />
        {Array.from({ length: count }, (_, idx) => {
          const tx = count === 1 ? cx : startX + idx * step
          return (
            <line
              key={idx}
              x1={tx}
              y1={topY}
              x2={tx}
              y2={headY}
              stroke="var(--c-ink)"
              strokeWidth={0.6}
              strokeLinecap="round"
            />
          )
        })}
      </g>
    )
  }

  if (part.anomalyParam?.key === 'numeralCount') {
    const count = Math.max(1, part.anomalyParam.value)
    const r = (part.r ?? 10) * 0.72
    return (
      <g className="blink-part__detail" aria-hidden="true">
        {Array.from({ length: count }, (_, idx) => {
          const angle = (idx / count) * Math.PI * 2 - Math.PI / 2
          const nx = part.x + Math.cos(angle) * r
          const ny = part.y + Math.sin(angle) * r
          return (
            <text
              key={idx}
              x={nx}
              y={ny}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="2.3"
              fontFamily="var(--f-mono)"
              fontWeight="700"
              fill="var(--c-ink)"
            >
              {idx + 1}
            </text>
          )
        })}
        <line
          x1={part.x}
          y1={part.y}
          x2={part.x}
          y2={part.y - r * 0.6}
          stroke="var(--c-ink)"
          strokeWidth={0.6}
          strokeLinecap="round"
        />
        <line
          x1={part.x}
          y1={part.y}
          x2={part.x + r * 0.45}
          y2={part.y + r * 0.15}
          stroke="var(--c-ink)"
          strokeWidth={0.5}
          strokeLinecap="round"
        />
      </g>
    )
  }

  if (part.anomalyParam?.key === 'legCount') {
    const count = Math.max(1, part.anomalyParam.value)
    const seatY = bounds.y + 2
    const legTop = seatY + 2
    const legBottom = bounds.y + bounds.h
    const leftX = bounds.x + 2
    const rightX = bounds.x + bounds.w - 2
    const span = rightX - leftX
    return (
      <g className="blink-part__detail" aria-hidden="true">
        {Array.from({ length: count }, (_, idx) => {
          const lx = count === 1 ? bounds.cx : leftX + (idx / (count - 1)) * span
          return (
            <line
              key={idx}
              x1={lx}
              y1={legTop}
              x2={lx}
              y2={legBottom}
              stroke="var(--c-ink)"
              strokeWidth={1.2}
              strokeLinecap="round"
            />
          )
        })}
      </g>
    )
  }

  if (part.id === 'plate') {
    const innerR = Math.max(2, (part.r ?? 15) * 0.68)
    return (
      <circle
        cx={part.x}
        cy={part.y}
        r={innerR}
        fill="none"
        stroke="var(--c-ink-muted)"
        strokeWidth={0.4}
      />
    )
  }

  if (part.id === 'laptop') {
    return (
      <rect
        x={part.x + 2}
        y={part.y + 2}
        width={(part.w ?? 30) - 4}
        height={(part.h ?? 20) - 6}
        rx={0.8}
        fill="var(--c-base-alt)"
      />
    )
  }

  if (part.id === 'sunflower') {
    return (
      <circle
        cx={part.x}
        cy={part.y}
        r={(part.r ?? 8) * 0.45}
        fill="var(--c-ink)"
      />
    )
  }

  if (part.id === 'mirror') {
    return (
      <line
        x1={part.x + 5}
        y1={part.y + 18}
        x2={part.x + 14}
        y2={part.y + 5}
        stroke="var(--c-border)"
        strokeWidth={0.9}
        strokeLinecap="round"
      />
    )
  }

  if (part.id === 'teacup') {
    return (
      <path
        d={`M ${bounds.x + bounds.w - 1} ${bounds.y + 4} C ${bounds.x + bounds.w + 4} ${bounds.y + 4}, ${bounds.x + bounds.w + 4} ${bounds.y + 11}, ${bounds.x + bounds.w - 1} ${bounds.y + 11}`}
        fill="none"
        stroke="var(--c-ink)"
        strokeWidth={1.1}
      />
    )
  }

  if (part.id === 'kettle') {
    return (
      <g aria-hidden="true">
        <path
          d={`M ${part.x + 3} ${part.y} C ${part.x + 3} ${part.y - 3.5}, ${part.x + 9} ${part.y - 3.5}, ${part.x + 9} ${part.y}`}
          fill="none"
          stroke="var(--c-ink)"
          strokeWidth={0.9}
        />
        <line
          x1={part.x + 2}
          y1={part.y + 4}
          x2={part.x + (part.w ?? 12) - 2}
          y2={part.y + 4}
          stroke="var(--c-ink-muted)"
          strokeWidth={0.5}
        />
      </g>
    )
  }

  return null
}

function renderPartShape(part: BlinkPublicPart) {
  if (part.shape === 'rect') {
    return (
      <rect
        x={part.x}
        y={part.y}
        width={part.w ?? 10}
        height={part.h ?? 10}
        rx={0.8}
        fill={part.fill}
        stroke="var(--c-ink)"
        strokeWidth={0.45}
      />
    )
  }

  if (part.shape === 'circle') {
    return (
      <circle
        cx={part.x}
        cy={part.y}
        r={part.r ?? 8}
        fill={part.fill}
        stroke="var(--c-ink)"
        strokeWidth={0.45}
      />
    )
  }

  if (part.shape === 'poly') {
    return (
      <polygon
        transform={`translate(${part.x}, ${part.y})`}
        points={part.points ?? '0,0 10,0 10,10 0,10'}
        fill={part.fill}
        stroke="var(--c-ink)"
        strokeWidth={0.45}
        strokeLinejoin="round"
      />
    )
  }

  return (
    <text
      x={part.x}
      y={part.y}
      fill={part.fill}
      fontSize="5"
      fontFamily="var(--f-body)"
    >
      {part.label}
    </text>
  )
}

export function BlinkScene({
  parts,
  sceneDescription,
  wrongPartIds,
  revealedPartId,
  disabled = false,
  onTapPart,
}: BlinkSceneProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const partRefs = useRef<Array<SVGGElement | null>>([])

  const orderedParts = useMemo(() => sortPartsBackToFront(parts), [parts])

  const partMetrics = useMemo(
    () =>
      orderedParts.map((part) => {
        const bounds = getPartBounds(part)
        const hitRect = getHitRect(bounds)
        return { part, bounds, hitRect }
      }),
    [orderedParts],
  )

  const resolvePartFromPointer = (
    e: MouseEvent<SVGGElement>,
    fallbackPartId: string,
  ): string => {
    const svg = svgRef.current
    if (!svg || typeof svg.getScreenCTM !== 'function') {
      return fallbackPartId
    }
    const ctm = svg.getScreenCTM()
    if (!ctm) {
      return fallbackPartId
    }
    const inv = ctm.inverse()
    const svgX = e.clientX * inv.a + e.clientY * inv.c + inv.e
    const svgY = e.clientX * inv.b + e.clientY * inv.d + inv.f

    let bestId = fallbackPartId
    let bestDist = Infinity
    let bestArea = Infinity

    for (const { part, bounds, hitRect } of partMetrics) {
      if (wrongPartIds.includes(part.id)) continue
      const inHit =
        svgX >= hitRect.x &&
        svgX <= hitRect.x + hitRect.w &&
        svgY >= hitRect.y &&
        svgY <= hitRect.y + hitRect.h
      if (!inHit) continue

      const dist = distanceToBounds(svgX, svgY, bounds)
      const area = bounds.w * bounds.h
      if (dist < bestDist - 0.01 || (Math.abs(dist - bestDist) <= 0.01 && area < bestArea)) {
        bestDist = dist
        bestArea = area
        bestId = part.id
      }
    }

    return bestId
  }

  const handlePartClick = (e: MouseEvent<SVGGElement>, partId: string) => {
    if (disabled) return
    const resolvedId = resolvePartFromPointer(e, partId)
    if (wrongPartIds.includes(resolvedId)) return
    onTapPart(resolvedId)
  }

  const handlePartKeyDown = (
    e: KeyboardEvent<SVGGElement>,
    partId: string,
    index: number,
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (!disabled && !wrongPartIds.includes(partId)) {
        onTapPart(partId)
      }
      return
    }

    const total = orderedParts.length
    if (total === 0) return

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      const nextIdx = (index + 1) % total
      partRefs.current[nextIdx]?.focus()
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      const prevIdx = (index - 1 + total) % total
      partRefs.current[prevIdx]?.focus()
    }
  }

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 100 100"
      className="blink-scene-svg"
      role="group"
      aria-label={sceneDescription ?? 'Scene with inspectable parts'}
    >
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill="var(--c-surface)"
        aria-hidden="true"
      />

      {partMetrics.map(({ part, bounds, hitRect }, index) => {
        const isWrong = wrongPartIds.includes(part.id)
        const isRevealed = revealedPartId === part.id
        const isPartDisabled = disabled || isWrong

        return (
          <g
            key={part.id}
            ref={(el) => {
              partRefs.current[index] = el
            }}
            data-part-id={part.id}
            className={`blink-part${isWrong ? ' blink-part--wrong' : ''}${isRevealed ? ' blink-part--revealed' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={
              isRevealed
                ? `${part.label} (anomaly)`
                : isWrong
                  ? `${part.label} (checked)`
                  : part.label
            }
            aria-disabled={isPartDisabled ? 'true' : undefined}
            onClick={(e) => handlePartClick(e, part.id)}
            onKeyDown={(e) => handlePartKeyDown(e, part.id, index)}
          >
            <rect
              className="blink-part__hit"
              x={hitRect.x}
              y={hitRect.y}
              width={hitRect.w}
              height={hitRect.h}
              fill="transparent"
            />

            {renderPartShape(part)}
            {renderAnomalyDetails(part, bounds)}

            {isWrong && (
              <g className="blink-part__wrong-mark" aria-hidden="true">
                <circle
                  cx={bounds.cx}
                  cy={bounds.cy}
                  r={3.2}
                  fill="var(--c-surface)"
                  stroke="var(--c-ink-muted)"
                  strokeWidth={0.5}
                />
                <line
                  x1={bounds.cx - 1.4}
                  y1={bounds.cy - 1.4}
                  x2={bounds.cx + 1.4}
                  y2={bounds.cy + 1.4}
                  stroke="var(--c-ink-muted)"
                  strokeWidth={0.6}
                  strokeLinecap="round"
                />
                <line
                  x1={bounds.cx + 1.4}
                  y1={bounds.cy - 1.4}
                  x2={bounds.cx - 1.4}
                  y2={bounds.cy + 1.4}
                  stroke="var(--c-ink-muted)"
                  strokeWidth={0.6}
                  strokeLinecap="round"
                />
              </g>
            )}

            {isRevealed && (
              <rect
                className="blink-part__reveal-ring"
                x={Math.max(0.5, bounds.x - 1.5)}
                y={Math.max(0.5, bounds.y - 1.5)}
                width={Math.min(99, bounds.w + 3)}
                height={Math.min(99, bounds.h + 3)}
                rx={1.5}
                fill="none"
                stroke="var(--c-blink)"
                strokeWidth={1.2}
                aria-hidden="true"
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}
