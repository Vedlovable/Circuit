import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { computeTotal } from '../shared/scoring'
import type { LegId, LegScores } from '../shared/types'
import './tokens.css'
import './base.css'
import './styles.css'
import { CircuitCard } from './frame/CircuitCard'
import { CircuitFrame } from './frame/CircuitFrame'
import { LegBrief } from './frame/LegBrief'
import { LegResult } from './frame/LegResult'
import { StatsSheet } from './frame/StatsSheet'
import { HalveLeg, type HalvePublicPayload } from './legs/halve/HalveLeg'
import { MachineLeg, type MachinePublicPayload } from './legs/machine/MachineLeg'
import { FewerLeg } from './legs/fewer/FewerLeg'
import type { FewerPublicPayload } from '../server/games/fewer/generate'
import { UnanLeg } from './legs/unan/UnanLeg'
import type { UnanPublicPayload } from '../server/games/unan/generate'
import {
  fetchApi,
  todayUTC,
  type DailyApiResponse,
  type StartRunApiResponse
} from './lib/api'
import { LEG_ORDER, LEGS } from './lib/legs'
import { useTheme } from './lib/theme'
import { useRouter } from './router'
import { Button } from './ui/Button'
import { announceToLiveRegion } from './ui/LiveRegion'

const INITIAL_SCORES: LegScores = {
  blink: 0,
  halve: 0,
  machine: 0,
  fewer: 0,
  unan: 0
}

interface MockLegProps {
  legId: LegId
  onComplete: (score: number) => void
}

function MockLeg({ legId, onComplete }: MockLegProps) {
  const meta = LEGS[legId]

  useEffect(() => {
    const id = window.setTimeout(() => {
      onComplete(72)
    }, 2000)
    return () => window.clearTimeout(id)
  }, [legId, onComplete])

  return (
    <div
      className="mock-leg"
      style={{ borderTopColor: meta.accentVar }}
      aria-live="polite"
    >
      <span className="eyebrow">
        Leg {meta.number}/4
      </span>
      <h2 className="mock-leg__title">Playing {meta.name}...</h2>
      <p className="mock-leg__sub">Mock leg resolving in 2s</p>
    </div>
  )
}

