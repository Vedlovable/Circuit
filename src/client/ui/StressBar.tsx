import { Timer } from './Timer'

export interface StressBarProps {
  budgetMs: number
  active: boolean
  accentColor?: string
  onExpire?: () => void
}

export function StressBar({
  budgetMs,
  active,
  accentColor,
  onExpire
}: StressBarProps) {
  return (
    <div className="stress-bar" aria-hidden="true">
      {active && onExpire && (
        <Timer budgetMs={budgetMs} active={active} onExpire={onExpire} />
      )}
      <div
        key={`${active ? 'active' : 'idle'}-${budgetMs}`}
        className={`stress-bar__fill${active ? ' stress-bar__fill--active' : ''}`}
        style={{
          backgroundColor: accentColor ?? 'var(--c-ink)',
          animationDuration: active ? `${budgetMs}ms` : undefined
        }}
      />
    </div>
  )
}
