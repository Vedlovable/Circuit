import { useCallback, useEffect, useRef, useState } from 'react'
import type { ScoreOrderResult } from '../../../server/games/fewer/evaluate'
import type { FewerPublicPayload } from '../../../server/games/fewer/generate'
import { fetchApi } from '../../lib/api'
import { Button } from '../../ui/Button'
import { announceToLiveRegion } from '../../ui/LiveRegion'
import { ComparePanel, type ComparisonHistoryEntry } from './ComparePanel'
import { OrderList } from './OrderList'

export interface FewerCompareResponse {
  winner: string
  loser: string
  sentence: string
  comparisonsRemaining: number
}

export type FewerAnswerResponse = ScoreOrderResult

export interface FewerCrowdResponse {
  mostAskedPairs: Array<{ pair: string; count: number }>
}

export interface FewerLegProps {
  payload: FewerPublicPayload
  budgetMs: number
  timedOut?: boolean
  onRoundEnd?: () => void
  onComplete: (score: number, reason: string) => void
}

type FewerTab = 'order' | 'compare'

export function FewerLeg({
  payload,
  budgetMs,
  timedOut = false,
  onRoundEnd,
  onComplete,
}: FewerLegProps) {
  const [activeTab, setActiveTab] = useState<FewerTab>('order')
  const [order, setOrder] = useState<string[]>(() => payload?.items ? [...payload.items] : [])
  const [comparisonsRemaining, setComparisonsRemaining] = useState(4)
  const [comparisonsUsed, setComparisonsUsed] = useState(0)
  const [comparisonHistory, setComparisonHistory] = useState<ComparisonHistoryEntry[]>([])
  const [comparing, setComparing] = useState(false)
  const [compareError, setCompareError] = useState<string | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [result, setResult] = useState<FewerAnswerResponse | null>(null)
  const [crowd, setCrowd] = useState<FewerCrowdResponse | null>(null)

  const submittingRef = useRef(false)
  const finishedRef = useRef(false)
  const startTimeRef = useRef(Date.now())
  const orderRef = useRef(order)
  orderRef.current = order

  const continueBtnRef = useRef<HTMLButtonElement>(null)

  const handleCompare = async (itemA: string, itemB: string) => {
    if (comparing || submitting || finishedRef.current || comparisonsRemaining <= 0) return

    setComparing(true)
    setCompareError(null)

    const res = await fetchApi<FewerCompareResponse>('/api/leg/fewer/compare', 'POST', {
      itemA,
      itemB,
    })

    setComparing(false)

    if (!res.ok) {
      setCompareError(res.error)
      return
    }

    const nextEntry: ComparisonHistoryEntry = {
      itemA,
      itemB,
      winner: res.data.winner,
      loser: res.data.loser,
      sentence: res.data.sentence,
    }

    setComparisonHistory((prev) => [...prev, nextEntry])
    setComparisonsRemaining(res.data.comparisonsRemaining)
    setComparisonsUsed(4 - res.data.comparisonsRemaining)
    announceToLiveRegion(res.data.sentence)
  }

  const submitAnswer = useCallback(
    async (isTimeout = false) => {
      if (submittingRef.current || finishedRef.current) return
      submittingRef.current = true

      const currentOrder = orderRef.current
      const rawElapsed = Date.now() - startTimeRef.current
      const elapsedMs = isTimeout ? Math.max(2000, rawElapsed) : rawElapsed

      setSubmitting(true)
      setSubmitError(null)

      const res = await fetchApi<FewerAnswerResponse>('/api/leg/fewer/answer', 'POST', {
        order: currentOrder,
        elapsedMs,
      })

      if (!res.ok) {
        submittingRef.current = false
        setSubmitting(false)
        if (res.error === 'ELAPSED_TOO_FAST') {
          const msg = 'Please take a moment to review your order before locking in.'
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

      const announcement = `Order locked! Score ${res.data.score} out of 100. ${res.data.correctAdjacentPairs} of 7 adjacent pairs matched.`
      announceToLiveRegion(announcement)

      const crowdRes = await fetchApi<FewerCrowdResponse>('/api/crowd/fewer')
      if (crowdRes.ok && crowdRes.data) {
        setCrowd(crowdRes.data)
      }
    },
    [onRoundEnd],
  )

  useEffect(() => {
    if (timedOut && !finishedRef.current && !submitting) {
      void submitAnswer(true)
    }
  }, [timedOut, submitting, submitAnswer])

  useEffect(() => {
    if (budgetMs <= 0) return
    const id = window.setTimeout(() => {
      if (!finishedRef.current) {
        void submitAnswer(true)
      }
    }, budgetMs + 50)
    return () => window.clearTimeout(id)
  }, [budgetMs, submitAnswer])

  useEffect(() => {
    if (result) {
      continueBtnRef.current?.focus()
    }
  }, [result])

  const handleContinue = () => {
    if (!result) return
    const reason = `${result.correctAdjacentPairs}/7 adjacent pairs (${result.score} pts) · ${comparisonsRemaining} queries unused`
    onComplete(result.score, reason)
  }

  if (!payload?.items || payload.items.length !== 8) {
    return (
      <section className="fewer-leg" aria-label="FEWER QUESTIONS">
        <div className="error-box" role="alert">
          <p className="eyebrow">FEWER QUESTIONS</p>
          <p>Puzzle payload unavailable for today.</p>
          <Button onClick={() => onComplete(0, 'Fewer payload unavailable')}>
            Continue
          </Button>
        </div>
      </section>
    )
  }

  // REVEAL SCREEN
  if (result) {
    return (
      <section className="fewer-leg fewer-leg--reveal" aria-label="FEWER QUESTIONS Result">
        <div className="fewer-reveal-card">
          <header className="fewer-reveal-header">
            <span className="eyebrow">FEWER QUESTIONS · Leg 3/4</span>
            <div className="fewer-reveal-score-banner">
              <span className="fewer-reveal-score-val">{result.score}</span>
              <span className="fewer-reveal-score-max">/ 100</span>
            </div>
            <p className="fewer-reveal-summary">
              {result.correctAdjacentPairs} of 7 adjacent pairs placed in correct order
            </p>
          </header>

          <div className="fewer-reveal-columns">
            <div className="fewer-reveal-col">
              <h3 className="fewer-reveal-col__title">Your Order</h3>
              <OrderList
                items={order}
                onReorder={() => {}}
                disabled
                pairMatches={result.pairMatches}
                correctOrder={result.correctOrder}
              />
            </div>

            <div className="fewer-reveal-col">
              <h3 className="fewer-reveal-col__title">True Order</h3>
              <div className="fewer-true-order-list" role="list">
                {result.correctOrder.map((item, idx) => (
                  <div key={item} className="fewer-true-order-row" role="listitem">
                    <span className="fewer-true-order-rank">#{idx + 1}</span>
                    <span className="fewer-true-order-label">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {crowd && crowd.mostAskedPairs && crowd.mostAskedPairs.length > 0 && (
            <div className="fewer-crowd-section">
              <h3 className="fewer-crowd-title">Today&apos;s Most Asked Queries</h3>
              <ul className="fewer-crowd-list">
                {crowd.mostAskedPairs.map((p, idx) => (
                  <li key={idx} className="fewer-crowd-item">
                    <span className="fewer-crowd-pair">{p.pair}</span>
                    <span className="fewer-crowd-count">{p.count} ask{p.count === 1 ? '' : 's'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="fewer-reveal-actions">
            <Button
              ref={continueBtnRef}
              onClick={handleContinue}
              fullWidth
            >
              Continue to Leg 4 →
            </Button>
          </div>
        </div>
      </section>
    )
  }

  // PLAY SCREEN
  return (
    <section className="fewer-leg" aria-label="FEWER QUESTIONS">
      {/* Top HUD */}
      <header className="fewer-hud">
        <div className="fewer-topic-box">
          <span className="eyebrow">Category</span>
          <h2 className="fewer-topic-title">{payload.topic}</h2>
        </div>

        {/* Tab switchers */}
        <div className="fewer-tabs" role="tablist" aria-label="Fewer views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'order'}
            className={`fewer-tab ${activeTab === 'order' ? 'fewer-tab--active' : ''}`}
            onClick={() => setActiveTab('order')}
          >
            Arrange Order (8)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'compare'}
            className={`fewer-tab ${activeTab === 'compare' ? 'fewer-tab--active' : ''}`}
            onClick={() => setActiveTab('compare')}
          >
            Compare Queries ({comparisonsRemaining}/4)
          </button>
        </div>
      </header>

      {/* Recent comparison facts strip in Order mode */}
      {activeTab === 'order' && comparisonHistory.length > 0 && (
        <div className="fewer-facts-strip" aria-label="Known comparison facts">
          <div className="fewer-facts-strip__head">
            <span className="fewer-facts-strip__label">Discovered facts:</span>
            <button
              type="button"
              className="fewer-facts-strip__switch"
              onClick={() => setActiveTab('compare')}
            >
              Ask more ({comparisonsRemaining} left) →
            </button>
          </div>
          <div className="fewer-facts-pills">
            {comparisonHistory.map((entry, idx) => (
              <span key={idx} className="fewer-fact-pill">
                <strong>{entry.winner}</strong> &gt; {entry.loser}
              </span>
            ))}
          </div>
        </div>
      )}

      {submitError && (
        <div className="fewer-error-banner" role="alert">
          {submitError}
        </div>
      )}

      {/* Main Tab Content */}
      <div className="fewer-tab-content">
        {activeTab === 'order' ? (
          <div className="fewer-order-pane">
            <p className="fewer-pane-instruction">
              Drag or use arrow buttons to arrange items from rank 1 to 8. Space to grab and drop with keyboard.
            </p>

            <OrderList
              items={order}
              onReorder={setOrder}
              disabled={submitting}
            />

            <div className="fewer-submit-section">
              <Button
                onClick={() => void submitAnswer(false)}
                disabled={submitting}
                fullWidth
              >
                {submitting ? 'Locking Order...' : 'Lock Order (Submit)'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="fewer-compare-pane">
            <ComparePanel
              items={payload.items}
              comparisonsRemaining={comparisonsRemaining}
              comparisonsUsed={comparisonsUsed}
              comparisonHistory={comparisonHistory}
              onCompare={handleCompare}
              comparing={comparing}
              error={compareError}
              disabled={submitting}
            />

            <div className="fewer-back-action">
              <Button
                variant="ghost"
                onClick={() => setActiveTab('order')}
                fullWidth
              >
                ← Back to Arrange Order
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
