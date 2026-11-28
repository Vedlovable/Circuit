import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MACHINE_ITEMS } from '../../../shared/content/itemBank'
import {
  ALL_PREDICATES,
  RULE_FAMILIES,
  type PredicateFamily,
} from '../../../shared/content/ruleGrammar'
import type { ProbeResult } from '../../../shared/types'
import { fetchApi } from '../../lib/api'
import { Button } from '../../ui/Button'
import { announceToLiveRegion } from '../../ui/LiveRegion'
import { ProbeItem } from './ProbeItem'
import { RuleCard } from './RuleCard'

export interface MachinePublicItem {
  id: string
  display: string
  family: string
}

export interface MachinePublicPayload {
  items: MachinePublicItem[]
  probeCount: number
  ruleCardFamilies: string[]
}

export interface MachineProbeResponse {
  result: ProbeResult
  probesRemaining: number
  probesUsed: number
}

export interface MachineAnswerResponse {
  correct: boolean
  score: number
  trueRule: string[]
  explanation: string
  classify?: Record<string, boolean>
  probesUsed?: number
  probeCount?: number
}

export interface MachineCrowdResponse {
  avgProbesUsed: number
  playerCount?: number
}

export interface MachineLegProps {
  payload: MachinePublicPayload
  budgetMs: number
  timedOut?: boolean
  onRoundEnd?: () => void
  onComplete: (score: number, reason: string) => void
}

interface ProbeEntry {
  itemId: string
  result: ProbeResult
}

const ITEM_BANK_BY_ID = new Map(MACHINE_ITEMS.map((item) => [item.id, item]))
const PREDICATE_BY_NAME = new Map(ALL_PREDICATES.map((pred) => [pred.name, pred]))

function formatTrueRuleText(predicateNames: string[]): string {
  if (predicateNames.length === 0) return 'Unknown rule'
  return predicateNames
    .map((name) => {
      const pred = PREDICATE_BY_NAME.get(name)
      return pred ? `${pred.description} (${pred.name})` : name
    })
    .join(' AND ')
}

function findWastedProbeIds(
  history: ProbeEntry[],
  families: string[],
): Set<string> {
  const wasted = new Set<string>()
  let candidates = ALL_PREDICATES.filter((pred) =>
    families.length > 0 ? families.includes(pred.family) : true,
  )

  for (const entry of history) {
    if (candidates.length <= 1) {
      wasted.add(entry.itemId)
      continue
    }

    const bankItem = ITEM_BANK_BY_ID.get(entry.itemId)
    if (!bankItem) {
      continue
    }

    const expected = entry.result === 'IN'
    const matching = candidates.filter(
      (pred) => (bankItem.tags[pred.name] ?? pred.test(bankItem.value)) === expected,
    )

    if (matching.length === candidates.length) {
      wasted.add(entry.itemId)
    } else if (matching.length > 0) {
      candidates = matching
    }
  }

  return wasted
}

