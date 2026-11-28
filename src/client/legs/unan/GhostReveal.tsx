import { useEffect, useRef } from 'react'
import { Button } from '../../ui/Button'

export interface GhostRevealProps {
  word: string
  playerGrid: number[] // length 1024
  anchorGrid: number[] // length 1024
  iou: number // 0.0 - 1.0
  score: number // 0 - 100
  totalScore?: number
  onContinue: () => void
}

export function GhostReveal({
  word,
  playerGrid,
  anchorGrid,
  iou,
  score,
  totalScore,
  onContinue,
}: GhostRevealProps) {
  const continueBtnRef = useRef<HTMLButtonElement>(null)
  const pct = Math.round(iou * 100)

  useEffect(() => {
    continueBtnRef.current?.focus()
  }, [])

  // Calculate cell breakdown
  let intersectionCount = 0
  let playerOnlyCount = 0
  let anchorOnlyCount = 0

  for (let i = 0; i < 1024; i++) {
    const p = playerGrid[i] ? 1 : 0
    const a = anchorGrid[i] ? 1 : 0
    if (p && a) intersectionCount++
    else if (p) playerOnlyCount++
    else if (a) anchorOnlyCount++
  }

  return (
    <div className="unan-reveal" aria-label="UNANIMOUS Results Reveal">
      <header className="unan-reveal__header">
        <span className="eyebrow" style={{ color: 'var(--c-accent-unan)' }}>
          Leg 4 Result · UNANIMOUS
        </span>
        <h2 className="unan-reveal__word">{word.toUpperCase()}</h2>
        <div className="unan-reveal__scores">
          <div className="unan-reveal__score-badge">
            <span className="unan-reveal__score-num">{score}</span>
            <span className="unan-reveal__score-label">Leg Score</span>
          </div>
          <div className="unan-reveal__score-badge">
            <span className="unan-reveal__score-num">{pct}%</span>
            <span className="unan-reveal__score-label">Crowd Match</span>
          </div>
          {totalScore !== undefined && (
            <div className="unan-reveal__score-badge unan-reveal__score-badge--total">
              <span className="unan-reveal__score-num">{totalScore}</span>
              <span className="unan-reveal__score-label">Final Circuit</span>
            </div>
          )}
        </div>
      </header>

      {/* Typicality Indicator Meter */}
      <div className="unan-typicality">
        <div className="unan-typicality__header">
          <span className="unan-typicality__title">Typicality Index</span>
          <span className="unan-typicality__value">{pct}% IoU Overlap</span>
        </div>
        <div
          className="unan-typicality__track"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Crowd match percentage"
        >
          <div
            className="unan-typicality__fill"
            style={{ width: `${pct}%`, backgroundColor: 'var(--c-accent-unan)' }}
          />
        </div>
      </div>

      {/* 32x32 Rasterized Overlay Grid */}
      <div className="unan-grid-frame">
        <svg
          viewBox="0 0 32 32"
          className="unan-grid-svg"
          aria-label={`32 by 32 pixel comparison grid for ${word}`}
          role="img"
        >
          <title>{`Drawing comparison for ${word}`}</title>
          <rect width="32" height="32" fill="var(--c-surface)" />

          {/* Render cells */}
          {Array.from({ length: 32 }, (_, y) =>
            Array.from({ length: 32 }, (_, x) => {
              const idx = y * 32 + x
              const p = playerGrid[idx] ? 1 : 0
              const a = anchorGrid[idx] ? 1 : 0

              if (!p && !a) return null

              if (p && a) {
                // Overlap: strong accent rose
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={y}
                    width={1}
                    height={1}
                    fill="var(--c-accent-unan)"
                  />
                )
              }

              if (p) {
                // Player only: medium rose
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={y}
                    width={1}
                    height={1}
                    fill="var(--c-unan)"
                    opacity={0.85}
                  />
                )
              }

              // Anchor only: muted ink
              return (
                <rect
                  key={idx}
                  x={x}
                  y={y}
                  width={1}
                  height={1}
                  fill="var(--c-ink-muted)"
                  opacity={0.35}
                />
              )
            }),
          )}
        </svg>

        {/* Legend */}
        <div className="unan-legend">
          <div className="unan-legend__item">
            <span
              className="unan-legend__swatch"
              style={{ backgroundColor: 'var(--c-accent-unan)' }}
            />
            <span className="unan-legend__text">
              Overlap ({intersectionCount})
            </span>
          </div>
          <div className="unan-legend__item">
            <span
              className="unan-legend__swatch"
              style={{ backgroundColor: 'var(--c-unan)' }}
            />
            <span className="unan-legend__text">
              Your Stroke ({playerOnlyCount})
            </span>
          </div>
          <div className="unan-legend__item">
            <span
              className="unan-legend__swatch"
              style={{ backgroundColor: 'var(--c-ink-muted)', opacity: 0.5 }}
            />
            <span className="unan-legend__text">
              Crowd Ghost ({anchorOnlyCount})
            </span>
          </div>
        </div>
      </div>

      <div className="unan-reveal__actions">
        <Button
          ref={continueBtnRef}
          onClick={onContinue}
          fullWidth
        >
          View Final Circuit Card →
        </Button>
      </div>
    </div>
  )
}