export default function App() {
  const { theme, toggleTheme } = useTheme()
  const { screen, go } = useRouter('splash')
  const [daily, setDaily] = useState<DailyApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [startError, setStartError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [howItWorksOpen, setHowItWorksOpen] = useState(false)

  const [legIndex, setLegIndex] = useState(0)
  const [scores, setScores] = useState<LegScores>(INITIAL_SCORES)
  const [lastScore, setLastScore] = useState(72)
  const [lastReason, setLastReason] = useState('Mock leg complete')
  const [runStartMs, setRunStartMs] = useState<number | null>(null)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [practiceLegId, setPracticeLegId] = useState<LegId>('halve')
  const [halveTimedOut, setHalveTimedOut] = useState(false)
  const [halveRoundDone, setHalveRoundDone] = useState(false)
  const [machineTimedOut, setMachineTimedOut] = useState(false)
  const [machineRoundDone, setMachineRoundDone] = useState(false)
  const [fewerTimedOut, setFewerTimedOut] = useState(false)
  const [fewerRoundDone, setFewerRoundDone] = useState(false)
  const [unanTimedOut, setUnanTimedOut] = useState(false)
  const [unanRoundDone, setUnanRoundDone] = useState(false)

  const loadDaily = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    const res = await fetchApi<DailyApiResponse>('/api/daily')
    if (!res.ok) {
      setLoadError(res.error)
      setLoading(false)
      return
    }
    setDaily(res.data)
    if (res.data.alreadyPlayed && res.data.scores) {
      setScores(res.data.scores)
      go('card')
    }
    setLoading(false)
  }, [go])

  useEffect(() => {
    void loadDaily()
  }, [loadDaily])

  const activeLegId: LegId = LEG_ORDER[legIndex] ?? 'halve'
  const activeLegMeta = LEGS[activeLegId]
  const activeBudgetMs =
    daily?.budgets?.[activeLegId] ?? activeLegMeta.defaultBudgetMs

  const handleStartRun = async () => {
    setStarting(true)
    setStartError(null)
    const res = await fetchApi<StartRunApiResponse>('/api/run/start', 'POST', {})
    setStarting(false)

    if (!res.ok) {
      setStartError(res.error)
      return
    }

    if (res.data.alreadyPlayed) {
      if (daily?.scores) {
        setScores(daily.scores)
      }
      go('card')
      return
    }

    setScores(INITIAL_SCORES)
    setLegIndex(0)
    setRunStartMs(Date.now())
    setElapsedMs(0)
    setHalveTimedOut(false)
    setHalveRoundDone(false)
    setMachineTimedOut(false)
    setMachineRoundDone(false)
    setFewerTimedOut(false)
    setFewerRoundDone(false)
    setUnanTimedOut(false)
    setUnanRoundDone(false)
    go('brief')
  }

  const finishActiveLeg = useCallback(
    (score: number, reason: string) => {
      setScores((prev) => ({
        ...prev,
        [activeLegId]: score
      }))
      setLastScore(score)
      setLastReason(reason)
      const currentIndex = LEG_ORDER.indexOf(activeLegId)
      if (currentIndex >= LEG_ORDER.length - 1) {
        // Last leg — skip LegResult and go straight to Circuit Card
        setElapsedMs(runStartMs !== null ? Date.now() - runStartMs : 10000)
        go('card')
      } else {
        go('result')
      }
    },
    [activeLegId, go, runStartMs]
  )

  const handleMockComplete = useCallback(
    (score: number) => {
      finishActiveLeg(score, 'Mock leg complete')
    },
    [finishActiveLeg]
  )

  const handleTimerExpire = useCallback(() => {
    if (activeLegId === 'halve') {
      setHalveTimedOut(true)
      return
    }
    if (activeLegId === 'machine') {
      setMachineTimedOut(true)
      return
    }
    if (activeLegId === 'fewer') {
      setFewerTimedOut(true)
      return
    }
    if (activeLegId === 'unan') {
      setUnanTimedOut(true)
      return
    }
    finishActiveLeg(72, 'Time expired — mock leg auto-committed')
  }, [activeLegId, finishActiveLeg])

  const handleContinueFromResult = () => {
    if (legIndex < LEG_ORDER.length - 1) {
      setLegIndex((idx) => idx + 1)
      go('brief')
      return
    }

    const totalElapsed = runStartMs !== null ? Date.now() - runStartMs : 10000
    setElapsedMs(totalElapsed)
    go('card')
  }

  const isStale = Boolean(
    daily && (daily.isStaleDate || daily.date !== todayUTC())
  )

  const resolvedHalvePayload =
    (daily?.publicPayloads?.halve as HalvePublicPayload | undefined) ?? {
      polygonSvgPath: '',
      K: 2,
      forbiddenZones: [],
      totalArea: 0
    }

  const resolvedMachinePayload =
    (daily?.publicPayloads?.machine as MachinePublicPayload | undefined) ?? {
      items: [],
      probeCount: 0,
      ruleCardFamilies: []
    }

  const resolvedFewerPayload =
    (daily?.publicPayloads?.fewer as FewerPublicPayload | undefined) ?? {
      topic: '',
      items: [],
      comparisonTemplate: ''
    }

  const resolvedUnanPayload =
    (daily?.publicPayloads?.unan as UnanPublicPayload | undefined) ?? {
      word: 'bicycle',
      maxStrokes: 6
    }

  const frameTimerActive =
    screen === 'leg' &&
    !(activeLegId === 'halve' && halveRoundDone) &&
    !(activeLegId === 'machine' && machineRoundDone) &&
    !(activeLegId === 'fewer' && fewerRoundDone) &&
    !(activeLegId === 'unan' && unanRoundDone)

  return (
    <CircuitFrame
      activeLeg={screen === 'brief' || screen === 'leg' || screen === 'result' ? activeLegId : undefined}
      budgetMs={activeBudgetMs}
      timerActive={frameTimerActive}
      onExpire={frameTimerActive ? handleTimerExpire : undefined}
      dayNumber={daily?.dayNumber}
      onOpenHelp={() => setHowItWorksOpen(true)}
      theme={theme}
      onToggleTheme={toggleTheme}
    >
      {loading && (
        <div className="screen-center">
          <div className="splash-hero">
            <span className="eyebrow">THE CIRCUIT</span>
            <p className="subtitle">Loading today&apos;s circuit...</p>
          </div>
        </div>
      )}

      {!loading && loadError && (
        <div className="error-box" role="alert">
          <p className="eyebrow">Connection error</p>
          <p>{loadError}</p>
          <Button onClick={() => void loadDaily()}>Retry</Button>
        </div>
      )}

      {!loading && !loadError && daily && isStale && (
        <section className="stale-banner" aria-label="New circuit available">
          <span className="stale-banner__eyebrow">
            Archived post ({daily.date})
          </span>
          <h1 className="stale-banner__title">
            A newer daily Circuit is live for {daily.currentDate}.
          </h1>
          <a
            className="stale-banner__link"
            href={
              import.meta.env.DEV
                ? window.location.pathname
                : 'https://www.reddit.com/r/the_circuit_dev/'
            }
            target={import.meta.env.DEV ? undefined : '_top'}
          >
            Today&apos;s Circuit is here →
          </a>
        </section>
      )}

      {!loading && !loadError && daily && !isStale && screen === 'splash' && (
        <section className="splash-portal" aria-label="Today's Circuit">
          <div className="splash-top">
            <div className="splash-date-pill">
              <span className="splash-date-pill__dot" aria-hidden="true" />
              <span>DAILY PUZZLE GAUNTLET · EDITION #{daily.dayNumber}</span>
            </div>
            <h1 className="splash-title">THE CIRCUIT</h1>
            <p className="splash-sub">
              4 fast legs. 1 daily seed. Scored out of 1000.
            </p>
          </div>

          <div className="splash-roster" aria-label="Today's 4 challenge legs">
            {LEG_ORDER.map((id) => {
              const meta = LEGS[id]
              const budgetSec = Math.round(
                (daily.budgets?.[id] ?? meta.defaultBudgetMs) / 1000
              )
              const categoryMap: Record<LegId, string> = {
                blink: 'PERCEPTION',
                halve: 'GEOMETRY',
                machine: 'LOGIC',
                fewer: 'SEARCH',
                unan: 'SKETCH'
              }
              const ptsMap: Record<LegId, number> = {
                blink: 150,
                halve: 250,
                machine: 300,
                fewer: 250,
                unan: 200
              }
              return (
                <div
                  key={id}
                  className="splash-roster-card"
                  style={{ borderTopColor: meta.accentVar }}
                >
                  <div className="splash-roster-card__header">
                    <span
                      className="splash-roster-card__badge"
                      style={{ backgroundColor: meta.accentVar }}
                    >
                      {meta.number}
                    </span>
                    <span className="splash-roster-card__cat">
                      {categoryMap[id]}
                    </span>
                  </div>
                  <h2 className="splash-roster-card__title">{meta.name}</h2>
                  <p className="splash-roster-card__rule">{meta.oneLineRule}</p>
                  <div className="splash-roster-card__footer">
                    <span className="splash-roster-card__meta">⏱ {budgetSec}s</span>
                    <span className="splash-roster-card__pts">⭐ {ptsMap[id]} PTS</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="splash-features-strip" aria-label="Game features">
            <span className="splash-feature-item">⏱️ ~6.5 min run</span>
            <span className="splash-feature-item">🎯 1000 max score</span>
            <span className="splash-feature-item">🛡️ No grinding</span>
            <span className="splash-feature-item">🔄 00:00 UTC reset</span>
          </div>

          <div className="splash-actions">
            <Button onClick={() => go('gate')} fullWidth>
              Play Today&apos;s Circuit →
            </Button>
            <Button variant="ghost" onClick={() => setHowItWorksOpen(true)} fullWidth>
              How It Works & Rules
            </Button>
          </div>

          <StatsSheet
            open={howItWorksOpen}
            onClose={() => setHowItWorksOpen(false)}
          />
        </section>
      )}

      {!loading && !loadError && daily && !isStale && screen === 'gate' && (
        <section className="gate-screen" aria-label="Circuit gauntlet queue">
          <header className="gate-header">
            <div>
              <span className="eyebrow">READY FOR DEPLOYMENT</span>
              <h1 className="gate-title">Today&apos;s Run</h1>
            </div>
            <span className="gate-edition">CIRCUIT #{daily.dayNumber}</span>
          </header>

          <p className="gate-instruction">
            Play all 4 legs in sequence. Timers pause between legs and only count when you tap &quot;Start&quot;.
          </p>

          <div className="gate-legs">
            {LEG_ORDER.map((id) => {
              const meta = LEGS[id]
              const budgetSec = Math.round(
                (daily.budgets?.[id] ?? meta.defaultBudgetMs) / 1000
              )
              const categoryMap: Record<LegId, string> = {
                blink: 'PERCEPTION',
                halve: 'GEOMETRY',
                machine: 'LOGIC',
                fewer: 'SEARCH',
                unan: 'SKETCH'
              }
              const ptsMap: Record<LegId, number> = {
                blink: 150,
                halve: 250,
                machine: 300,
                fewer: 250,
                unan: 200
              }
              return (
                <div
                  key={id}
                  className="gate-leg-row"
                  style={{ borderLeftColor: meta.accentVar }}
                >
                  <div className="gate-leg-row__left">
                    <span
                      className="gate-leg-row__badge"
                      style={{ backgroundColor: meta.accentVar }}
                    >
                      {meta.number}
                    </span>
                    <div className="gate-leg-row__text">
                      <div className="gate-leg-row__topline">
                        <span className="gate-leg-row__name">{meta.name}</span>
                        <span className="gate-leg-row__category">
                          {categoryMap[id]}
                        </span>
                      </div>
                      <span className="gate-leg-row__sub">
                        {meta.oneLineRule}
                      </span>
                    </div>
                  </div>
                  <div className="gate-leg-row__right">
                    <span className="gate-leg-row__budget">{budgetSec}s</span>
                    <span className="gate-leg-row__pts">{ptsMap[id]} pts</span>
                  </div>
                </div>
              )
            })}
          </div>

          {startError && (
            <p role="alert" className="gate-error">
              {startError}
            </p>
          )}

          <div className="gate-actions">
            <Button
              onClick={() => void handleStartRun()}
              disabled={starting}
              fullWidth
            >
              {starting ? 'Initializing Gauntlet...' : 'Start Circuit (Leg 1 of 4) →'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setHowItWorksOpen(true)}
              fullWidth
            >
              How It Works
            </Button>
          </div>

          <StatsSheet
            open={howItWorksOpen}
            onClose={() => setHowItWorksOpen(false)}
          />
        </section>
      )}

      {!loading && !loadError && daily && !isStale && screen === 'brief' && (
        <LegBrief
          legNumber={activeLegMeta.number}
          legName={activeLegMeta.name}
          legId={activeLegId}
          oneLineRule={activeLegMeta.oneLineRule}
          budgetSeconds={Math.round(activeBudgetMs / 1000)}
          onGo={() => {
            if (activeLegId === 'halve') {
              setHalveTimedOut(false)
              setHalveRoundDone(false)
            }
            if (activeLegId === 'machine') {
              setMachineTimedOut(false)
              setMachineRoundDone(false)
            }
            if (activeLegId === 'fewer') {
              setFewerTimedOut(false)
              setFewerRoundDone(false)
            }
            if (activeLegId === 'unan') {
              setUnanTimedOut(false)
              setUnanRoundDone(false)
            }
            go('leg')
          }}
        />
      )}

      {!loading && !loadError && daily && !isStale && screen === 'leg' && (
        activeLegId === 'halve' ? (
          <HalveLeg
            payload={resolvedHalvePayload}
            budgetMs={activeBudgetMs}
            timedOut={halveTimedOut}
            onRoundEnd={() => setHalveRoundDone(true)}
            onComplete={finishActiveLeg}
          />
        ) : activeLegId === 'machine' ? (
          <MachineLeg
            payload={resolvedMachinePayload}
            budgetMs={activeBudgetMs}
            timedOut={machineTimedOut}
            onRoundEnd={() => setMachineRoundDone(true)}
            onComplete={finishActiveLeg}
          />
        ) : activeLegId === 'fewer' ? (
          <FewerLeg
            payload={resolvedFewerPayload}
            budgetMs={activeBudgetMs}
            timedOut={fewerTimedOut}
            onRoundEnd={() => setFewerRoundDone(true)}
            onComplete={finishActiveLeg}
          />
        ) : activeLegId === 'unan' ? (
          <UnanLeg
            payload={resolvedUnanPayload}
            budgetMs={activeBudgetMs}
            timedOut={unanTimedOut}
            onRoundEnd={() => setUnanRoundDone(true)}
            onComplete={finishActiveLeg}
          />
        ) : (
          <MockLeg legId={activeLegId} onComplete={handleMockComplete} />
        )
      )}

      {!loading && !loadError && daily && !isStale && screen === 'result' && (
        <LegResult
          legId={activeLegId}
          score={lastScore}
          reason={lastReason}
          crowdComparison="Today's median: 68"
          onContinue={handleContinueFromResult}
        />
      )}

      {!loading && !loadError && daily && !isStale && screen === 'card' && (
        <CircuitCard
          scores={scores}
          elapsedMs={elapsedMs}
          dayNumber={daily.dayNumber}
          streak={1}
          bestTotal={computeTotal(scores)}
          percentileBand={68}
          badges={{
            swift: elapsedMs > 0 && elapsedMs <= 120000,
            purist: false,
            flawless: computeTotal(scores) === 1000
          }}
          onShare={() => {
            announceToLiveRegion('Circuit result copied to clipboard')
          }}
          onPracticeLeg={(legId) => {
            setPracticeLegId(legId)
            go('practice')
          }}
        />
      )}

      {!loading && !loadError && daily && !isStale && screen === 'practice' && (
        <section className="screen-center" aria-label="Practice mode">
          <div
            className="leg-brief__body"
            style={{ borderLeftColor: LEGS[practiceLegId].accentVar }}
          >
            <span className="eyebrow">Practice Mode</span>
            <h1
              className="leg-brief__name"
              style={{ color: LEGS[practiceLegId].accentVar }}
            >
              {LEGS[practiceLegId].name}
            </h1>
            <p className="leg-brief__rule">
              Practice legs are unranked and will be wired in the leg tasks.
            </p>
          </div>
          <Button onClick={() => go('card')} fullWidth>
            Back to Circuit Card
          </Button>
        </section>
      )}
    </CircuitFrame>
  )
}

const rootElement = document.getElementById('root')
if (rootElement) {
  createRoot(rootElement).render(<App />)
}
