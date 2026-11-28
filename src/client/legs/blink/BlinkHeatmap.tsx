import { getPartBounds, type BlinkPublicPart } from './geometry'

export interface BlinkHeatmapProps {
  parts: BlinkPublicPart[]
  heatmap: Record<string, number>
  targetPartId?: string
}

export function BlinkHeatmap({
  parts,
  heatmap,
  targetPartId,
}: BlinkHeatmapProps) {
  const entries = parts
    .map((part) => ({
      part,
      count: heatmap[part.id] ?? 0,
      bounds: getPartBounds(part),
    }))
    .filter((item) => item.count > 0)

  const totalTaps = entries.reduce((sum, item) => sum + item.count, 0)
  const maxCount = entries.reduce((max, item) => Math.max(max, item.count), 1)

  if (totalTaps === 0) {
    return null
  }

  return (
    <svg
      viewBox="0 0 100 100"
      className="blink-heatmap-svg"
      aria-hidden="true"
    >
      {entries.map(({ part, count, bounds }) => {
        const ratio = count / maxCount
        const pct = Math.round((count / totalTaps) * 100)
        const radius = 4.5 + ratio * 5.5
        const fillOpacity = 0.16 + ratio * 0.44
        const isTarget = part.id === targetPartId
        const labelX = Math.max(9, Math.min(91, bounds.cx))
        const labelY = Math.max(6, Math.min(94, bounds.cy))

        return (
          <g key={part.id} className="blink-heatmap-node">
            <circle
              cx={labelX}
              cy={labelY}
              r={radius}
              fill="var(--c-blink)"
              fillOpacity={fillOpacity}
              stroke={isTarget ? 'var(--c-ink)' : 'var(--c-blink)'}
              strokeWidth={isTarget ? 0.9 : 0.5}
              strokeDasharray={isTarget ? undefined : '1.5 1'}
            />
            <rect
              x={labelX - 5.5}
              y={labelY - 2.6}
              width={11}
              height={5.2}
              rx={1.2}
              fill="var(--c-ink)"
              fillOpacity={0.86}
            />
            <text
              x={labelX}
              y={labelY + 0.1}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="3"
              fontFamily="var(--f-mono)"
              fontWeight="700"
              fill="var(--c-on-ink)"
            >
              {pct}%
            </text>
          </g>
        )
      })}
    </svg>
  )
}
