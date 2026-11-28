import type { ProbeResult } from '../../../shared/types'

export interface ProbeItemProps {
  display: string
  status?: ProbeResult
  wasted?: boolean
  selected?: boolean
  disabled?: boolean
  onClick?: () => void
}

export function ProbeItem({
  display,
  status,
  wasted = false,
  selected = false,
  disabled = false,
  onClick,
}: ProbeItemProps) {
  const classes = [
    'machine-chip',
    status === 'IN' ? 'machine-chip--in' : '',
    status === 'OUT' ? 'machine-chip--out' : '',
    wasted ? 'machine-chip--wasted' : '',
    selected ? 'machine-chip--selected' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const ariaLabel = [
    display,
    status ? `classified ${status}` : 'unprobed',
    wasted ? 'redundant probe' : '',
  ]
    .filter(Boolean)
    .join(', ')

  if (!onClick) {
    return (
      <span className={classes} aria-label={ariaLabel}>
        <span className="machine-chip__display">{display}</span>
        {status && (
          <span className={`machine-chip__tag machine-chip__tag--${status.toLowerCase()}`}>
            {status}
          </span>
        )}
        {wasted && <span className="machine-chip__wasted-tag">Wasted</span>}
      </span>
    )
  }

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
    >
      <span className="machine-chip__display">{display}</span>
      {status && (
        <span className={`machine-chip__tag machine-chip__tag--${status.toLowerCase()}`}>
          {status}
        </span>
      )}
      {wasted && <span className="machine-chip__wasted-tag">Wasted</span>}
    </button>
  )
}
