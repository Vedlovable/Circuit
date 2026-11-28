import { useCallback, useEffect, useRef, useState } from 'react'
import type { TapTier } from '../../../shared/types'
import { fetchApi } from '../../lib/api'
import { Button } from '../../ui/Button'
import { announceToLiveRegion } from '../../ui/LiveRegion'
import { BlinkHeatmap } from './BlinkHeatmap'
import { BlinkScene } from './BlinkScene'
import type { BlinkPublicPayload } from './geometry'

export interface BlinkTapResponse {
  tier: TapTier
  score: number
  correct: boolean
  explanation?: string
  targetPartId?: string
  isFinished: boolean
  tapsUsed?: number
}

export interface BlinkCrowdResponse {
  heatmap: Record<string, number>
}

export interface BlinkLegProps {
  payload: BlinkPublicPayload
  budgetMs: number
  timedOut?: boolean
  onRoundEnd?: () => void
  onComplete: (score: number, reason: string) => void
}

const MAX_TAPS = 3

function getTierSummary(tier: TapTier, correct: boolean): string {
  if (!correct || tier === 'miss') return 'Missed'
  if (tier === 1) return '1st tap'
  if (tier === 2) return '2nd tap'
  return '3rd tap'
}

function getCrowdSummary(
  heatmap: Record<string, number> | null,
  targetPartId?: string,
): string | null {
  if (!heatmap || !targetPartId) return null
  const total = Object.values(heatmap).reduce((sum, n) => sum + n, 0)
  if (total === 0) return null
  const hits = heatmap[targetPartId] ?? 0
  const pct = Math.round((hits / total) * 100)
  return `${pct}% of players tapped the anomaly (${total} total taps)`
}

