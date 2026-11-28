import { describe, it, expect } from 'vitest'
import { evaluateTap } from '../evaluate'
import type { BlinkServerKey } from '../generate'

const SERVER_KEY: BlinkServerKey = {
  targetPartId: 'fork',
  scores: { tap1: 100, tap2: 70, tap3: 45, miss: 15 },
  explanation: 'This fork has only 2 tines. Forks have 3 or 4 tines.',
}

describe('evaluateTap', () => {
  it('scores 100 with tier 1 and finishes on 1st correct tap', () => {
    const res = evaluateTap(SERVER_KEY, 'fork', 0, 2500)
    expect(res).toEqual({
      tier: 1,
      score: 100,
      correct: true,
      explanation: SERVER_KEY.explanation,
      targetPartId: 'fork',
      isFinished: true,
    })
  })

  it('scores 0 with tier 1 and does not finish on 1st wrong tap', () => {
    const res = evaluateTap(SERVER_KEY, 'plate', 0, 2500)
    expect(res).toEqual({
      tier: 1,
      score: 0,
      correct: false,
      isFinished: false,
    })
    expect(res.targetPartId).toBeUndefined()
    expect(res.explanation).toBeUndefined()
  })

  it('scores 70 with tier 2 and finishes on 2nd correct tap', () => {
    const res = evaluateTap(SERVER_KEY, 'fork', 1, 5000)
    expect(res).toEqual({
      tier: 2,
      score: 70,
      correct: true,
      explanation: SERVER_KEY.explanation,
      targetPartId: 'fork',
      isFinished: true,
    })
  })

  it('scores 0 with tier 2 and does not finish on 2nd wrong tap', () => {
    const res = evaluateTap(SERVER_KEY, 'cup', 1, 5000)
    expect(res).toEqual({
      tier: 2,
      score: 0,
      correct: false,
      isFinished: false,
    })
  })

  it('scores 45 with tier 3 and finishes on 3rd correct tap', () => {
    const res = evaluateTap(SERVER_KEY, 'fork', 2, 8000)
    expect(res).toEqual({
      tier: 3,
      score: 45,
      correct: true,
      explanation: SERVER_KEY.explanation,
      targetPartId: 'fork',
      isFinished: true,
    })
  })

  it('scores 15 with tier miss and finishes on 3rd wrong tap', () => {
    const res = evaluateTap(SERVER_KEY, 'knife', 2, 10000)
    expect(res).toEqual({
      tier: 'miss',
      score: 15,
      correct: false,
      explanation: SERVER_KEY.explanation,
      targetPartId: 'fork',
      isFinished: true,
    })
  })

  it('scores 15 with tier miss and finishes on timeout (null partId)', () => {
    const res = evaluateTap(SERVER_KEY, null, 0, 45000)
    expect(res).toEqual({
      tier: 'miss',
      score: 15,
      correct: false,
      explanation: SERVER_KEY.explanation,
      targetPartId: 'fork',
      isFinished: true,
    })
  })

  it('throws ELAPSED_TOO_FAST when elapsedMs < 2000', () => {
    expect(() => evaluateTap(SERVER_KEY, 'fork', 0, 1999)).toThrow('ELAPSED_TOO_FAST')
    expect(() => evaluateTap(SERVER_KEY, null, 0, 500)).toThrow('ELAPSED_TOO_FAST')
  })

  it('allows tap at exact boundary elapsedMs === 2000', () => {
    const res = evaluateTap(SERVER_KEY, 'fork', 0, 2000)
    expect(res.score).toBe(100)
    expect(res.isFinished).toBe(true)
  })
})
