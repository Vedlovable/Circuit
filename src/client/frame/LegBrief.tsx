import { useEffect, useRef } from 'react'
import type { LegId } from '../../shared/types'
import { LEGS } from '../lib/legs'
import { Button } from '../ui/Button'

export interface LegBriefProps {
  legNumber: number
  legName: string
  legId: LegId
  oneLineRule: string
  budgetSeconds: number
  onGo: () => void
}

const LEG_DETAILS: Record<LegId, { category: string; maxPts: number; tips: string[] }> = {
  blink: {
    category: 'PERCEPTION',
    maxPts: 150,
    tips: [
      'Find the single impossible detail hidden in the scene.',
      'Tap accurately: earlier taps score higher.',
      'Three chances before round completes.'
    ]
  },
  halve: {
    category: 'GEOMETRY',
    maxPts: 250,
    tips: [
      'Draw straight cuts across the shape to divide it into equal areas.',
      'Avoid hatched red forbidden zones — cuts crossing them are invalid.',
      'Closer area balance yields maximum geometric score.'
    ]
  },
  machine: {
    category: 'DEDUCTIVE LOGIC',
    maxPts: 300,
    tips: [
      'Probe candidate items to discover which are IN vs OUT.',
      'Deduce the secret pattern behind the classifications.',
      'State the rule for +24 pts or classify the test item for +8 pts.'
    ]
  },
  fewer: {
    category: 'INFORMATION',
    maxPts: 250,
    tips: [
      'Arrange items in order from rank 1 to 8.',
      'Compare pairs head-to-head to reveal decisive facts.',
      'Drag-and-drop or use keyboard arrow buttons to order.'
    ]
  },
  unan: {
    category: 'RAPID SKETCH',
    maxPts: 200,
    tips: [
      'Draw the prompt silhouette in 6 strokes or fewer.',
      'Focus on the most recognizable, unmistakable contours.',
      'Higher crowd consensus agreement earns maximum score.'
    ]
  }
}

export function LegBrief({
  legNumber,
  legName,
  legId,
  oneLineRule,
  budgetSeconds,
  onGo
}: LegBriefProps) {
  const goBtnRef = useRef<HTMLButtonElement>(null)
  const meta = LEGS[legId]
  const accentColor = meta.accentVar
  const details = LEG_DETAILS[legId] ?? {
    category: 'PUZZLE',
    maxPts: 250,
    tips: ['Focus and submit within the time limit.']
  }

  useEffect(() => {
    goBtnRef.current?.focus()
  }, [legId, legNumber])

  return (
    <section className="leg-brief" aria-label={`Leg ${legNumber} brief`}>
      <div
        className="leg-brief__body"
        style={{ borderTopColor: accentColor }}
      >
        <div className="leg-brief__header-strip">
          <span className="leg-brief__badge" style={{ backgroundColor: accentColor }}>
            LEG {legNumber} OF 4
          </span>
          <span className="leg-brief__category">{details.category}</span>
        </div>

        <h1 className="leg-brief__name">{legName}</h1>

        <div className="leg-brief__rule-box">
          <p className="leg-brief__rule">{oneLineRule}</p>
        </div>

        <div className="leg-brief__tips-list">
          <span className="leg-brief__tips-title">Tactical Rules:</span>
          <ul>
            {details.tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </div>

        <div className="leg-brief__metrics">
          <div className="leg-brief__metric">
            <span className="leg-brief__metric-label">TIME LIMIT</span>
            <span className="leg-brief__metric-val">{budgetSeconds}s</span>
          </div>
          <div className="leg-brief__metric">
            <span className="leg-brief__metric-label">MAX POINTS</span>
            <span className="leg-brief__metric-val">{details.maxPts} PTS</span>
          </div>
        </div>
      </div>

      <div className="leg-brief__action">
        <Button ref={goBtnRef} onClick={onGo} fullWidth>
          Start Leg {legNumber} (Timer Starts on Tap) →
        </Button>
      </div>
    </section>
  )
}