export function BlinkLeg({
  payload,
  budgetMs,
  timedOut = false,
  onRoundEnd,
  onComplete,
}: BlinkLegProps) {
  const startTimeRef = useRef<number>(Date.now())
  const finishedRef = useRef(false)
  const submittingRef = useRef(false)
  const wrongPartIdsRef = useRef<string[]>([])
  const continueBtnRef = useRef<HTMLButtonElement>(null)

  const [wrongPartIds, setWrongPartIds] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<BlinkTapResponse | null>(null)
  const [heatmap, setHeatmap] = useState<Record<string, number> | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const submitTap = useCallback(
    async (partId: string | null) => {
      if (finishedRef.current || submittingRef.current) return
      submittingRef.current = true
      setSubmitting(true)
      setErrorMsg(null)

      let isFinished = false

      try {
        const rawElapsed = Date.now() - startTimeRef.current
        const elapsedMs = partId === null ? Math.max(2000, rawElapsed) : rawElapsed

        const res = await fetchApi<BlinkTapResponse>(
          '/api/leg/blink/tap',
          'POST',
          { partId, elapsedMs },
        )

        if (!res.ok) {
          if (res.error === 'ELAPSED_TOO_FAST') {
            const msg = 'Take a brief moment to inspect the scene, then tap again.'
            setHint(msg)
            announceToLiveRegion(msg)
            return
          }
          setErrorMsg(res.error)
          return
        }

        const data = res.data
        isFinished = data.isFinished

        if (!data.isFinished) {
          if (partId !== null) {
            const nextWrong = wrongPartIdsRef.current.includes(partId)
              ? wrongPartIdsRef.current
              : [...wrongPartIdsRef.current, partId]
            wrongPartIdsRef.current = nextWrong
            setWrongPartIds(nextWrong)

            const remaining = MAX_TAPS - nextWrong.length
            const partLabel =
              payload.parts.find((p) => p.id === partId)?.label ?? partId
            const nextHint =
              remaining === 1
                ? `Not ${partLabel}. Final tap — check every detail closely.`
                : `Not ${partLabel}. ${remaining} taps left — look for an impossible count, pairing, or proportion.`
            setHint(nextHint)
            announceToLiveRegion(nextHint)
          }
          return
        }

        finishedRef.current = true
        onRoundEnd?.()

        if (!data.correct && partId !== null) {
          const nextWrong = wrongPartIdsRef.current.includes(partId)
            ? wrongPartIdsRef.current
            : [...wrongPartIdsRef.current, partId]
          wrongPartIdsRef.current = nextWrong
          setWrongPartIds(nextWrong)
        }

        setResult(data)
        setHint(null)

        const announcement = data.correct
          ? `Found it! Score ${data.score} out of 100. ${data.explanation ?? ''}`
          : `Round complete. Score ${data.score} out of 100. ${data.explanation ?? ''}`
        announceToLiveRegion(announcement)

        const crowdRes = await fetchApi<BlinkCrowdResponse>('/api/crowd/blink')
        if (crowdRes.ok && crowdRes.data?.heatmap) {
          setHeatmap(crowdRes.data.heatmap)
        }
      } finally {
        if (!isFinished) {
          submittingRef.current = false
        }
        setSubmitting(false)
      }
    },
    [onRoundEnd, payload.parts],
  )

  // Timeout trigger from parent StressBar
  useEffect(() => {
    if (timedOut && !finishedRef.current && !submittingRef.current) {
      void submitTap(null)
    }
  }, [timedOut, submitting, submitTap])

  // Internal fallback timer if component is mounted standalone without parent Timer
  useEffect(() => {
    if (budgetMs <= 0) return
    const id = window.setTimeout(() => {
      if (!submittingRef.current && !finishedRef.current) {
        void submitTap(null)
      }
    }, budgetMs + 50)
    return () => window.clearTimeout(id)
  }, [budgetMs, submitTap])

  useEffect(() => {
    if (result) {
      continueBtnRef.current?.focus()
    }
  }, [result])

  const handleTapPart = (partId: string) => {
    if (submittingRef.current || finishedRef.current) return
    void submitTap(partId)
  }

  const handleContinue = () => {
    if (!result) return
    const tierText = getTierSummary(result.tier, result.correct)
    const reason = result.explanation
      ? `${tierText} — ${result.explanation}`
      : `${tierText}`
    onComplete(result.score, reason)
  }

  const tapsUsed = result
    ? (result.tapsUsed ?? Math.min(MAX_TAPS, wrongPartIds.length + (result.correct ? 1 : 0)))
    : wrongPartIds.length
  const crowdSummary = result
    ? getCrowdSummary(heatmap, result.targetPartId)
    : null

  if (!payload?.parts || payload.parts.length === 0) {
    return (
      <section className="blink-leg" aria-label="BLINK scene">
        <div className="error-box" role="alert">
          <p className="eyebrow">BLINK</p>
          <p>Scene payload unavailable for today.</p>
          <Button onClick={() => onComplete(15, 'Scene unavailable')}>
            Continue
          </Button>
        </div>
      </section>
    )
  }

  return (
    <section className="blink-leg" aria-label="BLINK perception leg">
      <div className="blink-leg__hud">
        <div className="blink-leg__title-row">
          <span className="eyebrow">BLINK · SPOT THE ANOMALY</span>
          <div className="blink-taps" aria-label={`Taps used: ${tapsUsed} of ${MAX_TAPS}`}>
            {Array.from({ length: MAX_TAPS }, (_, idx) => {
              const used = idx < wrongPartIds.length
              const won = result?.correct && idx === wrongPartIds.length
              return (
                <span
                  key={idx}
                  className={`blink-tap-pip${used ? ' blink-tap-pip--wrong' : ''}${won ? ' blink-tap-pip--hit' : ''}`}
                  aria-hidden="true"
                />
              )
            })}
          </div>
        </div>

        {!result && (
          <p className="blink-leg__hint" aria-live="polite">
            {hint ?? 'Tap the one detail that breaks reality.'}
          </p>
        )}
      </div>

      <div className="blink-stage">
        <BlinkScene
          parts={payload.parts}
          wrongPartIds={wrongPartIds}
          revealedPartId={result?.targetPartId}
          disabled={submitting || Boolean(result)}
          onTapPart={handleTapPart}
        />
        {result && heatmap && (
          <BlinkHeatmap
            parts={payload.parts}
            heatmap={heatmap}
            targetPartId={result.targetPartId}
          />
        )}
      </div>

      {errorMsg && (
        <p className="blink-leg__error" role="alert">
          {errorMsg}
        </p>
      )}

      {result && (
        <div className="blink-reveal" aria-live="polite">
          <div className="blink-reveal__top">
            <span className="blink-reveal__badge">
              {getTierSummary(result.tier, result.correct)}
            </span>
            <span className="blink-reveal__score">{result.score}/100</span>
          </div>
          {result.explanation && (
            <p className="blink-reveal__explanation">{result.explanation}</p>
          )}
          {crowdSummary && (
            <p className="blink-reveal__crowd">{crowdSummary}</p>
          )}
          <Button ref={continueBtnRef} onClick={handleContinue} fullWidth>
            Continue
          </Button>
        </div>
      )}
    </section>
  )
}
