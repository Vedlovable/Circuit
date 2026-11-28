import { ALL_PREDICATES, RULE_FAMILIES, type PredicateFamily } from '../../../shared/content/ruleGrammar'
import { Modal } from '../../ui/Modal'

export interface RuleCardProps {
  open: boolean
  onClose: () => void
  activeFamilies?: string[]
}

const FAMILY_LABELS: Record<PredicateFamily, string> = {
  NUMBER: 'Numbers',
  WORD: 'Words',
  EMOJI: 'Emoji Names',
  SHAPE: 'Shapes',
}

export function RuleCard({ open, onClose, activeFamilies = [] }: RuleCardProps) {
  const populatedFamilies = RULE_FAMILIES.filter((family) =>
    ALL_PREDICATES.some((pred) => pred.family === family),
  )

  return (
    <Modal open={open} onClose={onClose} title="Published Rule Card">
      <p className="machine-rule-card__intro">
        Every daily machine rule is drawn strictly from this published grammar (or a two-part AND combination).
      </p>

      <div className="machine-rule-card__families">
        {populatedFamilies.map((family) => {
          const isActive = activeFamilies.includes(family)
          const predicates = ALL_PREDICATES.filter((p) => p.family === family)
          return (
            <section
              key={family}
              className={`machine-rule-card__section${isActive ? ' machine-rule-card__section--active' : ''}`}
              aria-label={`${FAMILY_LABELS[family]} predicates`}
            >
              <div className="machine-rule-card__section-head">
                <h3 className="machine-rule-card__family-title">
                  {FAMILY_LABELS[family]}
                </h3>
                {isActive && (
                  <span className="machine-rule-card__active-tag">Today&apos;s family</span>
                )}
              </div>
              <ul className="machine-rule-card__list">
                {predicates.map((pred) => (
                  <li key={pred.name} className="machine-rule-card__item">
                    <span className="machine-rule-card__desc">{pred.description}</span>
                    <code className="machine-rule-card__code">{pred.name}</code>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </Modal>
  )
}
