import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  lineIntersectsCircle,
  parseSvgPolygon,
  splitPolygonByCuts,
  type CutLine,
  type ForbiddenZone,
  type Point,
} from '../../../shared/halveGeometry'
import { fetchApi } from '../../lib/api'
import { Button } from '../../ui/Button'
import { announceToLiveRegion } from '../../ui/LiveRegion'
import { CutCanvas } from './CutCanvas'

export interface HalvePublicPayload {
  polygonSvgPath: string
  K: number
  forbiddenZones: ForbiddenZone[]
  totalArea: number
}

export interface HalveCommitResponse {
  cutsUsed: number
  cutsRemaining: number
}

export interface HalveAnswerResponse {
  score: number
  areas: number[]
  targetArea: number
  err: number
}

export interface HalveLegProps {
  payload: HalvePublicPayload
  budgetMs: number
  timedOut?: boolean
  onRoundEnd?: () => void
  onComplete: (score: number, reason: string) => void
}

function isValidDraftCut(
  cut: CutLine | null,
  forbiddenZones: ForbiddenZone[],
): cut is CutLine {
  if (!cut) return false
  const len = Math.hypot(cut.x2 - cut.x1, cut.y2 - cut.y1)
  if (len < 1) return false
  return !forbiddenZones.some((z) => lineIntersectsCircle(cut, z))
}

