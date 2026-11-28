import type { LegScores } from '../../shared/types'
import { LEG_ORDER, LEGS } from '../lib/legs'

export interface GlyphRowProps {
  scores: Partial<LegScores>
}

interface GlyphSpec {
  label: string
  fill: string
  isEmpty: boolean
  tier: 'great' | 'good' | 'ok' | 'miss' | 'empty'
}

function getGlyphSpec(score: number | undefined | null): GlyphSpec {
  if (score === undefined || score === null) {
    return {
      label: 'Not played',
      fill: 'none',
      isEmpty: true,
      tier: 'empty'
    }
  }
  if (score >= 90) {
    return {
      label: 'Excellent',
      fill: 'var(--c-glyph-great)',
      isEmpty: false,
      tier: 'great'
    }
  }
  if (score >= 70) {
    return {
      label: 'Good',
      fill: 'var(--c-glyph-good)',
      isEmpty: false,
      tier: 'good'
    }
  }
  if (score >= 40) {
    return {
      label: 'OK',
      fill: 'var(--c-glyph-ok)',
      isEmpty: false,
      tier: 'ok'
    }
  }
  return {
    label: 'Miss',
    fill: 'var(--c-glyph-miss)',
    isEmpty: false,
    tier: 'miss'
  }
}

export function scoreToShareEmoji(score: number | undefined | null): string {
  if (score === undefined || score === null) return '⬜'
  if (score >= 90) return '🟩'
  if (score >= 70) return '🟨'
  if (score >= 40) return '🟧'
  return '⬛'
}

export function formatShareGlyphs(scores: Partial<LegScores>): string {
  return LEG_ORDER.map((legId) => scoreToShareEmoji(scores[legId])).join('')
}

export function GlyphRow({ scores }: GlyphRowProps) {
  return (
    <div className="glyph-row" role="group" aria-label="Leg score glyphs">
      {LEG_ORDER.map((legId) => {
        const spec = getGlyphSpec(scores[legId])
        const legName = LEGS[legId].name
        const ariaLabel = `${legName}: ${spec.label}`

        return (
          <span key={legId} className="glyph-item">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              role="img"
              aria-label={ariaLabel}
            >
              {spec.isEmpty ? (
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  fill="none"
                  stroke="var(--c-ink-muted)"
                  strokeWidth="2"
                />
              ) : (
                <>
                  <rect
                    x="2"
                    y="2"
                    width="20"
                    height="20"
                    rx="4"
                    fill={spec.fill}
                  />
                  {spec.tier === 'great' && (
                    <path
                      d="M7.5 12.5L10.5 15.5L16.5 9"
                      fill="none"
                      stroke="var(--c-on-ink)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {spec.tier === 'good' && (
                    <circle cx="12" cy="12" r="3" fill="var(--c-ink)" />
                  )}
                  {spec.tier === 'ok' && (
                    <line
                      x1="8"
                      y1="12"
                      x2="16"
                      y2="12"
                      stroke="var(--c-on-ink)"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  )}
                  {spec.tier === 'miss' && (
                    <path
                      d="M8.5 8.5L15.5 15.5M15.5 8.5L8.5 15.5"
                      fill="none"
                      stroke="var(--c-on-ink)"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  )}
                </>
              )}
            </svg>
          </span>
        )
      })}
    </div>
  )
}
