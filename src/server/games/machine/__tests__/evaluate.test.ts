import { describe, it, expect } from 'vitest'
import { evaluateProbe, evaluateAnswer } from '../evaluate'
import type { MachineServerKey } from '../generate'

const SERVER_KEY: MachineServerKey = {
  predicateNames: ['is_even'],
  classify: {
    n7: false,
    n12: true,
    n15: false,
    n20: true,
    n27: false,
  },
  probeCount: 5,
}

describe('evaluateProbe', () => {
  it('returns IN for items classified true', () => {
    expect(evaluateProbe(SERVER_KEY, 'n12')).toBe('IN')
    expect(evaluateProbe(SERVER_KEY, 'n20')).toBe('IN')
  })

  it('returns OUT for items classified false or unknown', () => {
    expect(evaluateProbe(SERVER_KEY, 'n7')).toBe('OUT')
    expect(evaluateProbe(SERVER_KEY, 'n15')).toBe('OUT')
    expect(evaluateProbe(SERVER_KEY, 'unknown')).toBe('OUT')
  })
})

describe('evaluateAnswer', () => {
  it('scores rule naming with 2 unused probes as 68', () => {
    const res = evaluateAnswer(
      SERVER_KEY,
      { mode: 'rule', rule: { family: 'NUMBER', predicateNames: ['is_even'] } },
      3,
      5000,
    )
    expect(res).toEqual({
      correct: true,
      score: 68,
      trueRule: ['is_even'],
      explanation: 'The rule was: is_even',
    })
  })

  it('clamps rule naming score to 100 when unused probes exceed cap', () => {
    const highBudgetKey: MachineServerKey = { ...SERVER_KEY, probeCount: 6 }
    const res = evaluateAnswer(
      highBudgetKey,
      { mode: 'rule', rule: { family: 'NUMBER', predicateNames: ['is_even'] } },
      0,
      3000,
    )
    expect(res.correct).toBe(true)
    expect(res.score).toBe(100)
  })

  it('scores classify with 0 unused probes as 28', () => {
    const res = evaluateAnswer(
      SERVER_KEY,
      { mode: 'classify', testItemId: 'n12', classification: true },
      5,
      4000,
    )
    expect(res).toEqual({
      correct: true,
      score: 28,
      trueRule: ['is_even'],
      explanation: 'The rule was: is_even',
    })
  })

  it('scores classify OUT correctly when item is OUT', () => {
    const res = evaluateAnswer(
      SERVER_KEY,
      { mode: 'classify', testItemId: 'n7', classification: false },
      3,
      4000,
    )
    expect(res.correct).toBe(true)
    expect(res.score).toBe(52) // 20 + 12*2 + 8
  })

  it('scores 0 for wrong rule answer', () => {
    const res = evaluateAnswer(
      SERVER_KEY,
      { mode: 'rule', rule: { family: 'NUMBER', predicateNames: ['is_prime'] } },
      1,
      5000,
    )
    expect(res.correct).toBe(false)
    expect(res.score).toBe(0)
    expect(res.trueRule).toEqual(['is_even'])
  })

  it('scores 0 for wrong classify answer', () => {
    const res = evaluateAnswer(
      SERVER_KEY,
      { mode: 'classify', testItemId: 'n12', classification: false },
      1,
      5000,
    )
    expect(res.correct).toBe(false)
    expect(res.score).toBe(0)
  })

  it('scores 0 for classify with unknown testItemId', () => {
    const res = evaluateAnswer(
      SERVER_KEY,
      { mode: 'classify', testItemId: 'missing', classification: false },
      1,
      5000,
    )
    expect(res.correct).toBe(false)
    expect(res.score).toBe(0)
  })

  it('matches compound rule predicates regardless of order and rejects duplicates', () => {
    const compoundKey: MachineServerKey = {
      ...SERVER_KEY,
      predicateNames: ['is_even', 'div_by_3'],
    }
    const okRes = evaluateAnswer(
      compoundKey,
      { mode: 'rule', rule: { family: 'NUMBER', predicateNames: ['div_by_3', 'is_even'] } },
      3,
      3000,
    )
    expect(okRes.correct).toBe(true)
    expect(okRes.score).toBe(68)

    const dupRes = evaluateAnswer(
      compoundKey,
      { mode: 'rule', rule: { family: 'NUMBER', predicateNames: ['is_even', 'is_even'] } },
      3,
      3000,
    )
    expect(dupRes.correct).toBe(false)
    expect(dupRes.score).toBe(0)
  })

  it('throws ELAPSED_TOO_FAST when elapsedMs < 2000', () => {
    expect(() =>
      evaluateAnswer(
        SERVER_KEY,
        { mode: 'rule', rule: { family: 'NUMBER', predicateNames: ['is_even'] } },
        1,
        1999,
      ),
    ).toThrow('ELAPSED_TOO_FAST')
  })

  it('allows exact boundary elapsedMs === 2000', () => {
    const res = evaluateAnswer(
      SERVER_KEY,
      { mode: 'rule', rule: { family: 'NUMBER', predicateNames: ['is_even'] } },
      3,
      2000,
    )
    expect(res.correct).toBe(true)
    expect(res.score).toBe(68)
  })
})
