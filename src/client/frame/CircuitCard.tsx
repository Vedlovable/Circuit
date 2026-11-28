import { useEffect, useState } from 'react'
import { computeTotal } from '../../shared/scoring'
import type { LegId, LegScores } from '../../shared/types'
import { fetchStats, postShareComment, type UserStats } from '../lib/api'
import { LEG_ORDER, LEGS } from '../lib/legs'
import { Button } from '../ui/Button'
import { formatShareGlyphs, GlyphRow } from './GlyphRow'

export interface CircuitCardProps {
  scores: LegScores
  elapsedMs: number
  dayNumber: number
  streak?: number
  bestTotal?: number
  percentileBand?: number
  badges?: { swift?: boolean; purist?: boolean; flawless?: boolean }
  onShare?: (shareText: string) => void
  onPracticeLeg?: (legId: LegId) => void
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

function getCountdownToUtcMidnight(): string {
  const now = new Date()
  const nextMidnightMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  )
  const diffMs = Math.max(0, nextMidnightMs - now.getTime())
  const totalSeconds = Math.floor(diffMs / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
}

export function CircuitCard({
  scores,
  elapsedMs,
  dayNumber,
  streak: initialStreak,
  bestTotal: initialBestTotal,
  percentileBand: initialPercentileBand,
  badges,
  onShare,
  onPracticeLeg
}: CircuitCardProps) {
  const [countdown, setCountdown] = useState<string>(() =>
    getCountdownToUtcMidnight()
  )
  const [copied, setCopied] = useState(false)
  const [liveStats, setLiveStats] = useState<UserStats | null>(null)

  useEffect(() => {
    setCountdown(getCountdownToUtcMidnight())
    const id = window.setInterval(() => {
      setCountdown(getCountdownToUtcMidnight())
    }, 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    let mounted = true
    fetchStats()
      .then((res) => {
        if (mounted && res.ok && res.data) {
          setLiveStats(res.data)
        }
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  const total = computeTotal(scores)
  const streak = liveStats?.streak ?? initialStreak ?? 1
  const bestTotal = liveStats?.bestTotal ?? initialBestTotal ?? total
  const percentileBand = liveStats?.todayPercentile ?? initialPercentileBand ?? 50

  const formattedTime = formatDuration(elapsedMs)
  const shareText = `CIRCUIT #${dayNumber} · ${total}/1000\n${formatShareGlyphs(scores)}   ${formattedTime}   🔥${streak}`

  const isSwift = badges?.swift ?? (elapsedMs > 0 && elapsedMs <= 120000)
  const isPurist = badges?.purist ?? false
  const isFlawless = badges?.flawless ?? (total === 1000)

  const earnedBadges: Array<{ id: string; label: string }> = []
  if (isSwift) earnedBadges.push({ id: 'swift', label: 'SWIFT' })
  if (isPurist) earnedBadges.push({ id: 'purist', label: 'PURIST' })
  if (isFlawless) earnedBadges.push({ id: 'flawless', label: 'FLAWLESS' })

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {})
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
    const nonce = 'share_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)
    postShareComment(shareText, nonce).catch(() => {})
    onShare?.(shareText)
  }

  return (
    <section className="circuit-card" aria-label="Daily Circuit Summary">
      <header className="circuit-card__top">
        <span className="circuit-card__day">CIRCUIT #{dayNumber}</span>
        <span className="circuit-card__countdown">
          Next Circuit in {countdown}
        </span>
      </header>

      <div className="circuit-card__hero">
        <div className="circuit-card__score-line">
          <p className="circuit-card__total">
            {total}
            <span className="circuit-card__total-denom">/1000</span>
          </p>
          <span className="circuit-card__time" aria-label={`Elapsed time ${formattedTime}`}>
            {formattedTime}
          </span>
        </div>

        <GlyphRow scores={scores} />

        <p className="circuit-card__percentile">
          Better than {percentileBand}% of today&apos;s runs
        </p>
      </div>

      <div className="circuit-card__stats-box">
        <div className="circuit-card__meta-row">
          <span>Streak: {streak}d</span>
          <span>Best: {bestTotal}/1000</span>
        </div>

        <div className="circuit-card__sparklines" aria-label="Per-leg score bars">
          {LEG_ORDER.map((legId) => {
            const meta = LEGS[legId]
            const val = Math.max(0, Math.min(100, scores[legId]))
            const barHeight = Math.max(2, Math.round((val / 100) * 24))
            const barY = 26 - barHeight

            return (
              <div key={legId} className="spark-col">
                <svg
                  width="32"
                  height="28"
                  viewBox="0 0 32 28"
                  role="img"
                  aria-label={`${meta.name}: ${val} out of 100`}
                >
                  <rect
                    x="4"
                    y="2"
                    width="24"
                    height="24"
                    rx="3"
                    fill="var(--c-base-alt)"
                  />
                  <rect
                    x="4"
                    y={barY}
                    width="24"
                    height={barHeight}
                    rx="3"
                    fill={meta.accentVar}
                  />
                </svg>
                <span className="spark-col__label">
                  {meta.shortLabel} {val}
                </span>
              </div>
            )
          })}
        </div>

        {earnedBadges.length > 0 && (
          <div className="badges-row" aria-label="Earned badges">
            {earnedBadges.map((b) => (
              <span key={b.id} className="badge-pill">
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 10 10"
                  aria-hidden="true"
                >
                  <polygon points="5,0 10,5 5,10 0,5" fill="currentColor" />
                </svg>
                {b.label}
              </span>
            ))}
          </div>
        )}
      </div>

      <Button onClick={handleShare} fullWidth>
        {copied ? 'Copied result' : 'Share result'}
      </Button>

      <p className="circuit-card__cta">
        Play The Circuit every day — subscribe to r/the_circuit_dev
      </p>

      <div className="practice-section">
        <h2 className="practice-section__title">Practice a leg</h2>
        <div className="practice-grid">
          {LEG_ORDER.map((legId, index) => {
            const meta = LEGS[legId]
            const isLast = index === LEG_ORDER.length - 1 && LEG_ORDER.length % 2 !== 0
            return (
              <button
                key={legId}
                type="button"
                className={`practice-btn${isLast ? ' practice-btn--span' : ''}`}
                style={{ borderLeftColor: meta.accentVar }}
                onClick={() => onPracticeLeg?.(legId)}
              >
                <span>{meta.name}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
