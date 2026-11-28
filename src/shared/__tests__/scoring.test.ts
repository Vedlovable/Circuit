import { describe, it, expect } from 'vitest'
import { computeTotal, WEIGHTS } from '../scoring'

describe('scoring', () => {
  it('weights sum to 1', () => {
    const sum = (Object.values(WEIGHTS) as number[]).reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 10)
  })

  it('perfect score = 1000', () => {
    expect(computeTotal({ blink: 100, halve: 100, machine: 100, fewer: 100, unan: 100 })).toBe(1000)
  })

  it('zero score = 0', () => {
    expect(computeTotal({ blink: 0, halve: 0, machine: 0, fewer: 0, unan: 0 })).toBe(0)
  })

  it('mixed score rounds correctly', () => {
    const legs = { blink: 85, halve: 60, machine: 72, fewer: 50, unan: 90 }
    const expected = Math.round((WEIGHTS.B * legs.blink + WEIGHTS.H * legs.halve + WEIGHTS.M * legs.machine + WEIGHTS.F * legs.fewer + WEIGHTS.U * legs.unan) * 10)
    expect(computeTotal(legs)).toBe(expected)
  })

  it('score is an integer', () => {
    const result = computeTotal({ blink: 73, halve: 81, machine: 55, fewer: 42, unan: 67 })
    expect(Number.isInteger(result)).toBe(true)
  })

  it('score is clamped to 0-1000 for valid inputs', () => {
    const result = computeTotal({ blink: 100, halve: 100, machine: 100, fewer: 100, unan: 100 })
    expect(result).toBeGreaterThanOrEqual(0)
    expect(result).toBeLessThanOrEqual(1000)
  })
})
