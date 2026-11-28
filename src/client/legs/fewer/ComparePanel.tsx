import { useState } from 'react'
import { Button } from '../../ui/Button'
import { announceToLiveRegion } from '../../ui/LiveRegion'

export interface ComparisonHistoryEntry {
  itemA: string
  itemB: string
  winner: string
  loser: string
  sentence: string
}

export interface ComparePanelProps {
  items: string[]
  comparisonsRemaining: number
  comparisonsUsed: number
  comparisonHistory: ComparisonHistoryEntry[]
  onCompare: (itemA: string, itemB: string) => Promise<void>
  comparing: boolean
  error?: string | null
  disabled?: boolean
}

export function ComparePanel({
  items,
  comparisonsRemaining,
  comparisonsUsed,
  comparisonHistory,
  onCompare,
  comparing,
  error,
  disabled = false,
}: ComparePanelProps) {
  const [selectedItems, setSelectedItems] = useState<string[]>([])

  const toggleSelect = (item: string) => {
    if (disabled || comparing || comparisonsRemaining <= 0) return

    setSelectedItems((prev) => {
      if (prev.includes(item)) {
        return prev.filter((i) => i !== item)
      }
      if (prev.length >= 2) {
        // Replace second selection
        return [prev[0], item]
      }
      return [...prev, item]
    })
  }

  const handleCompareClick = async () => {
    if (selectedItems.length !== 2 || comparing || comparisonsRemaining <= 0) return
    const [a, b] = selectedItems
    await onCompare(a, b)
    setSelectedItems([])
  }

  const latestComparison =
    comparisonHistory.length > 0 ? comparisonHistory[comparisonHistory.length - 1] : null

  return (
    <div className="fewer-compare-panel" aria-label="Compare items panel">
      {/* Budget HUD */}
      <div className="fewer-budget-row">
        <div
          className="fewer-pips"
          role="status"
          aria-label={`${comparisonsRemaining} of 4 comparisons remaining`}
        >
          {[0, 1, 2, 3].map((index) => {
            const isSpent = index < comparisonsUsed
            return (
              <span
                key={index}
                className={`fewer-pip ${isSpent ? 'fewer-pip--spent' : ''}`}
                aria-hidden="true"
              />
            )
          })}
        </div>
        <span className="fewer-budget-text">
          {comparisonsRemaining} {comparisonsRemaining === 1 ? 'query' : 'queries'} remaining (budget 4)
        </span>
      </div>

      {error && (
        <div className="fewer-error-banner" role="alert">
          {error}
        </div>
      )}

      {/* Item Selection Grid */}
      <div className="fewer-picker-section">
        <p className="fewer-picker-prompt">
          Select two items to compare:
          {selectedItems.length > 0 && (
            <span className="fewer-picker-count"> ({selectedItems.length}/2 selected)</span>
          )}
        </p>

        <div className="fewer-items-grid" role="group" aria-label="Items to compare">
          {items.map((item) => {
            const isSelected = selectedItems.includes(item)
            const selIdx = selectedItems.indexOf(item)

            return (
              <button
                key={item}
                type="button"
                className={`fewer-item-btn ${isSelected ? 'fewer-item-btn--selected' : ''}`}
                onClick={() => toggleSelect(item)}
                disabled={disabled || comparing || (comparisonsRemaining <= 0 && !isSelected)}
                aria-pressed={isSelected}
                aria-label={`${item}${isSelected ? ` (Selected as item ${selIdx + 1})` : ''}`}
              >
                <span className="fewer-item-btn__label">{item}</span>
                {isSelected && (
                  <span className="fewer-item-btn__badge">#{selIdx + 1}</span>
                )}
              </button>
            )
          })}
        </div>

        <div className="fewer-compare-actions">
          <Button
            onClick={() => void handleCompareClick()}
            disabled={
              disabled ||
              comparing ||
              selectedItems.length !== 2 ||
              comparisonsRemaining <= 0
            }
            fullWidth
          >
            {comparing
              ? 'Comparing...'
              : selectedItems.length === 2
                ? `Compare: ${selectedItems[0]} vs ${selectedItems[1]}`
                : selectedItems.length === 1
                  ? 'Select one more item to compare'
                  : 'Select two items to compare'}
          </Button>

          {selectedItems.length > 0 && (
            <button
              type="button"
              className="fewer-clear-btn"
              onClick={() => setSelectedItems([])}
              disabled={comparing}
            >
              Clear selection
            </button>
          )}
        </div>
      </div>

      {/* Latest Comparison Callout */}
      {latestComparison && (
        <div className="fewer-callout" role="status" aria-live="polite">
          <span className="fewer-callout__eyebrow">Comparison result</span>
          <p className="fewer-callout__sentence">{latestComparison.sentence}</p>
        </div>
      )}

      {/* History Log */}
      <div className="fewer-history-section">
        <h3 className="fewer-history-title">
          Comparison Log ({comparisonHistory.length}/4)
        </h3>
        {comparisonHistory.length === 0 ? (
          <p className="fewer-history-empty">
            No comparisons made yet. Choose two items above to reveal their relative order.
          </p>
        ) : (
          <ul className="fewer-history-list" aria-label="List of comparison results">
            {comparisonHistory.map((entry, idx) => (
              <li key={idx} className="fewer-history-item">
                <span className="fewer-history-num">Q{idx + 1}</span>
                <span className="fewer-history-text">{entry.sentence}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
