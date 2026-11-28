import { LEG_ORDER, LEGS } from '../lib/legs'
import { Modal } from '../ui/Modal'

export interface StatsSheetProps {
  open: boolean
  onClose: () => void
}

export function StatsSheet({ open, onClose }: StatsSheetProps) {
  return (
    <Modal open={open} onClose={onClose} title="How it works">
      <p className="stats-sheet-item__desc">
        One daily circuit of four timed legs. Every player gets the same puzzle
        seed each UTC day, scored out of 1000.
      </p>
      {LEG_ORDER.map((legId) => {
        const leg = LEGS[legId]
        return (
          <div
            key={legId}
            className="stats-sheet-item"
            style={{ borderLeftColor: leg.accentVar }}
          >
            <h3 className="stats-sheet-item__title">
              {leg.number}. {leg.name} ({Math.round(leg.defaultBudgetMs / 1000)}s)
            </h3>
            <p className="stats-sheet-item__desc">{leg.howItWorks}</p>
          </div>
        )
      })}
    </Modal>
  )
}
