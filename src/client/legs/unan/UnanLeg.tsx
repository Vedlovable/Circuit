import { useCallback, useEffect, useRef, useState } from 'react'
import type { UnanPublicPayload } from '../../../server/games/unan/generate'
import type { Stroke } from '../../../shared/types'
import { fetchApi } from '../../lib/api'
import { Button } from '../../ui/Button'
import { announceToLiveRegion } from '../../ui/LiveRegion'
import { DrawCanvas } from './DrawCanvas'
import { GhostReveal } from './GhostReveal'

export interface UnanSubmitResponse {
  score: number
  iou: number
  playerGrid: number[]
  anchorGrid: number[]
  totalScore?: number
}

export interface UnanLegProps {
  payload: UnanPublicPayload
  budgetMs: number
  timedOut?: boolean
  onRoundEnd?: () => void
  onComplete: (score: number, reason: string) => void
}

export function UnanLeg({
  payload,
  budgetMs,
  timedOut = false,
  onRoundEnd,
  onComplete,
}: UnanLegProps) {
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [result, setResult] = useState<UnanSubmitResponse | null>(null)

  const submittingRef = useRef(false)
  const finishedRef = useRef(false)
  const startTimeRef = useRef(Date.now())
  const strokesRef = useRef(strokes)
  strokesRef.current = strokes

  const word = payload?.word || 'sketch'
  const maxStrokes = payload?.maxStrokes || 6

  const submitDrawing = useCallback(
    async (isTimeout = false) => {
      if (submittingRef.current || finishedRef.current) return
      submittingRef.current = true

      const currentStrokes = strokesRef.current
      const rawElapsed = Date.now() - startTimeRef.current
      const elapsedMs = isTimeout ? Math.max(2000, rawElapsed) : rawElapsed

      setSubmitting(true)
      setSubmitError(null)

      const res = await fetchApi<UnanSubmitResponse>('/api/leg/unan/submit', 'POST', {
        strokes: currentStrokes,
        elapsedMs,
      })

      if (!res.ok) {
        submittingRef.current = false
        setSubmitting(false)
        if (res.error === 'ELAPSED_TOO_FAST') {
          const msg = 'Please spend at least 2 seconds sketching before submitting.'
          setSubmitError(msg)
          announceToLiveRegion(msg)
          return
        }
        setSubmitError(res.error)
        return
      }

      finishedRef.current = true
      submittingRef.current = false
      setSubmitting(false)
      onRoundEnd?.()
      setResult(res.data)

      const msg = `UNANIMOUS complete! Score ${res.data.score} out of 100 with ${Math.round(res.data.iou * 100)}% crowd match.`
      announceToLiveRegion(msg)
    },
    [onRoundEnd],
  )

  useEffect(() => {
    if (timedOut && !finishedRef.current && !submitting) {
      void submitDrawing(true)
    }
  }, [timedOut, submitting, submitDrawing])

  useEffect(() => {
    if (budgetMs <= 0) return
    const id = window.setTimeout(() => {
      if (!finishedRef.current) {
        void submitDrawing(true)
      }
    }, budgetMs + 100)
    return () => window.clearTimeout(id)
  }, [budgetMs, submitDrawing])

  const handleUndo = () => {
    if (strokes.length > 0 && !submitting) {
      setStrokes((prev) => prev.slice(0, -1))
      announceToLiveRegion(`Stroke removed. ${strokes.length - 1} strokes remaining.`)
    }
  }

  const handleClear = () => {
    if (strokes.length > 0 && !submitting) {
      setStrokes([])
      announceToLiveRegion('Canvas cleared.')
    }
  }

  const handleContinue = () => {
    if (!result) return
    const reason = `Crowd match ${Math.round(result.iou * 100)}% (${result.score} pts)`
    onComplete(result.score, reason)
  }

  if (result) {
    return (
      <section className="unan-leg" aria-label="UNANIMOUS Leg">
        <GhostReveal
          word={word}
          playerGrid={result.playerGrid}
          anchorGrid={result.anchorGrid}
          iou={result.iou}
          score={result.score}
          totalScore={result.totalScore}
          onContinue={handleContinue}
        />
      </section>
    )
  }

  return (
    <section className="unan-leg" aria-label="UNANIMOUS Leg">
      <header className="unan-header">
        <div className="unan-prompt-box">
          <span className="eyebrow" style={{ color: 'var(--c-accent-unan)' }}>
            Leg 4/4 · UNANIMOUS
          </span>
          <h1 className="unan-prompt-word">{word.toUpperCase()}</h1>
          <p className="unan-prompt-hint">
            Draw the prompt in up to {maxStrokes} strokes. Match the crowd&apos;s mental model.
          </p>
        </div>
      </header>

      {submitError && (
        <div className="unan-error-banner" role="alert">
          {submitError}
        </div>
      )}

      {/* Interactive Canvas Area */}
      <div className="unan-canvas-wrapper">
        <DrawCanvas
          strokes={strokes}
          onChange={setStrokes}
          disabled={submitting}
          maxStrokes={maxStrokes}
        />
      </div>

      {/* Control Actions */}
      <footer className="unan-actions">
        <div className="unan-actions__canvas-tools">
          <Button
            variant="ghost"
            onClick={handleUndo}
            disabled={strokes.length === 0 || submitting}
            aria-label="Undo last stroke"
          >
            ↺ Undo Stroke
          </Button>
          <Button
            variant="ghost"
            onClick={handleClear}
            disabled={strokes.length === 0 || submitting}
            aria-label="Clear all strokes"
          >
            Clear
          </Button>
        </div>

        <div className="unan-actions__submit-row">
          <Button
            onClick={() => void submitDrawing(false)}
            disabled={submitting}
            fullWidth
            aria-label="Submit drawing"
          >
            {submitting ? 'Submitting...' : 'Done / Submit Sketch'}
          </Button>
        </div>

        {/* Accessibility fallback for keyboard-only users who cannot draw */}
        <div className="unan-actions__skip-row">
          <button
            type="button"
            className="unan-skip-btn"
            onClick={() => {
              setStrokes([])
              void submitDrawing(false)
            }}
            disabled={submitting}
          >
            Skip drawing (submit 0 strokes)
          </button>
        </div>
      </footer>
    </section>
  )
}
