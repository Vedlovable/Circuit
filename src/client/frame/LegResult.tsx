import { useEffect, useRef } from 'react'
import type { LegId } from '../../shared/types'
import { LEGS } from '../lib/legs'
import { Button } from '../ui/Button'
import { announceToLiveRegion } from '../ui/LiveRegion'

export interface LegResultProps {
  legId: LegId
  score: number
  reason: string
  crowdComparison?: string
  onContinue: () => void
}

function getTierInfo(score: number): { label: string; symbol: string } {
  if (score >= 90) return { label: 'Excellent', symbol: '★' }
  if (score >= 70) return { label: 'Good', symbol: '◆' }
  if (score >= 40) return { label: 'OK', symbol: '●' }
  return { label: 'Miss', symbol: '×' }
}

export function LegResult({
  legId,
  score,
  reason,
  crowdComparison,
  onContinue
}: LegResultProps) {
  const continueBtnRef = useRef<HTMLButtonElement>(null)
  const meta = LEGS[legId]
  const tier = getTierInfo(score)

  useEffect(() => {
    announceToLiveRegion(
      `${meta.name} complete. Score ${score} out of 100. ${reason}`
    )
    continueBtnRef.current?.focus()
  }, [meta.name, score, reason])

  return (
    <section className="leg-result" aria-label={`${meta.name} result`}>
      <div
        className="leg-result__card"
        style={{ borderTopColor: meta.accentVar }}
      >
        <div className="leg-result__header">
          <div className="leg-result__pill" style={{ backgroundColor: meta.accentVar }}>
            LEG {meta.number} OF 4
          </div>
          <span className={`leg-result__tier leg-result__tier--${tier.label.toLowerCase()}`}>
            <span aria-hidden="true">{tier.symbol}</span>
            <span>{tier.label}</span>
          </span>
        </div>

        <h2 className="leg-result__leg-name">{meta.name}</h2>

        <div className="leg-result__score-block">
          <div className="leg-result__score-num">
            {score}
            <span className="leg-result__score-denom">/100</span>
          </div>
          <div className="leg-result__meter" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
            <div
              className="leg-result__meter-fill"
              style={{ width: `${Math.max(4, Math.min(100, score))}%`, backgroundColor: meta.accentVar }}
            />
          </div>
        </div>

        <div className="leg-result__reason-box">
          <p className="leg-result__reason">{reason}</p>
        </div>

        {crowdComparison && (
          <div className="leg-result__crowd">
            <span className="leg-result__crowd-icon" aria-hidden="true">👥</span>
            <span>{crowdComparison}</span>
          </div>
        )}
      </div>

      <div className="leg-result__actions">
        <Button ref={continueBtnRef} onClick={onContinue} fullWidth>
          Continue to Next Leg →
        </Button>
      </div>
    </section>
  )
}