export function MachineLeg({
  payload,
  budgetMs,
  timedOut = false,
  onRoundEnd,
  onComplete,
}: MachineLegProps) {
  const startTimeRef = useRef<number>(Date.now())
  const finishedRef = useRef(false)
  const submittingRef = useRef(false)
  const continueBtnRef = useRef<HTMLButtonElement>(null)

  const populatedFamilies = useMemo(
    () =>
      RULE_FAMILIES.filter((family) =>
        ALL_PREDICATES.some((pred) => pred.family === family),
      ),
    [],
  )

  const defaultFamily = useMemo<PredicateFamily>(() => {
    const candidate = payload.ruleCardFamilies?.[0] ?? payload.items?.[0]?.family
    if (candidate && populatedFamilies.includes(candidate as PredicateFamily)) {
      return candidate as PredicateFamily
    }
    return populatedFamilies[0] ?? 'NUMBER'
  }, [payload.ruleCardFamilies, payload.items, populatedFamilies])

  const [probeHistory, setProbeHistory] = useState<ProbeEntry[]>([])
  const [probesRemaining, setProbesRemaining] = useState<number>(payload.probeCount)
  const [probingItemId, setProbingItemId] = useState<string | null>(null)

  const [answerMode, setAnswerMode] = useState<'rule' | 'classify'>('rule')
  const [selectedFamily, setSelectedFamily] = useState<PredicateFamily>(defaultFamily)
  const [predicate1, setPredicate1] = useState<string>('')
  const [predicate2, setPredicate2] = useState<string>('')
  const [classification, setClassification] = useState<boolean | null>(null)

  const [ruleCardOpen, setRuleCardOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<MachineAnswerResponse | null>(null)
  const [crowd, setCrowd] = useState<MachineCrowdResponse | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    setProbesRemaining(payload.probeCount)
    setSelectedFamily(defaultFamily)
  }, [payload.probeCount, defaultFamily])

  const probedMap = useMemo(() => {
    const map: Record<string, ProbeResult> = {}
    for (const entry of probeHistory) {
      map[entry.itemId] = entry.result
    }
    return map
  }, [probeHistory])

  const itemsById = useMemo(
    () => new Map(payload.items.map((item) => [item.id, item])),
    [payload.items],
  )

  const inItems = useMemo(
    () =>
      probeHistory
        .filter((entry) => entry.result === 'IN')
        .map((entry) => itemsById.get(entry.itemId))
        .filter((item): item is MachinePublicItem => Boolean(item)),
    [probeHistory, itemsById],
  )

  const outItems = useMemo(
    () =>
      probeHistory
        .filter((entry) => entry.result === 'OUT')
        .map((entry) => itemsById.get(entry.itemId))
        .filter((item): item is MachinePublicItem => Boolean(item)),
    [probeHistory, itemsById],
  )

  const familyPredicates = useMemo(
    () => ALL_PREDICATES.filter((pred) => pred.family === selectedFamily),
    [selectedFamily],
  )

  const testItem = useMemo(() => {
    const unprobed = payload.items.find((item) => !probedMap[item.id])
    return unprobed ?? payload.items[0] ?? null
  }, [payload.items, probedMap])

  useEffect(() => {
    setClassification(null)
  }, [testItem?.id])

  const latestSelectionRef = useRef({
    answerMode,
    selectedFamily,
    predicate1,
    predicate2,
    classification,
    testItemId: testItem?.id,
  })
  latestSelectionRef.current = {
    answerMode,
    selectedFamily,
    predicate1,
    predicate2,
    classification,
    testItemId: testItem?.id,
  }

  const handleProbe = async (itemId: string) => {
    if (
      finishedRef.current ||
      submitting ||
      probingItemId !== null ||
      probesRemaining <= 0 ||
      probedMap[itemId]
    ) {
      return
    }

    setProbingItemId(itemId)
    setErrorMsg(null)

    const res = await fetchApi<MachineProbeResponse>(
      '/api/leg/machine/probe',
      'POST',
      { itemId },
    )

    setProbingItemId(null)

    if (!res.ok) {
      setErrorMsg(res.error)
      return
    }

    const item = itemsById.get(itemId)
    setProbeHistory((prev) => [...prev, { itemId, result: res.data.result }])
    setProbesRemaining(res.data.probesRemaining)
    announceToLiveRegion(
      `${item?.display ?? itemId} classified ${res.data.result}. ${res.data.probesRemaining} probes remaining.`,
    )
  }

  const submitAnswer = useCallback(
    async (isTimeout = false) => {
      if (submittingRef.current || finishedRef.current) return
      submittingRef.current = true

      const sel = latestSelectionRef.current
      const rawElapsed = Date.now() - startTimeRef.current
      const elapsedMs = isTimeout ? Math.max(2000, rawElapsed) : rawElapsed

      const predicateNames = [sel.predicate1, sel.predicate2].filter(
        (name): name is string => Boolean(name),
      )

      const body =
        sel.answerMode === 'rule'
          ? {
              mode: 'rule' as const,
              rule: { family: sel.selectedFamily, predicateNames },
              elapsedMs,
            }
          : {
              mode: 'classify' as const,
              testItemId: sel.testItemId,
              classification: sel.classification ?? undefined,
              elapsedMs,
            }

      setSubmitting(true)
      setErrorMsg(null)

      const res = await fetchApi<MachineAnswerResponse>(
        '/api/leg/machine/answer',
        'POST',
        body,
      )

      if (!res.ok) {
        submittingRef.current = false
        setSubmitting(false)
        if (res.error === 'ELAPSED_TOO_FAST') {
          const msg = 'Take a brief moment to inspect the machine, then submit again.'
          setHint(msg)
          announceToLiveRegion(msg)
          return
        }
        setErrorMsg(res.error)
        return
      }

      finishedRef.current = true
      submittingRef.current = false
      setSubmitting(false)
      onRoundEnd?.()
      setHint(null)
      setResult(res.data)

      const ruleText = formatTrueRuleText(res.data.trueRule)
      const announcement = res.data.correct
        ? `Correct! Score ${res.data.score} out of 100. Rule: ${ruleText}.`
        : `Missed. Score 0 out of 100. The rule was ${ruleText}.`
      announceToLiveRegion(announcement)

      const crowdRes = await fetchApi<MachineCrowdResponse>('/api/crowd/machine')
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

  const wastedProbeIds = useMemo(() => {
    if (!result) return new Set<string>()
    const families =
      payload.ruleCardFamilies.length > 0
        ? payload.ruleCardFamilies
        : [defaultFamily]
    return findWastedProbeIds(probeHistory, families)
  }, [result, probeHistory, payload.ruleCardFamilies, defaultFamily])

  const canSubmit =
    !submitting &&
    !result &&
    (answerMode === 'rule' ? Boolean(predicate1) : classification !== null && Boolean(testItem))

  const handleContinue = () => {
    if (!result) return
    const ruleSummary = formatTrueRuleText(result.trueRule)
    const modeLabel = answerMode === 'rule' ? 'Rule named' : 'Item classified'
    const reason = result.correct
      ? `${modeLabel} with ${probesRemaining} probes unused — ${ruleSummary}`
      : `Missed — ${ruleSummary}`
    onComplete(result.score, reason)
  }

  if (!payload?.items || payload.items.length === 0) {
    return (
      <section className="machine-leg" aria-label="THE MACHINE">
        <div className="error-box" role="alert">
          <p className="eyebrow">THE MACHINE</p>
          <p>Puzzle payload unavailable for today.</p>
          <Button onClick={() => onComplete(0, 'Machine payload unavailable')}>
            Continue
          </Button>
        </div>
      </section>
    )
  }

  const probesUsedCount = probeHistory.length

  return (
    <section className="machine-leg" aria-label="THE MACHINE logic leg">
      <div className="machine-leg__hud">
        <div className="machine-leg__title-row">
          <span className="eyebrow">THE MACHINE · DEDUCE THE RULE</span>
          <button
            type="button"
            className="machine-rule-btn"
            onClick={() => setRuleCardOpen(true)}
          >
            Rule Card
          </button>
        </div>

        <div className="machine-budget-row">
          <div
            className="machine-pips"
            aria-label={`${probesRemaining} of ${payload.probeCount} probes remaining`}
          >
            {Array.from({ length: payload.probeCount }, (_, idx) => {
              const spent = idx < probesUsedCount
              return (
                <span
                  key={idx}
                  className={`machine-pip${spent ? ' machine-pip--spent' : ''}`}
                  aria-hidden="true"
                />
              )
            })}
          </div>
          <span className="machine-budget-text">
            {probesRemaining} {probesRemaining === 1 ? 'probe' : 'probes'} remaining
          </span>
        </div>

        {!result && (
          <p className="machine-leg__hint" aria-live="polite">
            {hint ??
              'Probe items to sort IN vs OUT, then state the rule (+24) or classify a new item (+8).'}
          </p>
        )}
      </div>

      {!result && (
        <>
          <div className="machine-panel">
            <div className="machine-panel__head">
              <span className="machine-panel__label">Candidate Inputs</span>
              <span className="machine-panel__meta">
                {probesRemaining > 0 ? 'Tap to probe' : 'Probe budget spent'}
              </span>
            </div>
            <div className="machine-items-grid">
              {payload.items.map((item) => {
                const status = probedMap[item.id]
                const disabled =
                  Boolean(status) || probesRemaining <= 0 || probingItemId !== null || submitting
                return (
                  <ProbeItem
                    key={item.id}
                    display={item.display}
                    status={status}
                    disabled={disabled}
                    onClick={() => void handleProbe(item.id)}
                  />
                )
              })}
            </div>
          </div>

          <div className="machine-buckets" aria-label="Probed results">
            <div className="machine-bucket machine-bucket--in">
              <div className="machine-bucket__head">
                <span className="machine-bucket__title">IN</span>
                <span className="machine-bucket__count">{inItems.length}</span>
              </div>
              <div className="machine-bucket__chips">
                {inItems.length === 0 ? (
                  <span className="machine-bucket__empty">None yet</span>
                ) : (
                  inItems.map((item) => (
                    <ProbeItem key={item.id} display={item.display} status="IN" />
                  ))
                )}
              </div>
            </div>

            <div className="machine-bucket machine-bucket--out">
              <div className="machine-bucket__head">
                <span className="machine-bucket__title">OUT</span>
                <span className="machine-bucket__count">{outItems.length}</span>
              </div>
              <div className="machine-bucket__chips">
                {outItems.length === 0 ? (
                  <span className="machine-bucket__empty">None yet</span>
                ) : (
                  outItems.map((item) => (
                    <ProbeItem key={item.id} display={item.display} status="OUT" />
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="machine-decision">
            <div className="machine-mode-tabs" role="tablist" aria-label="Answer mode">
              <button
                type="button"
                role="tab"
                aria-selected={answerMode === 'rule'}
                className={`machine-mode-tab${answerMode === 'rule' ? ' machine-mode-tab--active' : ''}`}
                onClick={() => setAnswerMode('rule')}
              >
                State the Rule (+24)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={answerMode === 'classify'}
                className={`machine-mode-tab${answerMode === 'classify' ? ' machine-mode-tab--active' : ''}`}
                onClick={() => setAnswerMode('classify')}
              >
                Classify Item (+8)
              </button>
            </div>

            {answerMode === 'rule' ? (
              <div className="machine-rule-builder">
                <label className="machine-field">
                  <span className="machine-field__label">Family</span>
                  <select
                    className="machine-select"
                    value={selectedFamily}
                    onChange={(e) => {
                      setSelectedFamily(e.target.value as PredicateFamily)
                      setPredicate1('')
                      setPredicate2('')
                    }}
                  >
                    {populatedFamilies.map((fam) => (
                      <option key={fam} value={fam}>
                        {fam}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="machine-field">
                  <span className="machine-field__label">Predicate</span>
                  <select
                    className="machine-select"
                    value={predicate1}
                    onChange={(e) => {
                      const next = e.target.value
                      setPredicate1(next)
                      if (next === predicate2) {
                        setPredicate2('')
                      }
                    }}
                  >
                    <option value="">Select a rule predicate...</option>
                    {familyPredicates.map((pred) => (
                      <option key={pred.name} value={pred.name}>
                        {pred.description} ({pred.name})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="machine-field">
                  <span className="machine-field__label">AND (optional)</span>
                  <select
                    className="machine-select"
                    value={predicate2}
                    onChange={(e) => setPredicate2(e.target.value)}
                    disabled={!predicate1}
                  >
                    <option value="">None (single predicate)</option>
                    {familyPredicates
                      .filter((pred) => pred.name !== predicate1)
                      .map((pred) => (
                        <option key={pred.name} value={pred.name}>
                          {pred.description} ({pred.name})
                        </option>
                      ))}
                  </select>
                </label>
              </div>
            ) : (
              <div className="machine-classify-box">
                {testItem ? (
                  <>
                    <div className="machine-classify-box__prompt">
                      <span className="machine-field__label">Classify unseen item</span>
                      <span className="machine-classify-box__item">{testItem.display}</span>
                    </div>
                    <div className="machine-classify-box__choices">
                      <button
                        type="button"
                        className={`machine-choice-btn${classification === true ? ' machine-choice-btn--selected-in' : ''}`}
                        onClick={() => setClassification(true)}
                      >
                        IN
                      </button>
                      <button
                        type="button"
                        className={`machine-choice-btn${classification === false ? ' machine-choice-btn--selected-out' : ''}`}
                        onClick={() => setClassification(false)}
                      >
                        OUT
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="machine-bucket__empty">No unseen item available.</p>
                )}
              </div>
            )}

            <Button
              onClick={() => void submitAnswer(false)}
              disabled={!canSubmit}
              fullWidth
            >
              {submitting ? 'Submitting...' : 'Lock In Answer'}
            </Button>
          </div>
        </>
      )}

      {errorMsg && (
        <p className="machine-leg__error" role="alert">
          {errorMsg}
        </p>
      )}

      {result && (
        <div className="machine-reveal" aria-live="polite">
          <div className="machine-reveal__top">
            <span className="machine-reveal__badge">
              {result.correct ? 'Solved' : 'Missed'}
            </span>
            <span className="machine-reveal__score">{result.score}/100</span>
          </div>

          <div className="machine-reveal__rule-box">
            <span className="machine-field__label">True Rule</span>
            <p className="machine-reveal__rule-text">
              {formatTrueRuleText(result.trueRule)}
            </p>
          </div>

          <div className="machine-reveal__probes">
            <div className="machine-panel__head">
              <span className="machine-panel__label">Probe Efficiency</span>
              <span className="machine-panel__meta">
                {probeHistory.length}/{payload.probeCount} used
                {wastedProbeIds.size > 0
                  ? ` · ${wastedProbeIds.size} wasted`
                  : probeHistory.length > 0
                    ? ' · 0 wasted'
                    : ''}
              </span>
            </div>
            {probeHistory.length === 0 ? (
              <p className="machine-bucket__empty">
                Solved without spending any probes.
              </p>
            ) : (
              <div className="machine-bucket__chips">
                {probeHistory.map((entry) => {
                  const item = itemsById.get(entry.itemId)
                  return (
                    <ProbeItem
                      key={entry.itemId}
                      display={item?.display ?? entry.itemId}
                      status={entry.result}
                      wasted={wastedProbeIds.has(entry.itemId)}
                    />
                  )
                })}
              </div>
            )}
          </div>

          {crowd && (crowd.playerCount ?? 0) > 0 && (
            <p className="machine-reveal__crowd">
              Crowd average: {crowd.avgProbesUsed} probes used ({crowd.playerCount} players)
            </p>
          )}

          <Button ref={continueBtnRef} onClick={handleContinue} fullWidth>
            Continue
          </Button>
        </div>
      )}

      <RuleCard
        open={ruleCardOpen}
        onClose={() => setRuleCardOpen(false)}
        activeFamilies={payload.ruleCardFamilies}
      />
    </section>
  )
}