export function HalveLeg({
  payload,
  budgetMs,
  timedOut = false,
  onRoundEnd,
  onComplete,
}: HalveLegProps) {
  const startTimeRef = useRef<number>(Date.now())
  const finishedRef = useRef(false)
  const submittingRef = useRef(false)
  const committedCutsRef = useRef<CutLine[]>([])
  const draftCutRef = useRef<CutLine | null>(null)
  const continueBtnRef = useRef<HTMLButtonElement>(null)

  const [committedCuts, setCommittedCuts] = useState<CutLine[]>([])
  const [draftCut, setDraftCut] = useState<CutLine | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<HalveAnswerResponse | null>(null)
  const [scoredCuts, setScoredCuts] = useState<CutLine[]>([])
  const [hint, setHint] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const maxCuts = Math.max(1, (payload.K || 2) - 1)

  const handleDraftChange = useCallback((next: CutLine | null) => {
    draftCutRef.current = next
    setDraftCut(next)
    setErrorMsg(null)
  }, [])

  const submitAnswer = useCallback(
    async (cutsToScore: CutLine[], isTimeout: boolean) => {
      if (finishedRef.current || submittingRef.current) return
      submittingRef.current = true
      setSubmitting(true)
      setErrorMsg(null)

      try {
        const rawElapsed = Date.now() - startTimeRef.current
        if (!isTimeout && rawElapsed < 2000) {
          setHint('Measuring piece areas...')
          await new Promise((resolve) => window.setTimeout(resolve, 2000 - rawElapsed))
        }
        if (finishedRef.current) return

        const elapsedMs = isTimeout
          ? Math.max(2000, Date.now() - startTimeRef.current)
          : Math.max(2000, Date.now() - startTimeRef.current)

        const res = await fetchApi<HalveAnswerResponse>(
          '/api/leg/halve/answer',
          'POST',
          { cuts: cutsToScore, elapsedMs },
        )

        if (!res.ok) {
          if (res.error === 'ELAPSED_TOO_FAST') {
            const msg = 'Take a brief moment to inspect the shape, then submit again.'
            setHint(msg)
            announceToLiveRegion(msg)
            return
          }
          setErrorMsg(res.error)
          return
        }

        finishedRef.current = true
        onRoundEnd?.()
        setScoredCuts(cutsToScore)
        setResult(res.data)
        setHint(null)

        const pctErr = (res.data.err * 100).toFixed(1)
        announceToLiveRegion(
          `Partition complete. Score ${res.data.score} out of 100. Max deviation ${pctErr} percent.`,
        )
      } finally {
        if (!finishedRef.current) {
          submittingRef.current = false
        }
        setSubmitting(false)
      }
    },
    [onRoundEnd],
  )

  const handleCommitCut = useCallback(
    async (cut: CutLine) => {
      if (
        finishedRef.current ||
        submittingRef.current ||
        committedCutsRef.current.length >= maxCuts
      ) {
        return
      }

      if (Math.hypot(cut.x2 - cut.x1, cut.y2 - cut.y1) < 1) {
        setErrorMsg('Draw a longer cut across the polygon.')
        return
      }

      if (payload.forbiddenZones.some((z) => lineIntersectsCircle(cut, z))) {
        const msg = 'Cut crosses a forbidden zone — adjust endpoints and try again.'
        setErrorMsg(msg)
        announceToLiveRegion(msg)
        return
      }

      submittingRef.current = true
      setSubmitting(true)
      setErrorMsg(null)

      let shouldFinalize = false
      let nextCuts = committedCutsRef.current

      try {
        const res = await fetchApi<HalveCommitResponse>(
          '/api/leg/halve/commit',
          'POST',
          { cut },
        )

        if (!res.ok) {
          setErrorMsg(res.error)
          announceToLiveRegion(res.error)
          return
        }

        nextCuts = [...committedCutsRef.current, cut]
        committedCutsRef.current = nextCuts
        setCommittedCuts(nextCuts)
        draftCutRef.current = null
        setDraftCut(null)

        if (nextCuts.length < maxCuts) {
          const remaining = maxCuts - nextCuts.length
          const msg = `Cut ${nextCuts.length} of ${maxCuts} locked. ${remaining} ${remaining === 1 ? 'cut' : 'cuts'} remaining.`
          setHint(msg)
          announceToLiveRegion(msg)
        } else {
          shouldFinalize = true
        }
      } finally {
        submittingRef.current = false
        setSubmitting(false)
      }

      if (shouldFinalize) {
        void submitAnswer(nextCuts, false)
      }
    },
    [maxCuts, payload.forbiddenZones, submitAnswer],
  )

  const triggerTimeout = useCallback(() => {
    if (finishedRef.current || submittingRef.current) return
    const current = committedCutsRef.current
    const inProgress = draftCutRef.current
    const finalCuts =
      current.length < maxCuts && isValidDraftCut(inProgress, payload.forbiddenZones)
        ? [...current, inProgress]
        : current

    if (finalCuts.length > current.length) {
      committedCutsRef.current = finalCuts
      setCommittedCuts(finalCuts)
      draftCutRef.current = null
      setDraftCut(null)
    }

    void submitAnswer(finalCuts, true)
  }, [maxCuts, payload.forbiddenZones, submitAnswer])

  useEffect(() => {
    if (timedOut && !finishedRef.current && !submittingRef.current) {
      triggerTimeout()
    }
  }, [timedOut, submitting, triggerTimeout])

  useEffect(() => {
    if (budgetMs <= 0) return
    const id = window.setTimeout(() => {
      if (!finishedRef.current && !submittingRef.current) {
        triggerTimeout()
      }
    }, budgetMs + 50)
    return () => window.clearTimeout(id)
  }, [budgetMs, triggerTimeout])

  useEffect(() => {
    if (result) {
      continueBtnRef.current?.focus()
    }
  }, [result])

  const piecePolygons = useMemo<Point[][]>(() => {
    if (!result || !payload.polygonSvgPath) return []
    const poly = parseSvgPolygon(payload.polygonSvgPath)
    return splitPolygonByCuts(poly, scoredCuts)
  }, [result, payload.polygonSvgPath, scoredCuts])

  const handleContinue = () => {
    if (!result) return
    const errPct = (result.err * 100).toFixed(1)
    const reason =
      result.areas.length === payload.K
        ? `Split into ${result.areas.length} pieces · ${errPct}% max deviation`
        : `Created ${result.areas.length} of ${payload.K} pieces · ${errPct}% max deviation`
    onComplete(result.score, reason)
  }

  if (!payload?.polygonSvgPath) {
    return (
      <section className="halve-leg" aria-label="HALVE geometry leg">
        <div className="error-box" role="alert">
          <p className="eyebrow">HALVE</p>
          <p>Polygon payload unavailable for today.</p>
          <Button onClick={() => onComplete(0, 'Polygon unavailable')}>
            Continue
          </Button>
        </div>
      </section>
    )
  }

  const activeCutIndex = Math.min(committedCuts.length + 1, maxCuts)
  const targetPct = (100 / payload.K).toFixed(1)
  const totalPieceArea = result
    ? result.areas.reduce((sum, a) => sum + a, 0)
    : payload.totalArea
  const maxBarArea = result
    ? Math.max(result.targetArea * 1.4, ...result.areas, 1)
    : 1
  const targetMarkerPct = result
    ? Math.min(100, (result.targetArea / maxBarArea) * 100)
    : 50

  return (
    <section className="halve-leg" aria-label="HALVE geometry leg">
      <div className="halve-leg__hud">
        <div className="halve-leg__title-row">
          <span className="eyebrow">HALVE · {payload.K} EQUAL PIECES</span>
          <div className="halve-status-group">
            <span className="halve-status-text">
              {result
                ? `${scoredCuts.length} of ${maxCuts} cuts`
                : `Cut ${activeCutIndex} of ${maxCuts}`}
            </span>
            <div className="halve-pips" aria-label={`Cuts used: ${committedCuts.length} of ${maxCuts}`}>
              {Array.from({ length: maxCuts }, (_, idx) => {
                const used = idx < committedCuts.length
                return (
                  <span
                    key={idx}
                    className={`halve-pip${used ? ' halve-pip--used' : ''}`}
                    aria-hidden="true"
                  />
                )
              })}
            </div>
          </div>
        </div>

        {!result && (
          <p className="halve-leg__hint" aria-live="polite">
            {hint ??
              `Drag across the shape to slice ${payload.K} regions (~${targetPct}% each). Avoid hatched zones.`}
          </p>
        )}
      </div>

      <CutCanvas
        polygonSvgPath={payload.polygonSvgPath}
        forbiddenZones={payload.forbiddenZones}
        committedCuts={result ? scoredCuts : committedCuts}
        draftCut={draftCut}
        onDraftChange={handleDraftChange}
        onCommitCut={(cut) => void handleCommitCut(cut)}
        onForbiddenDrag={() => {
          const msg = 'Cut crosses a forbidden zone — adjust endpoints and try again.'
          setErrorMsg(msg)
          announceToLiveRegion(msg)
        }}
        disabled={submitting || Boolean(result) || committedCuts.length >= maxCuts}
        revealed={Boolean(result)}
        piecePolygons={piecePolygons}
      />

      {errorMsg && (
        <p className="halve-leg__error" role="alert">
          {errorMsg}
        </p>
      )}

      {result && (
        <div className="halve-reveal" aria-live="polite">
          <div className="halve-reveal__top">
            <span className="halve-reveal__badge">
              {result.areas.length === payload.K
                ? `${result.areas.length} pieces`
                : `${result.areas.length} of ${payload.K} pieces`}
            </span>
            <span className="halve-reveal__score">{result.score}/100</span>
          </div>

          <div className="halve-eq-bars" aria-label="Piece size equality comparison">
            <div className="halve-eq-bars__head">
              <span>Piece sizes</span>
              <span>Target: {targetPct}% each</span>
            </div>
            {result.areas.map((area, idx) => {
              const barPct = Math.min(100, (area / maxBarArea) * 100)
              const sharePct = totalPieceArea > 0 ? (area / totalPieceArea) * 100 : 0
              const relErr = Math.abs(area - result.targetArea) / result.targetArea
              const close = relErr < 0.05
              return (
                <div key={idx} className="halve-eq-row">
                  <span className="halve-eq-row__label">#{idx + 1}</span>
                  <div className="halve-eq-row__track">
                    <div
                      className={`halve-eq-row__fill${close ? ' halve-eq-row__fill--close' : ''}`}
                      style={{ width: `${barPct.toFixed(1)}%` }}
                    />
                    <span
                      className="halve-eq-row__target"
                      style={{ left: `${targetMarkerPct.toFixed(1)}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="halve-eq-row__pct">{sharePct.toFixed(1)}%</span>
                </div>
              )
            })}
          </div>

          <p className="halve-reveal__meta">
            Max deviation from equal share: {(result.err * 100).toFixed(1)}%
          </p>

          <Button ref={continueBtnRef} onClick={handleContinue} fullWidth>
            Continue
          </Button>
        </div>
      )}
    </section>
  )
}
