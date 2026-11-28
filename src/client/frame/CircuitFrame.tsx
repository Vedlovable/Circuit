import type { ReactNode } from 'react'
import type { LegId } from '../../shared/types'
import { LEGS, LEG_ORDER } from '../lib/legs'
import { LiveRegion } from '../ui/LiveRegion'
import { StressBar } from '../ui/StressBar'

export interface CircuitFrameProps {
  activeLeg?: LegId
  budgetMs?: number
  timerActive?: boolean
  onExpire?: () => void
  dayNumber?: number
  onOpenHelp?: () => void
  theme?: 'light' | 'dark'
  onToggleTheme?: () => void
  children: ReactNode
}

export function CircuitFrame({
  activeLeg,
  budgetMs = 0,
  timerActive = false,
  onExpire,
  dayNumber,
  onOpenHelp,
  theme = 'light',
  onToggleTheme,
  children
}: CircuitFrameProps) {
  const accentColor = activeLeg ? LEGS[activeLeg].accentVar : undefined
  const activeLegMeta = activeLeg ? LEGS[activeLeg] : undefined

  return (
    <div className="circuit-frame">
      <header className="circuit-header">
        <div className="circuit-header__brand">
          <span className="circuit-header__logo" aria-hidden="true">◆</span>
          <span className="circuit-header__title">THE CIRCUIT</span>
          {dayNumber !== undefined && (
            <span className="circuit-header__edition">#{dayNumber}</span>
          )}
        </div>

        {activeLegMeta ? (
          <div className="circuit-header__leg-indicator">
            <span
              className="circuit-header__leg-dot"
              style={{ backgroundColor: activeLegMeta.accentVar }}
              aria-hidden="true"
            />
            <span className="circuit-header__leg-text">
              LEG {activeLegMeta.number}/4: {activeLegMeta.name}
            </span>
          </div>
        ) : (
          <div className="circuit-header__pips" aria-hidden="true">
            {LEG_ORDER.map((id) => (
              <span
                key={id}
                className="circuit-header__pip"
                style={{ backgroundColor: LEGS[id].accentVar }}
              />
            ))}
          </div>
        )}

        <div className="circuit-header__actions">
          {onToggleTheme && (
            <button
              type="button"
              className="circuit-header__btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              ) : (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>
          )}
          {onOpenHelp && (
            <button
              type="button"
              className="circuit-header__btn circuit-header__help-btn"
              onClick={onOpenHelp}
              aria-label="How to play and game rules"
              title="How to play"
            >
              ?
            </button>
          )}
        </div>
      </header>

      <StressBar
        budgetMs={budgetMs}
        active={timerActive}
        accentColor={accentColor}
        onExpire={onExpire}
      />
      <main className="circuit-frame__main">{children}</main>
      <LiveRegion />
    </div>
  )
}
